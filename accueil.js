"use strict";
// ---------- Accueil : tableau de bord du jour ----------
const vueA = document.createElement("section"); vueA.id = "vue-accueil"; vueA.className = "vue";
$("main").prepend(vueA);
const ongletA = document.createElement("button"); ongletA.dataset.vue = "accueil"; ongletA.textContent = "Accueil";
$(".onglets").prepend(ongletA);
ongletA.onclick = () => aller("accueil");

let compClassement = lire("tf-comp-acc", "L1");
const CHAMPS = ["L1", "PL", "LIGA", "SA", "BL", "L2", "L3"];
const resPour = (m, id) => { const dom = m[3] === id, p = +(dom ? m[5] : m[6]), c = +(dom ? m[6] : m[5]); return p > c ? "V" : p < c ? "D" : "N"; };
const derniers = (id, n = 5) => MATCHS.filter(m => (m[3] === id || m[4] === id) && m[7] === "post").slice(-n);
const pastillesForme = id => derniers(id).map(m => { const r = resPour(m, id); return `<span class="r r${r}">${r}</span>`; }).join("");

function ligneMatchCompacte(m) {
  const d = EQ(m[3]), x = EQ(m[4]);
  const centre = m[7] === "pre" ? `<span class="h">${heure(m[2])}</span>` : `<b>${m[5]}–${m[6]}</b>${m[7] === "in" ? `<em class="live">${esc(m.direct || "direct")}</em>` : ""}`;
  return `<button class="lmc ${m[7]} ${FAV.has(m[3]) || FAV.has(m[4]) ? "fav" : ""}" data-match="${m[0]}" data-score="${m[5]}-${m[6]}">
    <i class="c" style="--cc:${COMPS[m[1]].coul}" title="${COMPS[m[1]].nom}"></i>
    <span class="e d"><span class="n">${esc(d ? d.affiche : "?")}</span>${d && d.logo ? `<img src="${d.logo}" alt="" width="20" height="20" loading="lazy">` : ""}</span>
    <span class="sc">${centre}</span>
    <span class="e">${x && x.logo ? `<img src="${x.logo}" alt="" width="20" height="20" loading="lazy">` : ""}<span class="n">${esc(x ? x.affiche : "?")}</span></span></button>`;
}

function carteClub(id) {
  const eq = EQ(id); if (!eq) return "";
  const prochain = MATCHS.find(m => (m[3] === id || m[4] === id) && m[7] !== "post");
  const dernier = derniers(id, 1)[0];
  const cl = !estCoupe(eq.champ) ? classement(eq.champ) : [], rang = cl.findIndex(x => x.id === id) + 1;
  const top = typeof JOUEURS !== "undefined" ? [...JOUEURS.values()].filter(j => j.eq === eq && j.st && j.st[4]).sort((a, b) => b.st[4] - a.st[4])[0] : null;
  const P = prochain && prochain[7] === "pre" && typeof predire === "function" ? predire(prochain) : null;
  const advP = prochain && EQ(prochain[3] === id ? prochain[4] : prochain[3]);
  return `<article class="carte-club">
    <header>${eq.logo ? `<img src="${eq.logo}" alt="" width="48" height="48">` : ""}<div><span class="ligue-tag">★ Club de cœur</span><h3>${esc(eq.affiche)}</h3></div>
      ${rang ? `<div class="rang"><b>${rang}<sup>e</sup></b><span>${cl[rang - 1].pts} pts</span></div>` : ""}</header>
    <div class="cc-grille">
      ${prochain ? `<button class="cc-bloc" data-match="${prochain[0]}"><span class="sous">${prochain[7] === "in" ? "En direct" : "Prochain match"}</span>
        <b>${prochain[3] === id ? "vs" : "@"} ${esc(advP ? advP.affiche : "?")}</b>
        <span>${prochain[7] === "in" ? `<em class="live">${prochain[5]}–${prochain[6]}</em>` : `${dateCourte(jourParis(prochain[2]))} · ${heure(prochain[2])}`}</span>
        ${P ? `<span class="sous">Victoire ${pc(prochain[3] === id ? P.v : P.d)} · nul ${pc(P.n)}</span>` : ""}</button>` : ""}
      ${dernier ? `<button class="cc-bloc" data-match="${dernier[0]}"><span class="sous">Dernier match</span><b><span class="r r${resPour(dernier, id)}">${resPour(dernier, id)}</span> ${dernier[3] === id ? dernier[5] : dernier[6]}–${dernier[3] === id ? dernier[6] : dernier[5]}</b><span>${dernier[3] === id ? "vs" : "@"} ${esc((EQ(dernier[3] === id ? dernier[4] : dernier[3]) || {}).affiche || "")}</span></button>` : ""}
      <div class="cc-bloc"><span class="sous">Forme</span><span class="forme">${pastillesForme(id)}</span>${top ? `<span>Buteur : <a href="#" data-joueur-a="${esc(top.cle)}">${esc(top.nom)}</a> (${top.st[4]})</span>` : ""}</div>
    </div>
    <div class="cc-actions"><button data-fiche="${id}">Fiche du club</button>${prochain && advP ? `<button data-dos-moi="${id}" data-dos-adv="${advP.id}">Dossier sur ${esc(advP.affiche)}</button><button class="principal" data-moi="${id}" data-adv="${advP.id}">Préparer le match</button>` : ""}</div>
  </article>`;
}

