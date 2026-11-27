"use strict";
// ---------- Clubs de cœur : bandeau, alertes de match ----------
const DEJA = new Set(lire("tf-notifs", []));
const marquer = k => { DEJA.add(k); ecrire("tf-notifs", [...DEJA].slice(-400)); };
const alertesActives = () => lire("tf-alertes", false);

function prochainOuEnCours(id) {
  const now = Date.now();
  const live = MATCHS.find(m => (m[3] === id || m[4] === id) && m[7] === "in");
  if (live) return live;
  return MATCHS.find(m => (m[3] === id || m[4] === id) && m[7] === "pre" && new Date(m[2]) > now - 3 * 3600e3);
}
function dernierJoue(id) { return MATCHS.filter(m => (m[3] === id || m[4] === id) && m[7] === "post").pop(); }
function majBandeau() {
  const b = $("#bandeau-fav");
  if (!FAV.size) { b.hidden = true; return; }
  b.hidden = false;
  const cartes = [...FAV].map(id => {
    const eq = EQ(id); if (!eq) return "";
    const m = prochainOuEnCours(id), der = dernierJoue(id);
    let txt = "";
    if (m) {
      const adv = EQ(m[3] === id ? m[4] : m[3]), dom = m[3] === id;
      txt = m[7] === "in" ? `<em class="live">${esc(m.direct || "EN DIRECT")}</em> <b>${m[5]}–${m[6]}</b> ${dom ? "vs" : "@"} ${esc(adv ? adv.affiche : "")}`
        : `${dateCourte(jourParis(m[2]))} ${heure(m[2])} · ${dom ? "vs" : "@"} ${esc(adv ? adv.affiche : "")}`;
    }
    if (der && (!m || m[7] !== "in")) {
      const dom = der[3] === id, p = +(dom ? der[5] : der[6]), c = +(dom ? der[6] : der[5]);
      txt += ` <span class="sous">· dernier : ${p > c ? "V" : p < c ? "D" : "N"} ${p}-${c}</span>`;
    }
    return `<button class="bf-carte" data-bf="${m ? m[0] : ""}" data-bf-eq="${id}">${eq.logo ? `<img src="${eq.logo}" alt="">` : ""}<b>${esc(eq.affiche)}</b> ${txt}</button>`;
  }).join("");
  const perm = "Notification" in window ? Notification.permission : "absent";
  b.innerHTML = `<span class="bf-titre">★ Mes clubs</span>${cartes}<button class="bf-alertes ${alertesActives() && perm === "granted" ? "on" : ""}" id="bf-alertes">${alertesActives() && perm === "granted" ? "🔔 Alertes activées" : "🔕 Activer les alertes"}</button>`;
}
$("#bandeau-fav").addEventListener("click", async e => {
  if (e.target.closest("#bf-alertes")) {
    if (!("Notification" in window)) return toast("Alertes", "Ce navigateur ne gère pas les notifications. Les alertes s'afficheront dans la page.");
    if (alertesActives() && Notification.permission === "granted") { ecrire("tf-alertes", false); majBandeau(); return toast("Alertes coupées", "Tu ne recevras plus d'alertes de match."); }
    const p = await Notification.requestPermission();
    ecrire("tf-alertes", p === "granted"); majBandeau();
    return toast(p === "granted" ? "Alertes activées" : "Alertes refusées", p === "granted" ? "Coup d'envoi, buts, cartons rouges et score final de tes clubs, tant que l'appli est ouverte." : "Autorise les notifications pour ce site dans les réglages du navigateur.");
  }
  const c = e.target.closest(".bf-carte"); if (!c) return;
  if (c.dataset.bf) ouvrirMatch(c.dataset.bf); else ouvrirEquipe(c.dataset.bfEq);
});

