"use strict";
// ---------- Prédictions (modèle de Poisson sur les résultats de la saison) et pronostics perso ----------
const PRONOS = lire("tf-pronos", {}); // id match -> [buts dom, buts ext]
let sauverPronos = () => ecrire("tf-pronos", PRONOS);

// Force d'attaque / de défense de chaque équipe, à domicile et à l'extérieur, dans une compétition
const FORCES = {};
function forces(comp) {
  if (FORCES[comp]) return FORCES[comp];
  const ms = MATCHS.filter(m => m[7] === "post" && (estCoupe(comp) ? !estCoupe(m[1]) : m[1] === comp));
  let bd = 0, be = 0; const t = {};
  const T = id => t[id] = t[id] || { md: 0, bpd: 0, bcd: 0, me: 0, bpe: 0, bce: 0 };
  for (const m of ms) {
    const a = +m[5], b = +m[6]; bd += a; be += b;
    const d = T(m[3]), e = T(m[4]); d.md++; d.bpd += a; d.bcd += b; e.me++; e.bpe += b; e.bce += a;
  }
  const n = ms.length || 1, moyD = bd / n || 1.45, moyE = be / n || 1.15, K = 4; // K : lissage vers la moyenne
  const out = { moyD, moyE, t: {} };
  for (const [id, x] of Object.entries(t)) out.t[id] = {
    attD: (x.bpd + K * moyD) / (x.md + K) / moyD, defD: (x.bcd + K * moyE) / (x.md + K) / moyE,
    attE: (x.bpe + K * moyE) / (x.me + K) / moyE, defE: (x.bce + K * moyD) / (x.me + K) / moyD, n: x.md + x.me };
  return FORCES[comp] = out;
}
const poisson = (k, l) => { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; };
function predire(m) {
  if (m[1] === "L3" && !MATCHS.some(x => x[1] === "L3" && x[7] === "post")) return null;
  const F = forces(m[1]), d = F.t[m[3]], e = F.t[m[4]];
  if (!d || !e || d.n < 3 || e.n < 3) return null;
  const lD = F.moyD * d.attD * e.defE, lE = F.moyE * e.attE * d.defD;
  let v = 0, n = 0, p = 0, best = [0, 0, 0];
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const q = poisson(i, lD) * poisson(j, lE);
    if (i > j) v += q; else if (i === j) n += q; else p += q;
    if (q > best[2]) best = [i, j, q];
  }
  const s = v + n + p;
  return { v: v / s, n: n / s, d: p / s, lD, lE, score: best, base: Math.min(d.n, e.n) };
}
const pc = x => Math.round(x * 100) + " %";
function blocPrediction(m) {
  const P = predire(m); if (!P) return "";
  const dom = EQ(m[3]), ext = EQ(m[4]);
  return `<div class="predic">
    <div class="predic-barre"><i style="flex:${P.v}" class="pv" title="${esc(dom.affiche)}">${pc(P.v)}</i><i style="flex:${P.n}" class="pn" title="Nul">${pc(P.n)}</i><i style="flex:${P.d}" class="pd" title="${esc(ext.affiche)}">${pc(P.d)}</i></div>
    <div class="predic-leg"><span>${esc(dom.affiche)}</span><span>Nul</span><span>${esc(ext.affiche)}</span></div>
    <p class="sous">Score le plus probable : <b>${P.score[0]}–${P.score[1]}</b> · buts attendus ${P.lD.toFixed(1)} – ${P.lE.toFixed(1)}. Estimation calculée sur les résultats de la saison (modèle de Poisson), pas une certitude.</p>
  </div>`;
}
function points(m) {
  const p = PRONOS[m[0]]; if (!p || m[7] !== "post") return null;
  const a = +m[5], b = +m[6], sg = x => Math.sign(x);
  return p[0] === a && p[1] === b ? 3 : sg(p[0] - p[1]) === sg(a - b) ? 1 : 0;
}
function bilanPronos() {
  let pts = 0, exacts = 0, bons = 0, joues = 0, attente = 0;
  for (const id of Object.keys(PRONOS)) {
    const m = MATCH_PAR_ID.get(id); if (!m) continue;
    const r = points(m); if (r === null) { attente++; continue; }
    joues++; pts += r; if (r === 3) exacts++; else if (r === 1) bons++;
  }
  return { pts, exacts, bons, joues, attente };
}
function blocProno(m) {
  const p = PRONOS[m[0]], ouvert = m[7] === "pre" && new Date(m[2]) > Date.now();
  const r = points(m);
  if (!ouvert && !p) return "";
  return `<div class="prono" data-prono="${m[0]}">
    <h4>Mon prono</h4>
    ${ouvert ? `<div class="prono-saisie"><input type="number" min="0" max="15" inputmode="numeric" value="${p ? p[0] : ""}" data-p="0" aria-label="Buts ${esc(EQ(m[3]).affiche)}"><span>–</span><input type="number" min="0" max="15" inputmode="numeric" value="${p ? p[1] : ""}" data-p="1" aria-label="Buts ${esc(EQ(m[4]).affiche)}"><button class="principal" data-prono-ok>${p ? "Modifier" : "Valider"}</button>${p ? `<button data-partager-prono="${m[0]}">Partager</button>` : ""}</div>
      <p class="sous">3 points pour le score exact, 1 point pour le bon vainqueur ou le nul. Fermé au coup d'envoi.</p>`
    : `<p>${p[0]}–${p[1]} ${r === null ? `<span class="sous">· en attente du résultat</span>` : `<b class="pts p${r}">${r} pt${r > 1 ? "s" : ""}</b>`}</p>`}
  </div>`;
}

// Ajout dans la fiche de match (avant-match : prédiction + prono)
const chargerMatchBase = chargerMatch;
chargerMatch = async function (m) {
  await chargerMatchBase(m);
  if (matchOuvert !== m[0]) return;
  const corps = $("#fm-corps"); if (corps.querySelector(".bloc-predic")) return;
  const pred = m[7] === "pre" ? blocPrediction(m) : "", pr = blocProno(m);
  if (!pred && !pr) return;
  const s = document.createElement("section"); s.className = "bloc-predic";
  s.innerHTML = `${pred ? `<h3>Prédiction</h3>${pred}` : ""}${pr}`;
  const tete = corps.querySelector(".fm-tete");
  tete ? tete.after(s) : corps.prepend(s);
};
document.addEventListener("click", e => {
  const ok = e.target.closest("[data-prono-ok]");
  if (ok) {
    const z = ok.closest("[data-prono]"), v = [...z.querySelectorAll("input")].map(i => i.value === "" ? NaN : +i.value);
    if (v.some(x => !Number.isInteger(x) || x < 0)) return toast("Prono", "Entre un score pour les deux équipes.");
    const m = MATCH_PAR_ID.get(z.dataset.prono);
    if (!m || new Date(m[2]) <= Date.now()) return toast("Prono", "Le match a commencé, c'est fermé.");
    PRONOS[m[0]] = v; sauverPronos();
    toast("Prono enregistré", `${libMatch(m).replace("–", `${v[0]}–${v[1]}`)}`);
    z.outerHTML = blocProno(m);
    if (typeof rendreAccueil === "function") rendreAccueil();
  }
  const sp = e.target.closest("[data-partager-prono]");
  if (sp) {
    const m = MATCH_PAR_ID.get(sp.dataset.partagerProno), p = PRONOS[m[0]], P = predire(m);
    partagerCarte({ sur: COMPS[m[1]].nom + " · " + dateCourte(jourParis(m[2])), titre: "Mon prono", grand: `${EQ(m[3]).affiche} ${p[0]}–${p[1]} ${EQ(m[4]).affiche}`,
      lignes: P ? [`Le modèle : ${EQ(m[3]).affiche} ${pc(P.v)} · nul ${pc(P.n)} · ${EQ(m[4]).affiche} ${pc(P.d)}`] : [], logos: [EQ(m[3]).logo, EQ(m[4]).logo] });
  }
});
