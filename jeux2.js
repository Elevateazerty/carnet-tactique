"use strict";
// ---------- Nouveaux jeux : la compo mystère, qui a marqué ? ----------
$(".jeux").insertAdjacentHTML("beforeend", `
  <article class="jeu">
    <h3>La compo mystère</h3>
    <p>Un vrai onze de départ de la saison. Retrouve l'équipe. Au niveau difficile, il n'y a plus que les numéros.</p>
    <div class="niveaux" data-jeu2="compo"><button data-niv="1">Facile</button><button data-niv="2">Moyen</button><button data-niv="3">Difficile</button></div>
  </article>
  <article class="jeu">
    <h3>Qui a marqué ?</h3>
    <p>Un vrai but de la saison : le match, la minute. À toi de trouver le buteur parmi quatre joueurs du club.</p>
    <div class="niveaux" data-jeu2="buteur"><button data-niv="1">Facile</button><button data-niv="2">Moyen</button><button data-niv="3">Difficile</button></div>
  </article>`);
$$("[data-jeu2] button").forEach(b => b.onclick = () => {
  const jeu = b.parentElement.dataset.jeu2, n = +b.dataset.niv;
  $("#quiz-menu").hidden = true; const z = $("#quiz-jeu"); z.hidden = false;
  (jeu === "compo" ? jeuCompo : jeuButeur)(z, n);
});
const champsNiv = n => n === 1 ? ["L1", "PL"] : n === 2 ? ["L1", "PL", "LIGA", "SA", "BL"] : ["L1", "PL", "LIGA", "SA", "BL", "L2"];

