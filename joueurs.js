"use strict";
// ---------- Fiches joueurs, comparateur, classements individuels, recherche globale ----------
// STATS_J[équipe][joueur] = [poste, matchs, tit, minutes, buts, passes, tirs, cadrés, jaunes, rouges, arrêts, encaissés]
const JOUEURS = new Map();
for (const eq of LISTE_EQ) {
  const st = (typeof STATS_J !== "undefined" && STATS_J[eq.id]) || {};
  for (const p of eq.effectif || []) JOUEURS.set(eq.id + "|" + p[1], { cle: eq.id + "|" + p[1], nom: p[1], eq, num: p[0], poste: (p[2] || "")[0] || "", nat: p[3], age: p[4], st: st[p[1]] || null });
  for (const [nom, s] of Object.entries(st)) {
    const k = eq.id + "|" + nom;
    if (!JOUEURS.has(k)) JOUEURS.set(k, { cle: k, nom, eq, num: "", poste: posteDe(s[0]), nat: "", age: null, st: s, parti: true });
    else if (!JOUEURS.get(k).poste) JOUEURS.get(k).poste = posteDe(s[0]);
  }
}
function posteDe(a) { return a === "G" ? "G" : LIGNE(a || "") === 1 ? "D" : LIGNE(a || "") <= 3 && a ? "M" : "F"; }
const LIB_POSTE = { G: "Gardien", D: "Défenseur", M: "Milieu", F: "Attaquant" };
const p90 = (x, min) => min >= 90 ? (x / min * 90) : 0;

// Classement individuel : dans la compétition demandée si on a ses stats (STATS_C), sinon toutes compétitions
const IDX_C = { 4: 2, 5: 3 };
const valComp = (j, comp, idx) => { const s = typeof STATS_C !== "undefined" && STATS_C[comp] && STATS_C[comp][j.eq.id] && STATS_C[comp][j.eq.id][j.nom]; return s ? s[IDX_C[idx]] : 0; };
function topJoueurs(comp, idx, n = 10) {
  if (comp && typeof STATS_C !== "undefined" && STATS_C[comp] && IDX_C[idx]) {
    const l = [];
    for (const [tid, d] of Object.entries(STATS_C[comp])) for (const [nom, s] of Object.entries(d)) if (s[IDX_C[idx]] > 0) { const jj = JOUEURS.get(tid + "|" + nom); if (jj) l.push([jj, s]); }
    return l.sort((a, b) => b[1][IDX_C[idx]] - a[1][IDX_C[idx]] || a[1][1] - b[1][1]).slice(0, n).map(([jj, s]) => Object.assign(Object.create(jj), { val: s[IDX_C[idx]] }));
  }
  return [...JOUEURS.values()].filter(j => j.st && j.st[idx] > 0 && (!comp || j.eq.champ === comp))
    .sort((a, b) => b.st[idx] - a.st[idx] || a.st[3] - b.st[3]).slice(0, n).map(jj => Object.assign(Object.create(jj), { val: jj.st[idx] }));
}
function parComp(j) {
  if (typeof STATS_C === "undefined") return "";
  const l = Object.keys(COMPS).map(k => [k, STATS_C[k] && STATS_C[k][j.eq.id] && STATS_C[k][j.eq.id][j.nom]]).filter(x => x[1]);
  if (l.length < 2) return "";
  return `<h3>Par compétition</h3><table class="par-comp"><thead><tr><th></th><th>Matchs</th><th>Min.</th><th>Buts</th><th>Passes</th></tr></thead><tbody>${l.map(([k, s]) => `<tr><td><span class="c" style="--cc:${COMPS[k].coul}">${COMPS[k].nom}</span></td><td>${s[0]}</td><td>${s[1]}</td><td><b>${s[2]}</b></td><td>${s[3]}</td></tr>`).join("")}</tbody></table>`;
}
function formeJoueur(j) {
  const f = typeof FORME_J !== "undefined" && FORME_J[j.eq.id] && FORME_J[j.eq.id][j.nom];
  if (!f || !f.length) return "";
  return `<h3>Forme <span class="sous">5 derniers matchs joués</span></h3><div class="forme-j">${f.map(([d, c, adv, min, b, p, t]) => `<div class="fj-m ${b || p ? "decisif" : ""}"><span class="sous">${dateCourte(d)}</span><b>${esc((EQ(adv) || {}).affiche || "?")}</b><span>${min}'${t ? "" : " (entré)"}</span><span class="gp">${b ? `${b} but${b > 1 ? "s" : ""}` : ""}${b && p ? " · " : ""}${p ? `${p} passe${p > 1 ? "s" : ""}` : ""}${!b && !p ? "—" : ""}</span><i class="c" style="--cc:${COMPS[c] ? COMPS[c].coul : "#888"}"></i></div>`).join("")}</div>`;
}
function butsDe(j) {
  const out = [];
  for (const m of MATCHS) {
    if (m[3] !== j.eq.id && m[4] !== j.eq.id) continue;
    for (const b of (BUTS[m[0]] || [])) if (b[1] === j.nom && b[3] !== "csc") out.push([m, b]);
  }
  return out;
}