function toast(titre, texte, matchId) {
  const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<b>${esc(titre)}</b>${esc(texte)}`;
  t.onclick = () => { if (matchId) ouvrirMatch(matchId); t.remove(); };
  $("#toasts").appendChild(t); setTimeout(() => t.remove(), 9000);
}
function alerter(cle, titre, texte, matchId) {
  if (DEJA.has(cle)) return; marquer(cle);
  toast(titre, texte, matchId);
  if (alertesActives() && "Notification" in window && Notification.permission === "granted") {
    try { const n = new Notification(titre, { body: texte, tag: cle }); n.onclick = () => { window.focus(); if (matchId) ouvrirMatch(matchId); }; } catch {}
  }
}
const libMatch = m => `${EQ(m[3]) ? EQ(m[3]).affiche : "?"} ${m[7] === "pre" ? "–" : `${m[5]}–${m[6]}`} ${EQ(m[4]) ? EQ(m[4]).affiche : "?"}`;

// Surveillance des matchs des clubs de cœur (toutes les 40 s quand un match est proche ou en cours)
const etatPrec = new Map(), evVus = new Map();
async function surveiller() {
  if (!FAV.size || document.hidden) return;
  const now = Date.now();
  const suivis = MATCHS.filter(m => (FAV.has(m[3]) || FAV.has(m[4])) && m[7] !== "post" || ((FAV.has(m[3]) || FAV.has(m[4])) && etatPrec.has(m[0]) && etatPrec.get(m[0]).s !== "post"))
    .filter(m => { const t = new Date(m[2]) - now; return t < 65 * 60e3 && t > -180 * 60e3; });
  if (!suivis.length) return;
  for (const m of suivis) if (!etatPrec.has(m[0])) etatPrec.set(m[0], { s: m[7], sc: `${m[5]}-${m[6]}` });
  const jours = [...new Set(suivis.map(m => jourParis(m[2])))];
  await Promise.all(jours.map(j => rafraichir(j)));
  for (const m of suivis) {
    const av = etatPrec.get(m[0]), sc = `${m[5]}-${m[6]}`, t = new Date(m[2]) - Date.now();
    if (m[7] === "pre" && t > 0 && t < 61 * 60e3) alerter(`avant-${m[0]}`, "Dans moins d'une heure", `${libMatch(m)} · ${heure(m[2])} · ${COMPS[m[1]].nom}`, m[0]);
    if (av.s === "pre" && m[7] === "in") alerter(`ko-${m[0]}`, "Coup d'envoi", libMatch(m), m[0]);
    // Détail (buteur, carton rouge) quand la source le permet
    if (m[7] === "in" && m[9] !== "tsdb") {
      try {
        const d = await (await fetch(`${API_ESPN}/${m[9]}/summary?event=${m[0]}`)).json();
        for (const k of d.keyEvents || []) {
          const ty = typeEv((k.type || {}).text); if (ty !== "but" && ty !== "csc" && ty !== "rouge") continue;
          const cle = `ev-${m[0]}-${k.id || (k.clock || {}).displayValue + ty}`;
          const qui = ((k.participants || [])[0] || {}).athlete; const eq = EQ((k.team || {}).id);
          alerter(cle, ty === "rouge" ? `Carton rouge · ${(k.clock || {}).displayValue || ""}` : `But ! ${(k.clock || {}).displayValue || ""}`, `${qui ? qui.displayName + " (" + (eq ? eq.affiche : "") + ") · " : ""}${libMatch(m)}`, m[0]);
        }
        evVus.set(m[0], true);
      } catch {}
    }
    if (av.sc !== sc && m[7] !== "pre" && (m[9] === "tsdb" || !evVus.has(m[0]))) alerter(`sc-${m[0]}-${sc}`, "But !", libMatch(m), m[0]);
    if (av.s !== "post" && m[7] === "post") alerter(`fin-${m[0]}`, "Fin du match", libMatch(m), m[0]);
    etatPrec.set(m[0], { s: m[7], sc });
  }
  majBandeau();
}
setInterval(surveiller, 40e3);
setInterval(majBandeau, 60e3);
majBandeau();
setTimeout(surveiller, 4000);