function tableClassement(comp) {
  const cl = classement(comp);
  if (!cl.length) return `<p class="sous">Pas encore de résultats.</p>`;
  const n = cl.length, zones = { L1: [4, 6, n - 2], PL: [4, 6, n - 3], LIGA: [4, 6, n - 3], SA: [4, 6, n - 3], L2: [2, 5, n - 2], L3: [2, 3, n - 3], BL: [4, 6, n - 3] }[comp] || [0, 0, n];
  return `<table class="classement"><thead><tr><th></th><th class="g">Équipe</th><th>J</th><th>Diff</th><th>Pts</th><th class="f">Forme</th></tr></thead><tbody>${cl.map((t, i) => {
    const eq = EQ(t.id), z = i < zones[0] ? "z1" : i < zones[1] ? "z2" : i >= zones[2] ? "z3" : "";
    return `<tr class="${z} ${FAV.has(t.id) ? "fav" : ""}" data-fiche="${t.id}"><td class="rg">${i + 1}</td><td class="g">${eq && eq.logo ? `<img src="${eq.logo}" alt="" width="18" height="18" loading="lazy">` : ""}${esc(eq ? eq.affiche : t.id)}</td><td>${t.j}</td><td>${t.bp - t.bc > 0 ? "+" : ""}${t.bp - t.bc}</td><td><b>${t.pts}</b></td><td class="f">${pastillesForme(t.id)}</td></tr>`;
  }).join("")}</tbody></table><p class="sous leg-zones"><i class="z1"></i>Haut de tableau <i class="z2"></i>Places européennes ou barrages <i class="z3"></i>Relégation · calculé à partir des résultats</p>`;
}

function listeTop(comp, idx, unite) {
  const l = topJoueurs(comp, idx, 8);
  if (!l.length) return `<p class="sous">${comp === "L3" ? "Stats individuelles non publiées en Ligue 3." : "Pas encore de données."}</p>`;
  return `<ol class="top-j">${l.map(j => `<li><button data-joueur-a="${esc(j.cle)}">${j.eq.logo ? `<img src="${j.eq.logo}" alt="" width="18" height="18" loading="lazy">` : ""}<span>${esc(j.nom)}</span><b>${j.val}</b></button></li>`).join("")}</ol>`;
}

function tendances() {
  const out = [];
  const champ = MATCHS.filter(m => m[7] === "post" && !estCoupe(m[1]));
  // Équipes en forme : points sur les 5 derniers matchs (toutes compétitions)
  const forme = LISTE_EQ.filter(e => !estCoupe(e.champ)).map(e => { const d = derniers(e.id); return { e, pts: d.reduce((s, m) => s + ({ V: 3, N: 1, D: 0 }[resPour(m, e.id)]), 0), n: d.length }; }).filter(x => x.n === 5);
  const chaud = forme.sort((a, b) => b.pts - a.pts).slice(0, 3), froid = forme.slice().sort((a, b) => a.pts - b.pts).slice(0, 3);
  out.push(["En feu", chaud.map(x => `<button data-fiche="${x.e.id}">${esc(x.e.affiche)} <b>${x.pts}/15</b></button>`).join("")]);
  out.push(["Dans le dur", froid.map(x => `<button data-fiche="${x.e.id}">${esc(x.e.affiche)} <b>${x.pts}/15</b></button>`).join("")]);
  // Séries d'invincibilité en cours
  const series = LISTE_EQ.filter(e => !estCoupe(e.champ)).map(e => { const l = MATCHS.filter(m => (m[3] === e.id || m[4] === e.id) && m[7] === "post"); let n = 0; for (let i = l.length - 1; i >= 0 && resPour(l[i], e.id) !== "D"; i--) n++; return { e, n }; }).sort((a, b) => b.n - a.n).slice(0, 3);
  out.push(["Invaincus depuis", series.map(x => `<button data-fiche="${x.e.id}">${esc(x.e.affiche)} <b>${x.n} matchs</b></button>`).join("")]);
  // Buts dans le dernier quart d'heure
  const fin = {};
  for (const m of champ) for (const b of BUTS[m[0]] || []) if (b[0] >= 76 && b[3] !== "csc") fin[b[2]] = (fin[b[2]] || 0) + 1;
  const tf = Object.entries(fin).sort((a, b) => b[1] - a[1]).slice(0, 3);
  out.push(["Buts après la 75e", tf.map(([id, n]) => `<button data-fiche="${id}">${esc((EQ(id) || {}).affiche || id)} <b>${n}</b></button>`).join("")]);
  return out.map(([t, h]) => `<div class="tend"><span class="sous">${t}</span><div>${h}</div></div>`).join("");
}