// Boîte de dialogue
const dlgJ = document.createElement("dialog"); dlgJ.id = "fiche-joueur"; dlgJ.setAttribute("aria-label", "Fiche joueur");
dlgJ.innerHTML = `<button class="fermer" data-fermer aria-label="Fermer">×</button><div id="fj-corps"></div>`;
document.body.appendChild(dlgJ);
let jOuvert = null, jCompare = null;
function tuiles(j) {
  const s = j.st; if (!s) return `<p class="sous">${j.eq.champ === "L3" ? "Ligue 3 : les sources gratuites ne publient pas les stats individuelles." : "Pas encore de minutes jouées cette saison (ou joueur arrivé depuis)."}</p>`;
  const g = j.poste === "G";
  const t = [["Matchs", s[1]], ["Titulaire", s[2]], ["Minutes", s[3]],
    ...(g ? [["Arrêts", s[10]], ["Buts encaissés", s[11]], ["Encaissés / 90", p90(s[11], s[3]).toFixed(2)]]
      : [["Buts", s[4]], ["Passes D.", s[5]], ["Buts + passes / 90", p90(s[4] + s[5], s[3]).toFixed(2)], ["Tirs", s[6]], ["Tirs cadrés", s[7]], ["Min. par but", s[4] ? Math.round(s[3] / s[4]) : "—"]]),
    ["Jaunes", s[8]], ["Rouges", s[9]]];
  return `<div class="tuiles">${t.map(([l, v]) => `<div class="tuile"><b>${v}</b><span>${l}</span></div>`).join("")}</div>`;
}
const COMP_STATS = [["Buts", 4], ["Passes D.", 5], ["Tirs", 6], ["Tirs cadrés", 7], ["Arrêts", 10], ["Jaunes", 8]];
function comparateur(a, b) {
  if (!a.st || !b.st) return `<p class="sous">Il faut des stats aux deux joueurs.</p>`;
  const ligne = (lib, va, vb, fmt = v => v, inv = false) => { const m = Math.max(va, vb) || 1; const [ga, gb] = inv ? [va < vb, vb < va] : [va > vb, vb > va];
    return `<div class="cmp-l"><span class="cmp-v ${ga ? "mieux" : ""}">${fmt(va)}</span><div class="cmp-b"><i style="width:${va / m * 100}%"></i></div><span class="cmp-lib">${lib}</span><div class="cmp-b d"><i style="width:${vb / m * 100}%"></i></div><span class="cmp-v ${gb ? "mieux" : ""}">${fmt(vb)}</span></div>`; };
  return `<div class="cmp"><div class="cmp-tete"><b>${esc(a.nom)}</b><span>vs</span><b>${esc(b.nom)}</b></div>
    ${ligne("Minutes", a.st[3], b.st[3])}
    ${COMP_STATS.filter(([, i]) => a.st[i] || b.st[i]).map(([l, i]) => ligne(l, a.st[i], b.st[i], v => v, i === 8)).join("")}
    ${ligne("Buts + passes / 90", p90(a.st[4] + a.st[5], a.st[3]), p90(b.st[4] + b.st[5], b.st[3]), v => v.toFixed(2))}
    <p class="sous">Toutes compétitions suivies confondues. Barres : le meilleur des deux = barre pleine.</p></div>`;
}
function ouvrirJoueur(cle, cmp) {
  const j = JOUEURS.get(cle); if (!j) return;
  jOuvert = cle; jCompare = cmp || null;
  const s = j.st, buts = butsDe(j);
  const rangEq = s ? [...JOUEURS.values()].filter(x => x.eq === j.eq && x.st).sort((a, b) => b.st[4] - a.st[4]).findIndex(x => x === j) + 1 : 0;
  const rangLigue = s && s[4] ? topJoueurs(j.eq.champ, 4, 999).findIndex(x => x.cle === j.cle) + 1 : 0;
  const c2 = jCompare && JOUEURS.get(jCompare);
  $("#fj-corps").innerHTML = `<div class="fj-tete">
      ${j.eq.logo ? `<img src="${j.eq.logo}" alt="" width="64" height="64">` : ""}
      <div><span class="ligue-tag">${esc(j.eq.affiche)} · ${COMPS[j.eq.champ].nom}</span><h2>${j.num ? `<span class="fj-num">${esc(j.num)}</span>` : ""}${esc(j.nom)}</h2>
      <p class="sous">${[LIB_POSTE[j.poste], j.nat && paysFr(j.nat), j.age && j.age + " ans", j.parti && "n'est plus dans l'effectif"].filter(Boolean).map(esc).join(" · ")}</p></div>
    </div>
    ${tuiles(j)}
    ${s && s[4] ? `<p class="fj-rang">${rangEq === 1 ? "Meilleur buteur du club" : `${rangEq}e buteur du club`}${rangLigue ? ` · ${rangLigue}e buteur de ${COMPS[j.eq.champ].nom}` : ""}</p>` : ""}
    ${formeJoueur(j)}${parComp(j)}
    ${buts.length ? `<h3>Ses buts</h3><ul class="fj-buts">${buts.slice().reverse().map(([m, b]) => { const adv = EQ(m[3] === j.eq.id ? m[4] : m[3]);
      return `<li><span>${dateCourte(jourParis(m[2]))}</span><span class="c" style="--cc:${COMPS[m[1]].coul}">${m[1]}</span><a href="#" data-match-j="${m[0]}">${m[3] === j.eq.id ? "" : "@ "}${esc(adv ? adv.affiche : "?")} · ${m[5]}–${m[6]}</a><b>${b[0]}'${b[3] === "p" ? " (pen.)" : ""}</b></li>`; }).join("")}</ul>` : ""}
    <div class="fj-cmp">
      <h3>Comparer</h3>
      <input id="fj-cherche" placeholder="Nom d'un autre joueur…" autocomplete="off">
      <div id="fj-res" class="res-recherche"></div>
      ${c2 ? comparateur(j, c2) : ""}
    </div>
    <div class="fj-actions"><button data-fiche-j="${j.eq.id}">Voir ${esc(j.eq.affiche)}</button>${s ? `<button class="principal" data-partager-j>Partager sa fiche</button>` : ""}</div>`;
  if (!dlgJ.open) dlgJ.showModal();
  dlgJ.scrollTop = 0;
}
function chercher(q, max = 8, avecEquipes = true) {
  const n = norm(q); if (n.length < 2) return [];
  const eqs = avecEquipes ? LISTE_EQ.filter(e => norm(e.affiche).includes(n) || norm(e.nom).includes(n)).slice(0, 4).map(e => ({ type: "eq", e })) : [];
  const js = [...JOUEURS.values()].filter(j => !j.parti && norm(j.nom).includes(n))
    .sort((a, b) => (norm(a.nom).startsWith(n) ? 0 : 1) - (norm(b.nom).startsWith(n) ? 0 : 1) || ((b.st || [])[1] || 0) - ((a.st || [])[1] || 0)).slice(0, max).map(j => ({ type: "j", j }));
  return [...eqs, ...js];
}
const ligneRes = r => r.type === "eq"
  ? `<button data-res-eq="${r.e.id}">${r.e.logo ? `<img src="${r.e.logo}" alt="" width="22" height="22">` : ""}<b>${esc(r.e.affiche)}</b><span>${COMPS[r.e.champ].nom}</span></button>`
  : `<button data-res-j="${esc(r.j.cle)}">${r.j.eq.logo ? `<img src="${r.j.eq.logo}" alt="" width="22" height="22">` : ""}<b>${esc(r.j.nom)}</b><span>${esc(r.j.eq.affiche)}${r.j.st && r.j.st[4] ? ` · ${r.j.st[4]} but${r.j.st[4] > 1 ? "s" : ""}` : ""}</span></button>`;