function xiMystere(eq, n) {
  const d = eq.dernierXI, pts = positions(lignesDe(d.f).join("-"), false), xi = placerXI(d.xi);
  const P = pts.map(p => [20 + (1 - p[1]) * 260, 380 - p[0] * 2.2 * 360]);
  return `<svg class="mini-xi mystere" viewBox="0 0 300 400" aria-label="Onze mystère">
    <rect x="10" y="10" width="280" height="380" rx="6" fill="#2c5a39"/>
    <g fill="none" stroke="rgba(244,241,234,.55)" stroke-width="1.5"><rect x="20" y="20" width="260" height="360"/><line x1="20" y1="200" x2="280" y2="200"/><circle cx="150" cy="200" r="34"/><rect x="85" y="320" width="130" height="60"/><rect x="85" y="20" width="130" height="60"/></g>
    ${P.map((p, i) => { const j = xi[i] || ["", ""]; return `<g transform="translate(${p[0].toFixed(1)},${Math.max(30, p[1]).toFixed(1)})"><circle r="11" fill="${i === 0 ? "#111" : "#555"}" stroke="#f4f1ea" stroke-width="1.5"/><text y="4" text-anchor="middle" fill="#fff" font-size="10" font-weight="700" font-family="Barlow Condensed">${n === 2 ? "" : esc(j[1])}</text>${n === 3 ? "" : `<text y="24" text-anchor="middle" fill="#f4f1ea" font-size="10" font-weight="600" font-family="Barlow" stroke="rgba(0,0,0,.6)" stroke-width="2.5" paint-order="stroke">${esc(nomCourt(j[0]).slice(0, 16))}</text>`}</g>`; }).join("")}
  </svg>`;
}
function partieChoix(z, { titre, n, serie, question, options, bonne, apres, cleRecord, rejouer }) {
  let k = 0, score = 0;
  function tour() {
    if (k >= serie.length) return fin();
    const q = serie[k], opts = options(q), b = bonne(q);
    z.innerHTML = `<div class="partie"><div class="haut"><button id="q-quit">← Jeux</button><span>${titre} · ${k + 1}/${serie.length} · ${NIV[n]}</span><span class="grand">${score}</span></div>
      ${question(q)}
      <div class="choix">${opts.map(o => `<button data-v="${esc(o.v)}">${o.html}</button>`).join("")}</div>
      <div class="retour" id="q-ret"></div></div>`;
    $("#q-quit").onclick = retourMenu;
    $(".choix").onclick = e => {
      const bt = e.target.closest("button"); if (!bt || $(".choix").dataset.fait) return; $(".choix").dataset.fait = 1;
      const ok = bt.dataset.v === b; if (ok) score++;
      bt.classList.add(ok ? "bon" : "faux"); $$(".choix button").forEach(x => { if (x.dataset.v === b) x.classList.add("bon"); });
      const r = $("#q-ret"); r.className = "retour " + (ok ? "ok" : "ko"); r.innerHTML = apres(q);
      setTimeout(() => { k++; tour(); }, 1900);
    };
  }
  function fin() {
    const neuf = record(cleRecord, score);
    z.innerHTML = `<div class="partie"><p class="question">Score : <b>${score}</b> / ${serie.length} ${neuf ? "· nouveau record" : ""}</p><div class="ligne"><button class="principal" id="q-rej">Rejouer</button><button id="q-part">Partager</button><button id="q-quit">← Jeux</button></div></div>`;
    $("#q-rej").onclick = rejouer; $("#q-quit").onclick = retourMenu;
    $("#q-part").onclick = () => partagerCarte({ sur: "Carnet tactique · jeux", titre, grand: `${score} / ${serie.length}`, lignes: [`Niveau ${NIV[n].toLowerCase()}. Tu fais mieux ?`] });
  }
  tour();
}

function jeuCompo(z, n) {
  const pool = LISTE_EQ.filter(e => champsNiv(n).includes(e.champ) && e.dernierXI && e.dernierXI.xi.length === 11);
  if (pool.length < 4) { z.innerHTML = `<p class="sous">Pas assez de compos.</p>`; return; }
  partieChoix(z, { titre: "La compo mystère", n, serie: melanger(pool).slice(0, 8), cleRecord: `Compo mystère ${NIV[n]}`, rejouer: () => jeuCompo(z, n),
    question: eq => `<p class="question">À quelle équipe appartient ce onze ?<br><span class="ligue-tag">${COMPS[eq.champ].nom} · ${eq.dernierXI.f}</span></p>${xiMystere(eq, n)}`,
    options: eq => melanger([eq, ...melanger(pool.filter(e => e !== eq && e.champ === eq.champ)).slice(0, 3)]).map(e => ({ v: e.id, html: `${e.logo ? `<img src="${e.logo}" alt="" width="22" height="22">` : ""} ${esc(e.affiche)}` })),
    bonne: eq => eq.id,
    apres: eq => `${esc(eq.affiche)}, le ${dateCourte(eq.dernierXI.date)} contre ${esc((EQ(eq.dernierXI.adv) || {}).affiche || "?")}.` });
}

function jeuButeur(z, n) {
  const qs = [];
  for (const m of MATCHS) {
    if (m[7] !== "post" || !champsNiv(n).includes(m[1]) && !(n === 3 && estCoupe(m[1]))) continue;
    for (const b of BUTS[m[0]] || []) {
      if (b[3] === "csc" || !b[1] || !STATS_J[b[2]]) continue;
      const st = STATS_J[b[2]][b[1]];
      if (n === 1 && (!st || st[4] < 5)) continue;
      const autres = Object.entries(STATS_J[b[2]]).filter(([nom, s]) => nom !== b[1] && s[0] !== "G" && s[1] >= 3);
      if (autres.length >= 3) qs.push({ m, b, autres });
    }
  }
  if (qs.length < 5) { z.innerHTML = `<p class="sous">Pas assez de buts.</p>`; return; }
  partieChoix(z, { titre: "Qui a marqué ?", n, serie: melanger(qs).slice(0, 10), cleRecord: `Qui a marqué ${NIV[n]}`, rejouer: () => jeuButeur(z, n),
    question: ({ m, b }) => { const eq = EQ(b[2]);
      return `<p class="question">${esc(libMatch(m))}<br><span class="ligue-tag">${COMPS[m[1]].nom} · ${dateCourte(jourParis(m[2]))}</span><br>Qui a marqué à la <b>minute ${b[0]}</b> pour ${esc(eq ? eq.affiche : "")}${b[3] === "p" ? " (sur penalty)" : ""} ?</p>`; },
    options: ({ b, autres }) => {
      // Au niveau difficile, des joueurs du même poste
      const p = STATS_J[b[2]][b[1]] ? posteDe(STATS_J[b[2]][b[1]][0]) : null;
      let l = n === 3 && p ? autres.filter(([, s]) => posteDe(s[0]) === p) : autres;
      if (l.length < 3) l = autres;
      return melanger([b[1], ...melanger(l).slice(0, 3).map(x => x[0])]).map(v => ({ v, html: esc(v) }));
    },
    bonne: ({ b }) => b[1],
    apres: ({ b }) => { const s = STATS_J[b[2]][b[1]]; return `${esc(b[1])}${s ? ` · ${s[4]} but${s[4] > 1 ? "s" : ""} cette saison` : ""}. <a href="#" data-joueur-q="${esc(b[2] + "|" + b[1])}">Voir sa fiche</a>`; } });
}
$("#quiz-jeu").addEventListener("click", e => { const j = e.target.closest("[data-joueur-q]"); if (j) { e.preventDefault(); ouvrirJoueur(j.dataset.joueurQ); } });