function faitsRecents() {
  const fin = Date.now(), deb = fin - 4 * 864e5;
  const ms = MATCHS.filter(m => m[7] === "post" && new Date(m[2]) >= deb && new Date(m[2]) <= fin);
  if (!ms.length) return "";
  const f = [];
  const ecart = ms.slice().sort((a, b) => Math.abs(b[5] - b[6]) - Math.abs(a[5] - a[6]))[0];
  if (ecart && Math.abs(ecart[5] - ecart[6]) >= 3) f.push([ecart, `Plus large score : ${libMatch(ecart)}`]);
  const prolifique = ms.slice().sort((a, b) => (+b[5] + +b[6]) - (+a[5] + +a[6]))[0];
  if (prolifique && +prolifique[5] + +prolifique[6] >= 5 && prolifique !== ecart) f.push([prolifique, `Festival : ${libMatch(prolifique)}, ${+prolifique[5] + +prolifique[6]} buts`]);
  for (const m of ms) {
    const c = {}; for (const b of BUTS[m[0]] || []) if (b[3] !== "csc") c[b[1]] = (c[b[1]] || 0) + 1;
    for (const [n, k] of Object.entries(c)) if (k >= 3) f.push([m, `${k === 3 ? "Triplé" : k + " buts"} de ${n} · ${libMatch(m)}`]);
    const tard = (BUTS[m[0]] || []).filter(b => b[0] >= 88);
    const dern = tard[tard.length - 1];
    if (dern && Math.abs(m[5] - m[6]) <= 1) f.push([m, `But à la ${dern[0]}e de ${dern[1]} · ${libMatch(m)}`]);
  }
  return f.slice(0, 6).map(([m, t]) => `<li><button data-match="${m[0]}"><i class="c" style="--cc:${COMPS[m[1]].coul}"></i>${esc(t)}</button></li>`).join("");
}