dlgJ.addEventListener("input", e => {
  if (e.target.id !== "fj-cherche") return;
  $("#fj-res").innerHTML = chercher(e.target.value, 6, false).filter(r => r.j.cle !== jOuvert).map(ligneRes).join("");
});
dlgJ.addEventListener("click", e => {
  if (e.target === dlgJ || e.target.closest("[data-fermer]")) return dlgJ.close();
  const r = e.target.closest("[data-res-j]"); if (r) return ouvrirJoueur(jOuvert, r.dataset.resJ);
  const f = e.target.closest("[data-fiche-j]"); if (f) { dlgJ.close(); return ouvrirEquipe(f.dataset.ficheJ); }
  const m = e.target.closest("[data-match-j]"); if (m) { e.preventDefault(); dlgJ.close(); return ouvrirMatch(m.dataset.matchJ); }
  if (e.target.closest("[data-partager-j]")) {
    const j = JOUEURS.get(jOuvert), s = j.st;
    partagerCarte({ sur: `${j.eq.affiche} · saison 2026-27`, titre: j.nom, logos: [j.eq.logo],
      grand: j.poste === "G" ? `${s[10]} arrêts · ${s[11]} encaissés` : `${s[4]} but${s[4] > 1 ? "s" : ""} · ${s[5]} passe${s[5] > 1 ? "s" : ""} D.`,
      lignes: [`${s[1]} matchs · ${s[3]} minutes`, j.poste === "G" ? "" : `${p90(s[4] + s[5], s[3]).toFixed(2)} but ou passe décisive par match`].filter(Boolean) });
  }
});

