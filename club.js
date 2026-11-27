"use strict";
// ---------- Mon club (coach amateur) ----------
const CLUB0 = { nom: "", categorie: "", joueurs: [], matchs: [] };
let C = lire("tf-club", null) || JSON.parse(JSON.stringify(CLUB0));
const sauverClub = () => ecrire("tf-club", C);
const uid = () => Math.random().toString(36).slice(2, 9);
const POSTES_C = { G: "Gardien", D: "Défenseur", M: "Milieu", A: "Attaquant" };
const ORDRE_P = { G: 0, D: 1, M: 2, A: 3 };
let ouvertConv = null;
const jN = id => C.joueurs.find(j => j.id === id);
function bilanClub() {
  const joues = C.matchs.filter(m => m.score && m.score.p !== "" && m.score.c !== "" && m.score.p != null);
  let v = 0, n = 0, d = 0, bp = 0, bc = 0; const buts = {}, pres = {};
  joues.forEach(m => { const p = +m.score.p, c = +m.score.c; bp += p; bc += c; p > c ? v++ : p < c ? d++ : n++; (m.buteurs || []).forEach(id => buts[id] = (buts[id] || 0) + 1); });
  C.matchs.forEach(m => (m.convoques || []).forEach(id => pres[id] = (pres[id] || 0) + 1));
  return { j: joues.length, v, n, d, bp, bc, buts, pres };
}
function messageConvocation(m) {
  const d = m.date ? new Date(m.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "date à fixer";
  const conv = (m.convoques || []).map(jN).filter(Boolean).sort((a, b) => ORDRE_P[a.poste] - ORDRE_P[b.poste] || a.nom.localeCompare(b.nom));
  return [`⚽ ${C.nom || "Équipe"}${C.categorie ? " " + C.categorie : ""} – Convocation`,
    `${m.lieu === "dom" ? "🏠 À domicile" : "🚌 À l'extérieur"} contre ${m.adversaire || "?"}`,
    `📅 ${d}${m.heure ? " · coup d'envoi " + m.heure : ""}`,
    m.rdv ? `⏰ Rendez-vous ${m.rdv}${m.adresse ? " – " + m.adresse : ""}` : (m.adresse ? `📍 ${m.adresse}` : ""),
    "", `Convoqués (${conv.length}) :`, ...conv.map(j => `• ${j.nom}${j.num ? " (" + j.num + ")" : ""}`),
    "", m.message || "Merci de confirmer votre présence. Pensez à vos protège-tibias et à vos 2 paires de chaussettes 💪"].filter((x, i, t) => x !== "" || t[i - 1] !== "").join("\n");
}
function rendreClub() {
  const b = bilanClub();
  const joueursTri = C.joueurs.slice().sort((a, b) => ORDRE_P[a.poste] - ORDRE_P[b.poste] || (+a.num || 99) - (+b.num || 99));
  const matchsTri = C.matchs.slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const topButeurs = Object.entries(b.buts).sort((x, y) => y[1] - x[1]).slice(0, 5);
  $("#club-corps").innerHTML = `
  <div class="entete-vue"><h2>Mon club</h2><p class="sous">Pour le coach du dimanche : ton effectif, tes matchs, les convocations prêtes à envoyer sur WhatsApp et la compo directement sur le tableau. Tout reste sur cet appareil (pense à exporter une sauvegarde).</p></div>
  <div class="club-id">
    <input id="cl-nom" placeholder="Nom de l'équipe (ex. US Venoix)" value="${esc(C.nom)}">
    <input id="cl-cat" placeholder="Catégorie (ex. Seniors D2, U15)" value="${esc(C.categorie)}">
    <button id="cl-export">Exporter la sauvegarde</button>
    <label class="bouton-fichier">Importer<input type="file" id="cl-import" accept="application/json" hidden></label>
  </div>
  <div class="club-grille">
    <section class="bloc">
      <h3>Effectif <span class="sous">${C.joueurs.length} joueurs</span></h3>
      <form id="cl-ajout-j" class="ligne-form">
        <input name="nom" placeholder="Prénom Nom" required>
        <input name="num" type="number" min="1" max="99" placeholder="N°" class="court">
        <select name="poste" class="auto">${Object.entries(POSTES_C).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <button class="principal">Ajouter</button>
      </form>
      <table class="effectif club-eff"><tbody>${joueursTri.map(j => `<tr class="${j.blesse ? "blesse" : ""}">
        <td class="n">${esc(j.num || "")}</td><td>${esc(j.nom)}</td><td class="pays">${POSTES_C[j.poste]}</td>
        <td class="tit">${b.buts[j.id] ? b.buts[j.id] + " but" + (b.buts[j.id] > 1 ? "s" : "") : ""}</td>
        <td><label class="sous"><input type="checkbox" data-blesse="${j.id}" ${j.blesse ? "checked" : ""}> indispo</label></td>
        <td><button class="mini" data-sup-j="${j.id}" aria-label="Retirer ${esc(j.nom)}">×</button></td></tr>`).join("") || `<tr><td class="sous">Ajoute tes joueurs ci-dessus.</td></tr>`}</tbody></table>
    </section>
    <section class="bloc">
      <h3>Matchs</h3>
      <form id="cl-ajout-m" class="ligne-form">
        <input name="adversaire" placeholder="Adversaire" required>
        <input name="date" type="date" required>
        <input name="heure" type="time" value="15:00" class="court">
        <select name="lieu" class="auto"><option value="dom">Domicile</option><option value="ext">Extérieur</option></select>
        <button class="principal">Ajouter</button>
      </form>
      <div class="cl-matchs">${matchsTri.map(m => {
        const joue = m.score && m.score.p !== "" && m.score.p != null;
        const r = joue ? (+m.score.p > +m.score.c ? "V" : +m.score.p < +m.score.c ? "D" : "N") : "";
        return `<article class="cl-match ${ouvertConv === m.id ? "ouvert" : ""}">
          <div class="cl-m-tete"><span class="d">${m.date ? new Date(m.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "—"} ${esc(m.heure || "")}</span>
            <b>${m.lieu === "dom" ? "vs" : "@"} ${esc(m.adversaire)}</b>
            ${joue ? `<span class="r r${r}">${r}</span><b>${m.score.p}-${m.score.c}</b>` : `<span class="sous">${(m.convoques || []).length} convoqués</span>`}
            <button data-ouvrir="${m.id}">${ouvertConv === m.id ? "Fermer" : "Ouvrir"}</button></div>
          ${ouvertConv === m.id ? `<div class="cl-m-corps">
            <div class="ligne-form">
              <label class="sous">RDV <input data-champ="rdv" value="${esc(m.rdv || "")}" placeholder="13:45" class="court"></label>
              <input data-champ="adresse" value="${esc(m.adresse || "")}" placeholder="Stade / adresse">
            </div>
            <h4>Convoqués <span>${(m.convoques || []).length}</span> <button class="mini" data-tous="${m.id}">Tous les dispos</button></h4>
            <div class="conv">${joueursTri.map(j => `<label class="${j.blesse ? "blesse" : ""}"><input type="checkbox" data-conv="${j.id}" ${(m.convoques || []).includes(j.id) ? "checked" : ""}> ${esc(j.nom)} <span class="sous">${j.poste}</span></label>`).join("") || `<span class="sous">Ajoute d'abord des joueurs.</span>`}</div>
            <textarea data-champ="message" rows="2" placeholder="Mot du coach (facultatif)">${esc(m.message || "")}</textarea>
            <pre class="apercu-msg">${esc(messageConvocation(m))}</pre>
            <div class="ligne-form">
              <button class="principal" data-copier="${m.id}">Copier la convocation</button>
              <a class="bouton" href="https://wa.me/?text=${encodeURIComponent(messageConvocation(m))}" target="_blank" rel="noopener">Ouvrir dans WhatsApp</a>
              <select data-sysc="${m.id}" class="auto">${optsSys(m.sys || "4-4-2")}</select>
              <button data-compo="${m.id}">Faire la compo sur le tableau</button>
            </div>
            <h4>Résultat</h4>
            <div class="ligne-form">
              <input type="number" min="0" data-score="p" value="${m.score ? esc(m.score.p) : ""}" placeholder="Nous" class="court">
              <span>–</span>
              <input type="number" min="0" data-score="c" value="${m.score ? esc(m.score.c) : ""}" placeholder="Eux" class="court">
            </div>
            <div class="conv">${(m.convoques || []).map(jN).filter(Boolean).map(j => `<span class="buteur"><button class="mini" data-but="${j.id}" title="Ajouter un but">⚽ ${esc(j.nom)}</button>${(m.buteurs || []).filter(x => x === j.id).length ? `<b>${(m.buteurs || []).filter(x => x === j.id).length}</b><button class="mini" data-moinsbut="${j.id}" aria-label="Retirer un but">−</button>` : ""}</span>`).join("")}</div>
            <button class="mini danger" data-sup-m="${m.id}">Supprimer ce match</button>
          </div>` : ""}
        </article>`; }).join("") || `<p class="sous">Ajoute ton prochain match.</p>`}</div>
    </section>
    <section class="bloc">
      <h3>Saison</h3>
      <div class="cl-bilan"><div><b>${b.j}</b><span>matchs</span></div><div><b>${b.v}</b><span>victoires</span></div><div><b>${b.n}</b><span>nuls</span></div><div><b>${b.d}</b><span>défaites</span></div><div><b>${b.bp}-${b.bc}</b><span>buts</span></div></div>
      <h4>Buteurs</h4>${topButeurs.length ? `<ol class="top">${topButeurs.map(([id, k]) => `<li><span>${esc((jN(id) || {}).nom || "?")}</span><b>${k}</b></li>`).join("")}</ol>` : `<p class="sous">Pas encore de buts enregistrés.</p>`}
      <h4>Présences (convocations)</h4>${C.joueurs.length ? `<ol class="top">${C.joueurs.slice().sort((x, y) => (b.pres[y.id] || 0) - (b.pres[x.id] || 0)).slice(0, 8).map(j => `<li><span>${esc(j.nom)}</span><b>${b.pres[j.id] || 0}</b></li>`).join("")}</ol>` : ""}
    </section>
  </div>`;
}
const mO = () => C.matchs.find(m => m.id === ouvertConv);
const zClub = $("#club-corps");
zClub.addEventListener("submit", e => {
  e.preventDefault(); const f = new FormData(e.target);
  if (e.target.id === "cl-ajout-j") { C.joueurs.push({ id: uid(), nom: f.get("nom").trim(), num: f.get("num"), poste: f.get("poste"), blesse: false }); }
  if (e.target.id === "cl-ajout-m") { const m = { id: uid(), adversaire: f.get("adversaire").trim(), date: f.get("date"), heure: f.get("heure"), lieu: f.get("lieu"), convoques: [], buteurs: [], score: null }; C.matchs.push(m); ouvertConv = m.id; }
  sauverClub(); rendreClub();
  const champ = e.target.querySelector("input"); if (champ && e.target.id === "cl-ajout-j") $("#cl-ajout-j input").focus();
});
zClub.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "cl-nom") { C.nom = t.value; return sauverClub(); }
  if (t.id === "cl-cat") { C.categorie = t.value; return sauverClub(); }
  const m = mO(); if (!m) return;
  if (t.dataset.champ) { m[t.dataset.champ] = t.value; sauverClub(); const pre = $(".apercu-msg"); if (pre) pre.textContent = messageConvocation(m); const wa = zClub.querySelector("a.bouton"); if (wa) wa.href = "https://wa.me/?text=" + encodeURIComponent(messageConvocation(m)); }
  if (t.dataset.score) { m.score = m.score || { p: "", c: "" }; m.score[t.dataset.score] = t.value; sauverClub(); }
});
zClub.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.blesse) { jN(t.dataset.blesse).blesse = t.checked; sauverClub(); rendreClub(); }
  if (t.dataset.conv) { const m = mO(); m.convoques = t.checked ? [...new Set([...(m.convoques || []), t.dataset.conv])] : m.convoques.filter(x => x !== t.dataset.conv); sauverClub(); rendreClub(); }
  if (t.dataset.sysc) { mO().sys = t.value; sauverClub(); }
  if (t.dataset.score) rendreClub();
  if (t.id === "cl-import" && t.files[0]) t.files[0].text().then(txt => { try { const d = JSON.parse(txt); if (!Array.isArray(d.joueurs)) throw 0; C = d; sauverClub(); rendreClub(); } catch { alert("Fichier de sauvegarde invalide."); } });
});
zClub.addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t) return;
  const ds = t.dataset;
  if (ds.supJ) { if (!confirm("Retirer ce joueur de l'effectif ?")) return; C.joueurs = C.joueurs.filter(j => j.id !== ds.supJ); C.matchs.forEach(m => { m.convoques = (m.convoques || []).filter(x => x !== ds.supJ); m.buteurs = (m.buteurs || []).filter(x => x !== ds.supJ); }); }
  else if (ds.ouvrir) ouvertConv = ouvertConv === ds.ouvrir ? null : ds.ouvrir;
  else if (ds.tous) { const m = mO(); m.convoques = C.joueurs.filter(j => !j.blesse).map(j => j.id); }
  else if (ds.but) { const m = mO(); m.buteurs = [...(m.buteurs || []), ds.but]; }
  else if (ds.moinsbut) { const m = mO(); const i = m.buteurs.indexOf(ds.moinsbut); if (i >= 0) m.buteurs.splice(i, 1); }
  else if (ds.supM) { if (!confirm("Supprimer ce match ?")) return; C.matchs = C.matchs.filter(m => m.id !== ds.supM); ouvertConv = null; }
  else if (ds.copier) { try { await navigator.clipboard.writeText(messageConvocation(mO())); t.textContent = "Copié ✓"; setTimeout(() => t.textContent = "Copier la convocation", 1600); } catch { t.textContent = "Copie impossible"; } return; }
  else if (ds.compo) return compoClub(mO());
  else if (t.id === "cl-export") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(C, null, 1)], { type: "application/json" })); a.download = `mon-club-${new Date().toISOString().slice(0, 10)}.json`; a.click(); return; }
  else return;
  sauverClub(); rendreClub();
});
function compoClub(m) {
  const sys = m.sys || "4-4-2";
  const conv = (m.convoques || []).map(jN).filter(Boolean).sort((a, b) => ORDRE_P[a.poste] - ORDRE_P[b.poste]);
  E.monEq = ""; E.advEq = "";
  E.moi = equipeNeuve(sys, C.nom || "Mon équipe", false);
  E.moi.joueurs.forEach((j, i) => { if (conv[i]) { j.nom = conv[i].nom; j.num = conv[i].num || j.num; } });
  E.adv = equipeNeuve("4-4-2", m.adversaire || "Adversaire", true);
  E.traces = { def: [], off: [] }; E.ballon = { def: [0.5, 0.5], off: [0.5, 0.5] }; E.sequence = [];
  E.notes = conv.length > 11 ? `Remplaçants : ${conv.slice(11).map(j => j.nom).join(", ")}` : "";
  sel = null; sauver(); panneau(); rendre(); aller("tableau");
}
HOOKS_VUE.club = rendreClub;