function rendreAccueil() {
  const aujourd = (PAR_JOUR.get(AUJ) || []).slice().sort((a, b) => a[2].localeCompare(b[2]));
  const prochainJour = aujourd.length ? AUJ : [...PAR_JOUR.keys()].sort().find(j => j > AUJ);
  const duJour = aujourd.length ? aujourd : (PAR_JOUR.get(prochainJour) || []);
  const live = duJour.filter(m => m[7] === "in").length;
  const parComp = {}; duJour.forEach(m => (parComp[m[1]] = parComp[m[1]] || []).push(m));
  const fav = [...FAV][0];
  const bp = bilanPronos(), faits = faitsRecents();
  const jdj = typeof joueurDuJour === "function" ? joueurDuJour() : null;
  vueA.innerHTML = `
  <div class="acc-hero">
    <div><span class="sous">${dateLongue(AUJ).replace(/^./, c => c.toUpperCase())}</span>
      <h2>${aujourd.length ? `${aujourd.length} match${aujourd.length > 1 ? "s" : ""} aujourd'hui` : "Pas de match aujourd'hui"}${live ? ` <em class="live">${live} en direct</em>` : ""}</h2></div>
    <div class="acc-raccourcis">
      <button data-aller="quiz" class="jdj-btn">${jdj && (jdj.essais.some(e => e === jdj.cible.nom) ? "✓ " : "")}Joueur du jour</button>
      <button data-aller="tableau">Tableau tactique</button>
    </div>
  </div>
  ${fav ? carteClub(fav) : `<article class="carte-club vide"><p><b>Choisis ton club de cœur</b> : ouvre sa fiche dans Équipes et touche l'étoile. Tu verras ici son prochain match, sa forme et ses alertes.</p><button data-aller="equipes">Choisir mon club</button></article>`}
  <div class="acc-grille">
    <section class="acc-bloc acc-matchs">
      <h3>${aujourd.length ? "Matchs du jour" : `Prochains matchs · ${dateCourte(prochainJour || AUJ)}`}</h3>
      ${Object.entries(parComp).sort((a, b) => Object.keys(COMPS).indexOf(a[0]) - Object.keys(COMPS).indexOf(b[0])).map(([k, l]) => `<h4 style="--cc:${COMPS[k].coul}">${COMPS[k].nom}</h4>${l.map(ligneMatchCompacte).join("")}`).join("") || `<p class="sous">Aucun match prévu.</p>`}
      <button class="lien-plus" data-aller="calendrier">Tout le calendrier →</button>
    </section>
    <section class="acc-bloc acc-classement">
      <h3>Classements</h3>
      <div class="puces-comp">${CHAMPS.map(k => `<button data-cl="${k}" class="${k === compClassement ? "actif" : ""}" style="--cc:${COMPS[k].coul}">${COMPS[k].nom}</button>`).join("")}</div>
      <div class="cl-zone">${tableClassement(compClassement)}</div>
    </section>
    <section class="acc-bloc">
      <h3>Buteurs <span class="sous">${COMPS[compClassement].nom}</span></h3>
      ${listeTop(compClassement, 4)}
      <h3 style="margin-top:18px">Passeurs</h3>
      ${listeTop(compClassement, 5)}
    </section>
    <section class="acc-bloc">
      <h3>Tendances</h3>
      ${tendances()}
      ${faits ? `<h3 style="margin-top:18px">Les faits des 4 derniers jours</h3><ul class="faits">${faits}</ul>` : ""}
    </section>
    <section class="acc-bloc">
      <h3>Mes pronos</h3>
      <div class="tuiles petites"><div class="tuile"><b>${bp.pts}</b><span>points</span></div><div class="tuile"><b>${bp.exacts}</b><span>scores exacts</span></div><div class="tuile"><b>${bp.bons}</b><span>bons résultats</span></div><div class="tuile"><b>${bp.attente}</b><span>en attente</span></div></div>
      <p class="sous">Ouvre un match à venir pour voir la prédiction et donner ton score.</p>
      <div class="ligne">${bp.joues ? `<button data-partager-bilan>Partager mon bilan</button>` : ""}<button data-aller="ligues">Ligues entre amis</button></div>
    </section>
  </div>`;
}
vueA.addEventListener("click", e => {
  const al = e.target.closest("[data-aller]"); if (al) return aller(al.dataset.aller);
  const cl = e.target.closest("[data-cl]"); if (cl) { compClassement = cl.dataset.cl; ecrire("tf-comp-acc", compClassement); return rendreAccueil(); }
  const j = e.target.closest("[data-joueur-a]"); if (j) { e.preventDefault(); return ouvrirJoueur(j.dataset.joueurA); }
  const dq = e.target.closest("[data-dos-adv]"); if (dq) return ouvrirDossier(dq.dataset.dosMoi, dq.dataset.dosAdv);
  if (e.target.closest("[data-partager-bilan]")) { const b = bilanPronos(); return partagerCarte({ sur: "Saison 2026-27", titre: "Mon bilan pronos", grand: `${b.pts} points`, lignes: [`${b.exacts} score${b.exacts > 1 ? "s" : ""} exact${b.exacts > 1 ? "s" : ""} · ${b.bons} bon${b.bons > 1 ? "s" : ""} résultat${b.bons > 1 ? "s" : ""} sur ${b.joues} matchs`] }); }
  clicMatchs(e);
});
HOOKS_VUE.accueil = rendreAccueil;
// Rafraîchit l'accueil quand les scores changent
setInterval(() => { if (vueA.classList.contains("actif") && !document.hidden) { const j = AUJ; rafraichir(j).then(() => { const av = [...vueA.querySelectorAll(".lmc")].map(b => b.dataset.score); rendreAccueil(); vueA.querySelectorAll(".lmc").forEach((b, i) => { if (av[i] && av[i] !== b.dataset.score) b.classList.add("flash"); }); }); } }, 45e3);
// Accueil = page d'ouverture
aller(location.hash.slice(1) && $("#vue-" + location.hash.slice(1)) ? location.hash.slice(1) : "accueil");