// Recherche globale dans l'en-tête
const zoneR = document.createElement("div"); zoneR.className = "recherche";
zoneR.innerHTML = `<input id="recherche" type="search" placeholder="Joueur, club…" aria-label="Rechercher un joueur ou un club" autocomplete="off"><div id="recherche-res" class="res-recherche flottant" hidden></div>`;
$(".tete .onglets").before(zoneR);
$("#recherche").addEventListener("input", e => {
  const l = chercher(e.target.value); const z = $("#recherche-res");
  z.hidden = !e.target.value.trim(); z.innerHTML = l.length ? l.map(ligneRes).join("") : `<p class="sous">Aucun résultat.</p>`;
});
$("#recherche").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); const b = $("#recherche-res button"); if (b) b.click(); } if (e.key === "Escape") { e.target.value = ""; $("#recherche-res").hidden = true; } });
$("#recherche-res").addEventListener("click", e => {
  const j = e.target.closest("[data-res-j]"), q = e.target.closest("[data-res-eq]");
  if (!j && !q) return;
  $("#recherche-res").hidden = true; $("#recherche").value = ""; $("#recherche").blur();
  j ? ouvrirJoueur(j.dataset.resJ) : ouvrirEquipe(q.dataset.resEq);
});
document.addEventListener("click", e => { if (!e.target.closest(".recherche")) $("#recherche-res").hidden = true; });

// Effectif cliquable dans la fiche équipe
$("#eq-fiche").addEventListener("click", e => { const t = e.target.closest("[data-joueur]"); if (t) ouvrirJoueur(t.dataset.joueur); });
