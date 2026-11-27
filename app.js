"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
const lire = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const norm = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const melanger = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const HOOKS_VUE = {};
const FAV = new Set(lire("tf-favoris", []));
const estFav = id => FAV.has(id);
function basculerFav(id) { FAV.has(id) ? FAV.delete(id) : FAV.add(id); ecrire("tf-favoris", [...FAV]); if (typeof majBandeau === "function") majBandeau(); } // vue -> fonction appelée à l'ouverture
$$(".maj").forEach(e => e.textContent = MAJ_COACHS);
$$(".maj-saison").forEach(e => e.textContent = MAJ_SAISON);

// ---------- Compétitions et équipes ----------
const COMPS = {
  L1: { nom: "Ligue 1", slug: "fra.1", coul: "#2448b8", ligue: 4334 },
  PL: { nom: "Premier League", slug: "eng.1", coul: "#6b2a7a", ligue: 4328 },
  LIGA: { nom: "Liga", slug: "esp.1", coul: "#c2410c", ligue: 4335 },
  SA: { nom: "Serie A", slug: "ita.1", coul: "#1f7a5a", ligue: 4332 },
  L2: { nom: "Ligue 2", slug: "fra.2", coul: "#4b6f9e", ligue: 4401 },
  L3: { nom: "Ligue 3 Betclic", slug: "tsdb", coul: "#8a6a12", ligue: 4637 },
  BL: { nom: "Bundesliga", slug: "ger.1", coul: "#b0161e", ligue: 4331 },
  LDC: { nom: "Ligue des champions", slug: "uefa.champions", coul: "#16181a" },
  LE: { nom: "Ligue Europa", slug: "uefa.europa", coul: "#d9660b" },
  LEC: { nom: "Conférence", slug: "uefa.europa.conf", coul: "#1b8f52" },
};
const COUPES = ["LDC", "LE", "LEC"], estCoupe = c => COUPES.includes(c);
const COMP_DE_LIGUE = Object.fromEntries(Object.entries(COMPS).map(([k, c]) => [c.ligue, k]));
const IDX_CLUB = new Map();
CLUBS.forEach(c => [c.nom, ...c.alias].forEach(n => IDX_CLUB.set(norm(n), c)));
for (const [id, eq] of Object.entries(EQUIPES)) {
  eq.id = id;
  const c = IDX_CLUB.get(norm(eq.nom));
  if (c) { eq.club = c; c.eq = id; eq.affiche = c.nom; } else eq.affiche = eq.nom;
  eq.champ = eq.ligues.find(l => !estCoupe(l)) || eq.ligues[0];
}
const EQ = id => EQUIPES[id];
const LISTE_EQ = Object.values(EQUIPES).sort((a, b) => a.affiche.localeCompare(b.affiche, "fr"));
const MATCH_PAR_ID = new Map(MATCHS.map(m => [m[0], m]));

// ---------- Systèmes ----------
const SYS_BASE = ["4-3-3", "4-2-3-1", "4-4-2", "4-1-4-1", "4-4-1-1", "4-2-2-2", "4-3-1-2", "4-1-2-1-2", "4-3-2-1", "4-5-1",
  "3-5-2", "3-4-3", "3-4-2-1", "3-4-1-2", "3-1-4-2", "5-3-2", "5-4-1"];
const lignesDe = s => { const r = String(s).split("-").map(Number); return r.length >= 2 && r.every(n => n > 0) && r.reduce((a, b) => a + b, 0) === 10 ? r : [4, 3, 3]; };
const tousSys = () => [...new Set([...SYS_BASE, ...Object.values(EQUIPES).flatMap(e => Object.keys(e.formations || {}))])].filter(s => lignesDe(s).join("-") === s);
const surcharges = lire("tf-sys2", {});
function sysReel(eq) {
  const r = (eq && eq.recentes) || []; if (!r.length) return null;
  const cpt = {}; r.forEach(f => cpt[f] = (cpt[f] || 0) + 1);
  return Object.entries(cpt).sort((a, b) => b[1] - a[1] || r.lastIndexOf(b[0]) - r.lastIndexOf(a[0]))[0][0];
}
const sysEq = eq => surcharges[eq.id] || sysReel(eq) || (eq.club && eq.club.systeme) || "—";
function sysInfo(eq) {
  if (surcharges[eq.id]) return `<span class="badge f1">corrigé par toi</span>`;
  const r = eq.recentes || [], s = sysReel(eq);
  if (!s) return `<span class="badge f0">${eq.champ === "L3" ? "compos non publiées" : "pas encore de match"}</span>`;
  return `<span class="badge f2">${r.filter(f => f === s).length} des ${r.length} derniers matchs</span>`;
}

function roles(L) {
  const out = ["G"], n = L.length;
  L.forEach((k, i) => {
    let r;
    if (i === 0) r = { 3: ["DC", "DC", "DC"], 4: ["DG", "DC", "DC", "DD"], 5: ["PG", "DC", "DC", "DC", "PD"] }[k];
    else if (i === n - 1) r = { 1: ["BU"], 2: ["BU", "BU"], 3: ["AG", "BU", "AD"] }[k];
    else if (i === 1) r = { 1: ["MDC"], 2: ["MDC", "MDC"], 3: ["MC", "MDC", "MC"], 4: L[0] === 3 ? ["PG", "MC", "MC", "PD"] : ["MG", "MC", "MC", "MD"], 5: ["PG", "MC", "MC", "MC", "PD"] }[k];
    else r = { 1: ["MOC"], 2: ["MO", "MO"], 3: ["AG", "MOC", "AD"], 4: ["MG", "MC", "MC", "MD"] }[k];
    out.push(...(r || Array(k).fill(i === 0 ? "D" : i === n - 1 ? "A" : "M")));
  });
  return out;
}
// Repère de l'équipe : x de 0 (son but) à 1, y de 0 (sa gauche) à 1.
function positions(sys, avecBallon) {
  const L = lignesDe(sys), n = L.length, pts = [[0.045, 0.5]];
  const x0 = avecBallon ? 0.26 : 0.12, x1 = avecBallon ? 0.76 : 0.40;
  L.forEach((k, i) => {
    const x = x0 + i * (x1 - x0) / (n - 1);
    const ecart = k >= 5 ? 0.2 : k === 4 ? 0.245 : k === 3 ? (i === n - 1 || i === 0 ? 0.28 : 0.25) : k === 2 ? (i === n - 1 ? 0.2 : 0.26) : 0;
    for (let j = 0; j < k; j++) {
      const y = 0.5 + (j - (k - 1) / 2) * ecart;
      const dx = avecBallon && i === 0 && k >= 4 && (j === 0 || j === k - 1) ? 0.14 : 0;
      pts.push([x + dx, Math.min(0.94, Math.max(0.06, y))]);
    }
  });
  return pts;
}
const versEcran = (p, adv) => adv ? [1 - p[0], 1 - p[1]] : [p[0], p[1]];

// Placer un onze réel (postes ESPN) dans les cases du système.
const LIGNE = a => a === "G" ? 0 : /^(CD|CB|LB|RB|SW|LWB|RWB|D)/.test(a) ? 1 : /^(DM|CM|LM|RM|M$)/.test(a) ? 2 : /^AM/.test(a) ? 3 : 4;
const LAT = a => /^L/.test(a) ? 0 : /-L$/.test(a) ? 0.3 : /^R/.test(a) ? 1 : /-R$/.test(a) ? 0.7 : 0.5;
function placerXI(xi) {
  const g = xi.find(p => p[2] === "G") || xi[0];
  const reste = xi.filter(p => p !== g).sort((a, b) => LIGNE(a[2]) - LIGNE(b[2]) || LAT(a[2]) - LAT(b[2]));
  return [g, ...reste];
}
const nomCourt = n => { const t = String(n).split(" "); return n.length > 13 && t.length > 1 ? t.slice(1).join(" ") : n; };

// ---------- État du tableau ----------
const W = 1050, H = 680;
function equipeNeuve(sys, nom, adv) {
  const r = roles(lignesDe(sys));
  return { sys, nom, joueurs: r.map((role, i) => ({ num: i + 1, nom: "", role })),
    pos: { def: positions(sys, adv).map(p => versEcran(p, adv)), off: positions(sys, !adv).map(p => versEcran(p, adv)) } };
}
let E = lire("tf-etat2", null);
if (!E || !E.moi) E = { moi: equipeNeuve("4-3-3", "Mon équipe", false), adv: null, monEq: "", advEq: "", phase: "def", ballon: { def: [0.5, 0.5], off: [0.5, 0.5] }, traces: { def: [], off: [] }, notes: "" };
let outil = "deplacer", couleur = "#f4f1ea", sel = null;
const sauver = () => ecrire("tf-etat2", E);

function remplirXI(cle, eq) {
  const t = E[cle]; if (!t || !eq || !eq.dernierXI) return false;
  const xi = placerXI(eq.dernierXI.xi);
  t.joueurs.forEach((j, i) => { if (xi[i]) { j.nom = xi[i][0]; j.num = xi[i][1] || j.num; } });
  return true;
}
function choisirEquipe(cle, id, avecXI = true) {
  const eq = EQ(id);
  E[cle === "moi" ? "monEq" : "advEq"] = id || "";
  if (!eq) { if (cle === "adv") E.adv = null; return; }
  const sys = avecXI && eq.dernierXI && eq.dernierXI.f && !surcharges[eq.id] ? eq.dernierXI.f : sysEq(eq);
  E[cle] = equipeNeuve(lignesDe(sys).join("-"), eq.affiche, cle === "adv");
  if (avecXI) remplirXI(cle, eq);
}

// ---------- Rendu terrain ----------
const svg = $("#terrain");
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function dessinerPelouse(g) {
  for (let i = 0; i < 10; i++) el("rect", { x: i * 105, y: 0, width: 105, height: H, fill: i % 2 ? "#2c5a39" : "#2f603d" }, g);
  const t = { fill: "none", stroke: "rgba(244,241,234,.85)", "stroke-width": 2.5 };
  el("rect", { x: 0, y: 0, width: W, height: H, ...t }, g);
  el("line", { x1: W / 2, y1: 0, x2: W / 2, y2: H, ...t }, g);
  el("circle", { cx: W / 2, cy: H / 2, r: 91.5, ...t }, g);
  el("circle", { cx: W / 2, cy: H / 2, r: 4, fill: t.stroke }, g);
  for (const s of [0, 1]) {
    const x = s ? W : 0, d = s ? -1 : 1;
    el("rect", { x: s ? W - 165 : 0, y: H / 2 - 201.5, width: 165, height: 403, ...t }, g);
    el("rect", { x: s ? W - 55 : 0, y: H / 2 - 91.5, width: 55, height: 183, ...t }, g);
    el("circle", { cx: x + d * 110, cy: H / 2, r: 4, fill: t.stroke }, g);
    el("path", { d: `M ${x + d * 165} ${H / 2 - 73} A 91.5 91.5 0 0 ${s ? 0 : 1} ${x + d * 165} ${H / 2 + 73}`, ...t }, g);
    el("rect", { x: s ? W : -16, y: H / 2 - 36.6, width: 16, height: 73.2, ...t }, g);
  }
}
function fleche(id, c) {
  const m = el("marker", { id, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: "auto-start-reverse" });
  el("path", { d: "M0,0 L10,5 L0,10 z", fill: c }, m);
  return m;
}
let vueAnim = null; // positions interpolées pendant la lecture d'une séquence
function rendre() {
  svg.innerHTML = "";
  const defs = el("defs", {}, svg);
  ["#f4f1ea", "#7fb2ff", "#ff8a5c", "#ffd84d"].forEach(c => defs.appendChild(fleche("f" + c.slice(1), c)));
  dessinerPelouse(el("g", {}, svg));
  const gT = el("g", {}, svg);
  (vueAnim ? vueAnim.traces : E.traces[E.phase]).forEach((t, i) => {
    let s;
    if (t.t === "zone") s = el("rect", { x: Math.min(t.x1, t.x2) * W, y: Math.min(t.y1, t.y2) * H, width: Math.abs(t.x2 - t.x1) * W, height: Math.abs(t.y2 - t.y1) * H, fill: t.c, "fill-opacity": .18, stroke: t.c, "stroke-width": 2, "stroke-dasharray": "6 5", rx: 8 }, gT);
    else s = el("line", { x1: t.x1 * W, y1: t.y1 * H, x2: t.x2 * W, y2: t.y2 * H, stroke: t.c, "stroke-width": 3.5, "stroke-linecap": "round", "stroke-dasharray": t.t === "passe" ? "9 8" : "", "marker-end": `url(#f${t.c.slice(1)})` }, gT);
    s.classList.add("trace"); s.dataset.i = i;
  });
  svg.classList.toggle("mode-gomme", outil === "gomme");
  for (const [cle, coul] of [["moi", "#2448b8"], ["adv", "#d9541e"]]) {
    const eq = E[cle]; if (!eq) continue;
    (vueAnim ? vueAnim[cle] : eq.pos[E.phase]).forEach((p, i) => {
      const j = eq.joueurs[i];
      const g = el("g", { class: "joueur" + (sel && sel.eq === cle && sel.i === i ? " sel" : ""), transform: `translate(${p[0] * W},${p[1] * H})` }, svg);
      g.dataset.eq = cle; g.dataset.i = i;
      el("circle", { r: 21, fill: i === 0 ? (cle === "moi" ? "#111" : "#6b2a10") : coul, stroke: "#f4f1ea", "stroke-width": 2.5 }, g);
      const tn = el("text", { y: 7, "text-anchor": "middle", fill: "#fff", "font-family": "Barlow Condensed, Arial Narrow, Helvetica Neue, Arial, sans-serif", "font-weight": 700, "font-size": 21 }, g); tn.textContent = j.num;
      const tl = el("text", { y: 40, "text-anchor": "middle", fill: "#f4f1ea", "font-family": "Barlow, Helvetica Neue, Arial, sans-serif", "font-weight": 600, "font-size": 15, stroke: "rgba(0,0,0,.6)", "stroke-width": 3, "paint-order": "stroke" }, g);
      tl.textContent = j.nom ? nomCourt(j.nom) : j.role;
    });
  }
  const b = vueAnim ? vueAnim.ballon : E.ballon[E.phase];
  const gb = el("g", { class: "joueur", transform: `translate(${b[0] * W},${b[1] * H})` }, svg); gb.dataset.eq = "ballon";
  el("circle", { r: 9, fill: "#fff", stroke: "#111", "stroke-width": 2 }, gb);
  el("path", { d: "M-3,-3 L3,-3 L4,2 L0,5 L-4,2 z", fill: "#111" }, gb);
}

// ---------- Interactions terrain ----------
function pt(ev) { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x / W, q.y / H]; }
let glisse = null, enTrace = null;
svg.addEventListener("pointerdown", ev => {
  const [x, y] = pt(ev);
  const cible = ev.target.closest(".joueur"), trace = ev.target.closest(".trace");
  if (outil === "gomme") { if (trace) { E.traces[E.phase].splice(+trace.dataset.i, 1); sauver(); rendre(); } return; }
  if (outil === "deplacer" && cible) { glisse = { eq: cible.dataset.eq, i: +cible.dataset.i, bouge: false, x0: x, y0: y }; svg.setPointerCapture(ev.pointerId); return; }
  if (outil !== "deplacer") { enTrace = { t: outil, x1: x, y1: y, x2: x, y2: y, c: couleur }; E.traces[E.phase].push(enTrace); svg.setPointerCapture(ev.pointerId); }
  else { sel = null; majJoueur(); rendre(); }
});
svg.addEventListener("pointermove", ev => {
  const [x, y] = pt(ev);
  const cx = Math.min(1.02, Math.max(-0.02, x)), cy = Math.min(1.03, Math.max(-0.03, y));
  if (glisse) {
    if (Math.hypot(x - glisse.x0, y - glisse.y0) > 0.006) glisse.bouge = true;
    if (!glisse.bouge) return;
    if (glisse.eq === "ballon") E.ballon[E.phase] = [cx, cy]; else E[glisse.eq].pos[E.phase][glisse.i] = [cx, cy];
    rendre();
  } else if (enTrace) { enTrace.x2 = cx; enTrace.y2 = cy; rendre(); }
});
svg.addEventListener("pointerup", () => {
  if (glisse) {
    if (!glisse.bouge && glisse.eq !== "ballon") { sel = { eq: glisse.eq, i: glisse.i }; majJoueur(); rendre(); $("#j-nom").focus(); }
    glisse = null; sauver();
  }
  if (enTrace) { if (Math.hypot(enTrace.x2 - enTrace.x1, enTrace.y2 - enTrace.y1) < 0.02) E.traces[E.phase].pop(); enTrace = null; sauver(); rendre(); }
});
function majJoueur() {
  const b = $("#bloc-joueur");
  if (!sel || !E[sel.eq]) { b.hidden = true; return; }
  b.hidden = false; const j = E[sel.eq].joueurs[sel.i];
  $("#j-num").value = j.num; $("#j-nom").value = j.nom;
  b.querySelector("h3").textContent = `${sel.eq === "moi" ? "Mon joueur" : "Adversaire"} · ${j.role}`;
  const eq = EQ(sel.eq === "moi" ? E.monEq : E.advEq);
  $("#liste-joueurs").innerHTML = eq && eq.effectif ? eq.effectif.map(p => `<option value="${esc(p[1])}">${esc(p[0] ? "n°" + p[0] + " · " : "")}${esc(p[2])}</option>`).join("") : "";
}
$("#j-num").addEventListener("input", e => { if (!sel) return; E[sel.eq].joueurs[sel.i].num = e.target.value; sauver(); rendre(); });
$("#j-nom").addEventListener("input", e => {
  if (!sel) return; const j = E[sel.eq].joueurs[sel.i]; j.nom = e.target.value;
  const eq = EQ(sel.eq === "moi" ? E.monEq : E.advEq), p = eq && eq.effectif && eq.effectif.find(x => x[1] === j.nom);
  if (p && p[0]) { j.num = p[0]; $("#j-num").value = p[0]; }
  sauver(); rendre();
});
$$("#outils button").forEach(b => b.onclick = () => { outil = b.dataset.outil; $$("#outils button").forEach(x => x.classList.toggle("actif", x === b)); rendre(); });
$$("#couleurs button").forEach(b => b.onclick = () => { couleur = b.dataset.couleur; $$("#couleurs button").forEach(x => x.classList.toggle("actif", x === b)); });
$$("#phases button").forEach(b => b.onclick = () => { E.phase = b.dataset.phase; sauver(); majPhases(); rendre(); });
const majPhases = () => $$("#phases button").forEach(x => x.classList.toggle("actif", x.dataset.phase === E.phase));

// ---------- Panneau ----------
const optsSys = s => { const l = tousSys(); if (s && !l.includes(s)) l.push(s); return l.map(k => `<option ${k === s ? "selected" : ""}>${k}</option>`).join(""); };
function optsEquipes(selId, vide) {
  return `<option value="">${vide}</option>` + Object.entries(COMPS).map(([k, c]) => {
    const l = LISTE_EQ.filter(e => e.champ === k);
    return l.length ? `<optgroup label="${estCoupe(k) ? c.nom + " (autres clubs)" : c.nom}">${l.map(e => `<option value="${e.id}" ${e.id === selId ? "selected" : ""}>${esc(e.affiche)}</option>`).join("")}</optgroup>` : "";
  }).join("");
}
function ficheCourte(eq) {
  if (!eq) return "Choisis une équipe pour charger son système et son dernier onze.";
  const c = eq.club, d = eq.dernierXI;
  return `${c ? `<b>${esc(c.coach)}</b> · ` : ""}${COMPS[eq.champ].nom}<br>Système : <b>${sysEq(eq)}</b> ${sysInfo(eq)}${d ? `<br>Onze chargé : celui du ${dateCourte(d.date)} contre ${esc(EQ(d.adv) ? EQ(d.adv).affiche : "?")} (${d.f})` : ""}<br><a href="#" data-fiche="${eq.id}">Voir la fiche de l'équipe →</a>`;
}
function panneau() {
  $("#mon-eq").innerHTML = optsEquipes(E.monEq, "— Équipe libre —");
  $("#mon-nom").value = E.moi.nom;
  $("#mon-systeme").innerHTML = optsSys(E.moi.sys);
  $("#mon-xi").hidden = !(EQ(E.monEq) && EQ(E.monEq).dernierXI);
  $("#adv-eq").innerHTML = optsEquipes(E.advEq, "— Aucun adversaire —");
  $("#adv-systeme").innerHTML = optsSys(E.adv ? E.adv.sys : "4-3-3");
  $("#adv-systeme").disabled = !E.adv;
  $("#adv-fiche").innerHTML = E.adv ? ficheCourte(EQ(E.advEq)) : "Choisis une équipe pour charger son système et son dernier onze.";
  $("#notes").value = E.notes || "";
  majPhases(); majJoueur(); listePlans();
  if (typeof rendreEtapes === "function") rendreEtapes();
}
function changerSysteme(cle, sys) {
  const anc = E[cle], neuf = equipeNeuve(sys, anc ? anc.nom : "", cle === "adv");
  if (anc) neuf.joueurs.forEach((j, i) => { if (anc.joueurs[i]) { j.nom = anc.joueurs[i].nom; j.num = anc.joueurs[i].num; } });
  E[cle] = neuf; sel = null;
}
$("#mon-eq").onchange = e => { const id = e.target.value; if (id) choisirEquipe("moi", id); else { E.monEq = ""; } sel = null; sauver(); panneau(); rendre(); };
$("#mon-nom").oninput = e => { E.moi.nom = e.target.value; sauver(); };
$("#mon-systeme").onchange = e => { changerSysteme("moi", e.target.value); sauver(); rendre(); majJoueur(); };
$("#mon-xi").onclick = () => { choisirEquipe("moi", E.monEq); sauver(); panneau(); rendre(); };
$("#adv-eq").onchange = e => { choisirEquipe("adv", e.target.value); sel = null; sauver(); panneau(); rendre(); };
$("#adv-systeme").onchange = e => { changerSysteme("adv", e.target.value); sauver(); rendre(); };
$("#adv-fiche").onclick = e => { const a = e.target.closest("[data-fiche]"); if (a) { e.preventDefault(); ouvrirEquipe(a.dataset.fiche); } };
$("#notes").oninput = e => { E.notes = e.target.value; sauver(); };
$("#effacer-traces").onclick = () => { E.traces[E.phase] = []; sauver(); rendre(); };
$("#replacer").onclick = () => {
  for (const cle of ["moi", "adv"]) if (E[cle]) E[cle].pos[E.phase] = positions(E[cle].sys, (cle === "moi") === (E.phase === "off")).map(p => versEcran(p, cle === "adv"));
  E.ballon[E.phase] = [0.5, 0.5]; sauver(); rendre();
};
function listePlans() {
  const plans = lire("tf-plans2", []);
  $("#plans").innerHTML = plans.length ? plans.map((p, i) => `<li><span data-i="${i}" title="Charger">${esc(p.nom)}</span><button data-sup="${i}" aria-label="Supprimer">×</button></li>`).join("") : `<li class="vide">Aucun plan pour l'instant.</li>`;
}
$("#plan-sauver").onclick = () => {
  const nom = $("#plan-nom").value.trim() || `${E.moi.nom || "Moi"} – ${E.adv ? E.adv.nom : "libre"}`;
  const plans = lire("tf-plans2", []); plans.unshift({ nom, etat: JSON.parse(JSON.stringify(E)) });
  ecrire("tf-plans2", plans.slice(0, 40)); $("#plan-nom").value = ""; listePlans();
};
$("#plans").onclick = e => {
  const plans = lire("tf-plans2", []);
  if (e.target.dataset.sup !== undefined) { plans.splice(+e.target.dataset.sup, 1); ecrire("tf-plans2", plans); listePlans(); }
  else if (e.target.dataset.i !== undefined) { E = JSON.parse(JSON.stringify(plans[+e.target.dataset.i].etat)); sel = null; sauver(); panneau(); rendre(); }
};
$("#export").onclick = () => {
  const clone = svg.cloneNode(true); clone.setAttribute("width", 2220); clone.setAttribute("height", 1480);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = 2220; c.height = 1480;
    const x = c.getContext("2d"); x.fillStyle = "#1f3f28"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    const a = document.createElement("a"); a.download = `tactique-${(E.moi.nom || "plan").replace(/\W+/g, "-")}.png`; a.href = c.toDataURL("image/png"); a.click();
    URL.revokeObjectURL(url);
  };
  img.src = url;
};

// ---------- Navigation ----------
function aller(vue) {
  $$(".onglets button").forEach(b => b.classList.toggle("actif", b.dataset.vue === vue));
  $$(".vue").forEach(v => v.classList.toggle("actif", v.id === "vue-" + vue));
  if (vue === "calendrier") afficherJour();
  if (HOOKS_VUE[vue]) HOOKS_VUE[vue]();
  window.scrollTo(0, 0);
}
$$(".onglets button").forEach(b => b.onclick = () => { if (b.dataset.vue === "equipes") fermerEquipe(); aller(b.dataset.vue); });
function preparer(idMoi, idAdv) {
  choisirEquipe("moi", idMoi); choisirEquipe("adv", idAdv);
  E.traces = { def: [], off: [] }; E.ballon = { def: [0.5, 0.5], off: [0.5, 0.5] }; E.notes = ""; E.phase = "def"; sel = null; E.sequence = [];
  sauver(); panneau(); rendre(); aller("tableau");
}

// ---------- Dates ----------
const TZ = "Europe/Paris";
const jourParis = iso => new Date(iso).toLocaleDateString("sv-SE", { timeZone: TZ });
const heure = iso => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dateCourte = j => new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const dateLongue = j => new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const AUJ = jourParis(new Date().toISOString());
const PAR_JOUR = new Map();
MATCHS.forEach(m => { const j = jourParis(m[2]); if (!PAR_JOUR.has(j)) PAR_JOUR.set(j, []); PAR_JOUR.get(j).push(m); });

// ---------- Calendrier ----------
const compsActives = new Set(lire("tf-comps", Object.keys(COMPS)));
let equipeCal = "", jourSel = PAR_JOUR.has(AUJ) ? AUJ : [...PAR_JOUR.keys()].sort().find(j => j >= AUJ) || AUJ;
let moisSel = jourSel.slice(0, 7);
const MOIS_MIN = MATCHS[0][2].slice(0, 7), MOIS_MAX = MATCHS[MATCHS.length - 1][2].slice(0, 7);
const filtreMatch = m => compsActives.has(m[1]) && (!equipeCal || (equipeCal === "fav" ? FAV.has(m[3]) || FAV.has(m[4]) : m[3] === equipeCal || m[4] === equipeCal));
function rendreFiltresCal() {
  $("#cal-comps").innerHTML = Object.entries(COMPS).map(([k, c]) => `<button data-c="${k}" class="comp ${compsActives.has(k) ? "actif" : ""}" style="--cc:${c.coul}">${c.nom}</button>`).join("");
  $("#cal-equipe").innerHTML = optsEquipes(equipeCal, "Toutes les équipes").replace("</option>", `</option><option value="fav" ${equipeCal === "fav" ? "selected" : ""} ${FAV.size ? "" : "disabled"}>★ Mes clubs de cœur</option>`);
}
$("#cal-comps").onclick = e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.c; compsActives.has(k) ? compsActives.delete(k) : compsActives.add(k); if (!compsActives.size) compsActives.add(k); ecrire("tf-comps", [...compsActives]); rendreFiltresCal(); rendreMois(); afficherJour(); };
$("#cal-equipe").onchange = e => { equipeCal = e.target.value; rendreMois(); afficherJour(); };
function decalerMois(m, d) { const [a, mm] = m.split("-").map(Number); const t = new Date(Date.UTC(a, mm - 1 + d, 1)); return t.toISOString().slice(0, 7); }
$("#cal-prec").onclick = () => { if (moisSel > MOIS_MIN) { moisSel = decalerMois(moisSel, -1); rendreMois(); } };
$("#cal-suiv").onclick = () => { if (moisSel < MOIS_MAX) { moisSel = decalerMois(moisSel, 1); rendreMois(); } };
$("#cal-auj").onclick = () => { jourSel = AUJ; moisSel = AUJ.slice(0, 7); rendreMois(); afficherJour(); };
function rendreMois() {
  const [a, mm] = moisSel.split("-").map(Number);
  $("#cal-titre").textContent = new Date(Date.UTC(a, mm - 1, 15)).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const premier = new Date(Date.UTC(a, mm - 1, 1)), nb = new Date(Date.UTC(a, mm, 0)).getUTCDate();
  const decal = (premier.getUTCDay() + 6) % 7;
  let h = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map(d => `<div class="cal-tete">${d}</div>`).join("");
  for (let i = 0; i < decal; i++) h += `<div class="cal-case vide"></div>`;
  for (let d = 1; d <= nb; d++) {
    const j = `${moisSel}-${String(d).padStart(2, "0")}`;
    const ms = (PAR_JOUR.get(j) || []).filter(filtreMatch);
    const parComp = {}; ms.forEach(m => parComp[m[1]] = (parComp[m[1]] || 0) + 1);
    let info = "";
    if (equipeCal && equipeCal !== "fav" && ms.length) { const m = ms[0], dom = m[3] === equipeCal, adv = EQ(dom ? m[4] : m[3]); info = `<span class="cal-adv" style="--cc:${COMPS[m[1]].coul}">${dom ? "" : "@ "}${esc(adv ? adv.court || adv.affiche : "")}</span>`; }
    else info = Object.entries(parComp).map(([k, n]) => `<span class="cal-pastille" style="--cc:${COMPS[k].coul}" title="${COMPS[k].nom}">${n}</span>`).join("");
    h += `<button class="cal-case ${ms.length ? "a-matchs" : ""} ${j === jourSel ? "sel" : ""} ${j === AUJ ? "auj" : ""}" data-j="${j}"><span class="num">${d}</span><span class="pastilles">${info}</span></button>`;
  }
  $("#cal-grille").innerHTML = h;
  $("#cal-legende").innerHTML = Object.entries(COMPS).map(([k, c]) => `<span><i style="background:${c.coul}"></i>${c.nom}</span>`).join("");
}
$("#cal-grille").onclick = e => { const b = e.target.closest("[data-j]"); if (!b) return; jourSel = b.dataset.j; rendreMois(); afficherJour(); if (innerWidth < 980) $("#jour-titre").scrollIntoView({ behavior: "smooth" }); };

function blocMatch(m, opts = {}) {
  const d = EQ(m[3]), x = EQ(m[4]);
  const score = m[7] === "pre" ? `<span class="vs">${heure(m[2])}</span>` : `<span>${m[5] ?? "-"} – ${m[6] ?? "-"}</span>${m[7] === "in" ? `<em class="live">${esc(m.direct || "en cours")}</em>` : ""}`;
  const cote = (eq, ext) => `<button class="equipe ${ext ? "ext" : ""}" data-fiche="${eq ? eq.id : ""}">
      ${eq && eq.logo ? `<img src="${eq.logo}" alt="" loading="lazy" width="28" height="28">` : ""}
      <span><span class="nom">${esc(eq ? eq.affiche : "?")}</span><span class="coach">${eq && eq.club ? esc(eq.club.coach) + " · " : ""}<b>${eq ? sysEq(eq) : ""}</b></span></span></button>`;
  return `<div class="match${FAV.has(m[3]) || FAV.has(m[4]) ? " fav" : ""}">
    <div class="m-comp" style="--cc:${COMPS[m[1]].coul}">${COMPS[m[1]].nom}${opts.date ? ` · ${dateCourte(jourParis(m[2]))}` : ""}</div>
    <div class="m-corps">${cote(d)}<div class="score">${score}</div>${cote(x, true)}</div>
    <div class="m-bas"><span class="stade">${esc(m[8])}</span><span class="btns"><button class="principal" data-match="${m[0]}">${m[7] === "pre" ? "Avant-match" : m[7] === "in" ? "Suivre en direct" : "Fiche du match"}</button><button data-moi="${m[3]}" data-adv="${m[4]}">Préparer pour ${esc(d ? d.affiche : "")}</button><button data-moi="${m[4]}" data-adv="${m[3]}">Préparer pour ${esc(x ? x.affiche : "")}</button></span></div>
  </div>`;
}
function clicMatchs(e) {
  const fm = e.target.closest("[data-match]"); if (fm) return ouvrirMatch(fm.dataset.match);
  const p = e.target.closest("button[data-moi]"); if (p) return preparer(p.dataset.moi, p.dataset.adv);
  const f = e.target.closest("[data-fiche]"); if (f && f.dataset.fiche) ouvrirEquipe(f.dataset.fiche);
}
$("#jour-liste").onclick = clicMatchs;
let directId = 0;
function afficherJour() {
  $("#jour-titre").textContent = dateLongue(jourSel).replace(/^./, c => c.toUpperCase());
  const ms = (PAR_JOUR.get(jourSel) || []).filter(filtreMatch).sort((a, b) => a[2].localeCompare(b[2]));
  $("#jour-liste").innerHTML = ms.length ? ms.map(m => blocMatch(m)).join("") : `<p class="sous">Aucun match ce jour-là${equipeCal ? " pour cette équipe" : ""}.</p>`;
  // Scores en direct autour d'aujourd'hui
  const ecart = Math.abs(new Date(jourSel) - new Date(AUJ)) / 864e5;
  if (ecart <= 1 && ms.length) rafraichir(jourSel);
}
async function rafraichirL3(j) {
  try {
    const d = await (await fetch(`https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=${j}&l=4637`)).json();
    for (const e of d.events || []) {
      const m = MATCH_PAR_ID.get("tsdb-" + e.idEvent); if (!m) continue;
      const st = (e.strStatus || "").toLowerCase();
      const fini = /finish|^ft$|aet|pen/.test(st), joue = e.intHomeScore !== null && e.intHomeScore !== "";
      if (joue) { m[5] = e.intHomeScore; m[6] = e.intAwayScore; m[7] = fini || !st || st === "match finished" ? "post" : "in"; m.direct = m[7] === "in" ? (e.strProgress || e.strStatus || "") : ""; }
    }
  } catch {}
}
async function rafraichir(j) {
  const id = ++directId;
  const comps = [...new Set((PAR_JOUR.get(j) || []).map(m => m[1]))];
  await Promise.all(comps.map(async k => {
    if (COMPS[k].slug === "tsdb") return rafraichirL3(j);
    try {
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${COMPS[k].slug}/scoreboard?dates=${j.replace(/-/g, "")}`);
      const d = await r.json();
      for (const ev of d.events || []) {
        const m = MATCH_PAR_ID.get(ev.id); if (!m) continue;
        const c = ev.competitions[0], st = c.status.type;
        const dom = c.competitors.find(t => t.homeAway === "home"), ext = c.competitors.find(t => t.homeAway === "away");
        m[7] = st.state; m[2] = ev.date;
        if (st.state !== "pre") { m[5] = dom.score; m[6] = ext.score; }
        m.direct = st.state === "in" ? (c.status.displayClock || st.shortDetail) : "";
      }
    } catch {}
  }));
  if (id === directId && jourSel === j && !matchMedia("(max-width: 760px)").matches) {
    const ms = (PAR_JOUR.get(j) || []).filter(filtreMatch).sort((a, b) => a[2].localeCompare(b[2]));
    $("#jour-liste").innerHTML = ms.map(m => blocMatch(m)).join("");
  }
}

// ---------- Équipes ----------
let filtreEq = "toutes";
const POSTE = { G: "Gardiens", D: "Défenseurs", M: "Milieux", F: "Attaquants" };
function rendreEquipes() {
  $("#filtre-eq").innerHTML = [["toutes", "Toutes"], ...Object.entries(COMPS).map(([k, c]) => [k, estCoupe(k) ? `Autres (${{ LDC: "C1", LE: "C3", LEC: "C4" }[k]})` : c.nom])].map(([k, n]) => `<button data-l="${k}" class="${k === filtreEq ? "actif" : ""}">${n}</button>`).join("");
  const q = norm($("#recherche-eq").value);
  const liste = LISTE_EQ.slice().sort((x, y) => (FAV.has(y.id) ? 1 : 0) - (FAV.has(x.id) ? 1 : 0)).filter(e => (filtreEq === "toutes" || e.champ === filtreEq) &&
    (!q || norm([e.affiche, e.nom, e.club ? e.club.coach : "", ...(e.effectif || []).map(p => p[1])].join(" ")).includes(q)));
  $("#grille-eq").innerHTML = liste.map(e => {
    const joueur = q && e.effectif ? e.effectif.find(p => norm(p[1]).includes(q)) : null;
    return `<button class="carte-eq" data-fiche="${e.id}">
      ${e.logo ? `<img src="${e.logo}" alt="" loading="lazy" width="44" height="44">` : `<span class="logo-vide"></span>`}
      <span class="ce-txt"><span class="ligue-tag">${COMPS[e.champ].nom}</span><span class="nom">${FAV.has(e.id) ? `<span class="etoile-on" title="Club de cœur">★</span> ` : ""}${esc(e.affiche)}</span>
      <span class="coach">${e.club ? esc(e.club.coach) : "coach non suivi"} · <b>${sysEq(e)}</b></span>
      ${joueur ? `<span class="trouve">Joueur : ${esc(joueur[1])}</span>` : ""}</span></button>`;
  }).join("") || `<p class="sous">Aucune équipe trouvée.</p>`;
}
$("#filtre-eq").onclick = e => { const b = e.target.closest("button"); if (b) { filtreEq = b.dataset.l; rendreEquipes(); } };
$("#recherche-eq").oninput = rendreEquipes;
$("#grille-eq").onclick = e => { const b = e.target.closest("[data-fiche]"); if (b) ouvrirEquipe(b.dataset.fiche); };
function fermerEquipe() { $("#eq-fiche").hidden = true; $("#eq-liste").hidden = false; }
function miniXI(eq) {
  const d = eq.dernierXI; if (!d) return "";
  const sys = lignesDe(d.f).join("-"), pts = positions(sys, false), xi = placerXI(d.xi);
  // Terrain vertical : l'équipe attaque vers le haut.
  const P = pts.map(p => [20 + (1 - p[1]) * 260, 380 - p[0] * 2.2 * 360]);
  return `<svg class="mini-xi" viewBox="0 0 300 400" aria-label="Dernier onze">
    <rect x="10" y="10" width="280" height="380" rx="6" fill="#2c5a39"/>
    <g fill="none" stroke="rgba(244,241,234,.55)" stroke-width="1.5"><rect x="20" y="20" width="260" height="360"/><line x1="20" y1="200" x2="280" y2="200"/><circle cx="150" cy="200" r="34"/><rect x="85" y="320" width="130" height="60"/><rect x="85" y="20" width="130" height="60"/></g>
    ${P.map((p, i) => { const j = xi[i] || ["", ""]; return `<g transform="translate(${p[0].toFixed(1)},${Math.max(30, p[1]).toFixed(1)})"><circle r="11" fill="${i === 0 ? "#111" : "#2448b8"}" stroke="#f4f1ea" stroke-width="1.5"/><text y="4" text-anchor="middle" fill="#fff" font-size="10" font-weight="700" font-family="Barlow Condensed">${esc(j[1])}</text><text y="24" text-anchor="middle" fill="#f4f1ea" font-size="10" font-weight="600" font-family="Barlow" stroke="rgba(0,0,0,.6)" stroke-width="2.5" paint-order="stroke">${esc(nomCourt(j[0]).slice(0, 16))}</text></g>`; }).join("")}
  </svg>`;
}
function ouvrirEquipe(id) {
  const eq = EQ(id); if (!eq) return;
  if (!eq.frais && !estCoupe(eq.champ) && eq.champ !== "L3") { eq.frais = true; rosterFrais(eq).then(ok => { if (ok && !$("#eq-fiche").hidden && $("#eq-fiche").dataset.id === id) ouvrirEquipe(id); }); }
  aller("equipes"); $("#eq-liste").hidden = true; const z = $("#eq-fiche"); z.hidden = false; z.dataset.id = id;
  const c = eq.club, tit = Object.fromEntries((eq.titulaires || []).map(([n, k]) => [n, k]));
  const ms = MATCHS.filter(m => m[3] === id || m[4] === id);
  const joues = ms.filter(m => m[7] === "post").length;
  const forms = Object.entries(eq.formations || {});
  const total = forms.reduce((a, [, n]) => a + n, 0);
  const groupes = Object.entries(POSTE).map(([p, lib]) => {
    const l = (eq.effectif || []).filter(x => (x[2] || "F")[0] === p).sort((a, b) => (tit[b[1]] || 0) - (tit[a[1]] || 0) || (+a[0] || 99) - (+b[0] || 99));
    return l.length ? `<h4>${lib} <span>${l.length}</span></h4><table class="effectif"><tbody>${l.map(x => { const s = typeof STATS_J !== "undefined" && STATS_J[id] && STATS_J[id][x[1]]; return `<tr data-joueur="${esc(id + "|" + x[1])}"><td class="n">${esc(x[0])}</td><td class="nomj">${esc(x[1])}</td><td class="pays">${esc(x[3])}</td><td class="age">${x[4] ? x[4] + " ans" : ""}</td><td class="tit">${tit[x[1]] ? `${tit[x[1]]} tit.` : ""}</td><td class="ga">${s && (s[4] || s[5]) ? `${s[4] ? `<b>${s[4]}</b> b.` : ""}${s[4] && s[5] ? " · " : ""}${s[5] ? `${s[5]} p.` : ""}` : ""}</td></tr>`; }).join("")}</tbody></table>` : "";
  }).join("");
  const res = m => { if (m[7] !== "post") return ""; const dom = m[3] === id, a = +m[5], b = +m[6], pour = dom ? a : b, contre = dom ? b : a; return pour > contre ? "V" : pour < contre ? "D" : "N"; };
  z.innerHTML = `<button id="eq-retour" class="retour-btn">← Toutes les équipes</button>
    <div class="eq-tete">
      ${eq.logo ? `<img src="${eq.logo}" alt="" width="84" height="84">` : ""}
      <div><span class="ligue-tag">${eq.ligues.map(l => COMPS[l].nom).join(" · ")}</span><h2>${esc(eq.affiche)}</h2>
      <p class="eq-coach">${c ? `Coach : <b>${esc(c.coach)}</b>` : "Coach non suivi (club hors des 4 championnats)"}</p></div>
      <div class="eq-actions"><button data-fav="${id}" class="etoile ${FAV.has(id) ? "on" : ""}">${FAV.has(id) ? "★ Club de cœur" : "☆ Club de cœur"}</button><button class="principal" data-jouer="${id}">Jouer avec</button><button data-affronter="${id}">Affronter</button><button data-dos-adv="${id}" data-dos-moi="${E.monEq || ""}">Dossier</button></div>
    </div>
    <div class="eq-grille">
      <div class="bloc">
        <h3>Système</h3>
        <p class="gros-sys">${sysEq(eq)} ${sysInfo(eq)}</p>
        ${eq.recentes && eq.recentes.length ? `<p class="sous">Derniers matchs : ${eq.recentes.map(f => `<b>${f}</b>`).join(" · ")}</p>` : ""}
        <div class="barres">${forms.map(([f, n]) => `<div class="barre"><span>${f}</span><i style="width:${Math.round(n / total * 100)}%"></i><em>${n}</em></div>`).join("")}</div>
        <div class="ligne"><label>Corriger</label><select data-sys="${id}">${`<option value="">Auto (matchs réels)</option>` + tousSys().map(s => `<option ${surcharges[id] === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        ${eq.dernierXI ? `<h3 style="margin-top:16px">Dernier onze</h3><p class="sous">${dateCourte(eq.dernierXI.date)} contre ${esc(EQ(eq.dernierXI.adv) ? EQ(eq.dernierXI.adv).affiche : "?")} · ${eq.dernierXI.f}</p>${miniXI(eq)}` : ""}
      </div>
      <div class="bloc">
        <h3>Effectif ${(eq.effectif || []).length && !eq.sourceEffectif ? `<span class="sous">${eq.effectif.length} joueurs · « tit. » = titularisations sur ${joues} matchs joués</span>` : ""}${eq.sourceEffectif ? ` <span class="sous">· source : ${eq.sourceEffectif} (compos de match non publiées)</span>` : ""}</h3>
        ${groupes || `<p class="sous">Effectif non disponible pour cette équipe.</p>`}
      </div>
      <div class="bloc">
        <h3>Saison <span class="sous">${ms.length} matchs</span></h3>
        <ul class="saison">${ms.map(m => { const dom = m[3] === id, adv = EQ(dom ? m[4] : m[3]), r = res(m);
          return `<li><span class="d">${dateCourte(jourParis(m[2]))}</span><span class="c" style="--cc:${COMPS[m[1]].coul}">${m[1]}</span><span class="a">${dom ? "" : "@ "}<a href="#" data-fiche="${adv ? adv.id : ""}">${esc(adv ? adv.affiche : "?")}</a></span><span class="s">${m[7] === "pre" ? heure(m[2]) : `${dom ? m[5] : m[6]}–${dom ? m[6] : m[5]}`}</span><span class="r r${r}">${r}</span></li>`; }).join("")}</ul>
      </div>
    </div>`;
  window.scrollTo(0, 0);
}
$("#eq-fiche").onclick = e => {
  if (e.target.closest("#eq-retour")) return fermerEquipe();
  const fv = e.target.closest("[data-fav]"); if (fv) { basculerFav(fv.dataset.fav); ouvrirEquipe(fv.dataset.fav); rendreEquipes(); rendreFiltresCal(); return; }
  const j = e.target.closest("[data-jouer]"); if (j) { choisirEquipe("moi", j.dataset.jouer); sauver(); panneau(); rendre(); return aller("tableau"); }
  const a = e.target.closest("[data-affronter]"); if (a) { choisirEquipe("adv", a.dataset.affronter); sauver(); panneau(); rendre(); return aller("tableau"); }
  const dq = e.target.closest("[data-dos-adv]"); if (dq) return ouvrirDossier(dq.dataset.dosMoi, dq.dataset.dosAdv);
  const f = e.target.closest("[data-fiche]"); if (f && f.dataset.fiche) { e.preventDefault(); ouvrirEquipe(f.dataset.fiche); }
};
$("#eq-fiche").onchange = e => {
  const id = e.target.dataset.sys; if (!id) return;
  if (e.target.value) surcharges[id] = e.target.value; else delete surcharges[id];
  ecrire("tf-sys2", surcharges); ouvrirEquipe(id); rendreEquipes();
};

// ---------- Quiz ----------
const records = lire("tf-records", {});
const majRecords = () => { const r = Object.entries(records).map(([k, v]) => `${k} : ${v}`).join(" · "); $("#records").textContent = r ? "Records — " + r : ""; };
function record(cle, score) { if (!(records[cle] >= score)) { records[cle] = score; ecrire("tf-records", records); return true; } return false; }
$("#cite-club").innerHTML =
  `<optgroup label="Effectif 2026-27">${LISTE_EQ.filter(e => (e.effectif || []).length >= 15).map(e => `<option value="e:${e.id}">${esc(e.affiche)} (effectif actuel)</option>`).join("")}</optgroup>` +
  `<optgroup label="Toute l'histoire du club">${Object.keys(EFFECTIFS_HISTOIRE).map(c => `<option value="h:${c}">${c} (toutes époques)</option>`).join("")}</optgroup>`;
const NIV = ["", "Facile", "Moyen", "Difficile"];
$$(".niveaux button").forEach(b => b.onclick = () => {
  const jeu = b.parentElement.dataset.jeu, n = +b.dataset.niv;
  $("#quiz-menu").hidden = true; const z = $("#quiz-jeu"); z.hidden = false;
  ({ qui: jeuQui, cite: jeuCite, coach: jeuCoach })[jeu](z, n);
});
function retourMenu() { clearInterval(minuteur); $("#quiz-jeu").hidden = true; $("#quiz-menu").hidden = false; majRecords(); }
let minuteur = null;

function jeuQui(z, n) {
  const serie = melanger(QUI_SUIS_JE.filter(p => p.n === n)).slice(0, 5);
  let k = 0, ind = 1, score = 0;
  function tour() {
    if (k >= serie.length) return fin();
    const p = serie[k];
    z.innerHTML = `<div class="partie"><div class="haut"><button id="q-quit">← Quiz</button><span>Joueur ${k + 1}/${serie.length} · ${NIV[n]}</span><span class="grand">${score}</span></div>
      <ol class="indices">${p.i.slice(0, ind).map(t => `<li>${esc(t)}</li>`).join("")}</ol>
      <div class="saisie"><input id="q-rep" placeholder="Nom du joueur" autocomplete="off"><button class="principal" id="q-ok">Valider</button></div>
      <div class="retour" id="q-ret"></div>
      <div class="ligne"><button id="q-ind" ${ind >= 5 ? "disabled" : ""}>Indice suivant (${5 - ind} restants)</button><button id="q-passe">Je passe</button></div></div>`;
    $("#q-quit").onclick = retourMenu; const inp = $("#q-rep"); inp.focus();
    const valider = () => {
      const g = norm(inp.value); if (!g) return;
      const bon = [p.r, ...p.alias].some(a => { const na = norm(a); return na === g || (g.length >= 4 && (na.includes(g) || g.includes(na))); });
      if (bon) { const pts = 6 - ind; score += pts; montrer(true, `Oui, ${p.r} ! +${pts}`); }
      else if (ind < 5) { ind++; tour(); $("#q-ret").textContent = "Raté, voici un indice de plus."; $("#q-ret").className = "retour ko"; }
      else montrer(false, `C'était ${p.r}.`);
    };
    $("#q-ok").onclick = valider; inp.onkeydown = e => e.key === "Enter" && valider();
    $("#q-ind").onclick = () => { ind = Math.min(5, ind + 1); tour(); };
    $("#q-passe").onclick = () => montrer(false, `C'était ${p.r}.`);
  }
  function montrer(ok, msg) {
    const r = $("#q-ret"); r.textContent = msg; r.className = "retour " + (ok ? "ok" : "ko");
    $(".saisie").innerHTML = `<button class="principal" id="q-suiv">Suivant →</button>`;
    $(".indices").innerHTML = serie[k].i.map(t => `<li>${esc(t)}</li>`).join("");
    $("#q-ind").disabled = true; $("#q-passe").disabled = true;
    const s = $("#q-suiv"); s.focus(); s.onclick = () => { k++; ind = 1; tour(); };
  }
  function fin() {
    const neuf = record(`Qui suis-je ${NIV[n]}`, score);
    z.innerHTML = `<div class="partie"><p class="question">Score : <b>${score}</b> / 25 ${neuf ? "· nouveau record" : ""}</p><div class="ligne"><button class="principal" id="q-rej">Rejouer</button><button id="q-quit">← Quiz</button></div></div>`;
    $("#q-rej").onclick = () => jeuQui(z, n); $("#q-quit").onclick = retourMenu;
  }
  tour();
}

function jeuCite(z, n) {
  const v = $("#cite-club").value, actuel = v.startsWith("e:");
  const club = actuel ? EQ(v.slice(2)).affiche : v.slice(2);
  const [but, temps] = [[0, 0], [5, 180], [11, 120], [15, 90]][n];
  const liste = actuel ? [...new Set(EQ(v.slice(2)).effectif.map(p => p[1]))] : [...new Set(EFFECTIFS_HISTOIRE[club])];
  const cles = liste.map(nom => { const t = norm(nom).split(" "); return { nom, full: t.join(" "), fin: t.slice(1).join(" "), der: t[t.length - 1] }; });
  const trouves = new Set(); let reste = temps, dernierRefus = "";
  z.innerHTML = `<div class="partie"><div class="haut"><button id="q-quit">← Quiz</button><span>${esc(club)} · ${but} joueurs</span><span class="grand" id="q-temps"></span></div>
    <p class="question">Cite <b>${but}</b> joueurs ${actuel ? "de l'effectif actuel de" : "passés par"} <b>${esc(club)}</b></p>
    <div class="saisie"><input id="q-rep" placeholder="Nom ou nom de famille, puis Entrée" autocomplete="off"><button class="principal" id="q-ok">OK</button></div>
    <div class="retour" id="q-ret"></div><div class="ligne"><button id="q-force" hidden>Compter quand même</button></div>
    <div class="trouves" id="q-trouves"></div></div>`;
  $("#q-quit").onclick = retourMenu;
  const inp = $("#q-rep"); inp.focus();
  const ret = (t, ok) => { const r = $("#q-ret"); r.textContent = t; r.className = "retour " + (ok ? "ok" : "ko"); };
  const majT = () => { $("#q-temps").textContent = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, "0")}`; $("#q-trouves").innerHTML = [...trouves].map(t => `<span>${esc(t)}</span>`).join(""); };
  const ajouter = nom => { trouves.add(nom); majT(); if (trouves.size >= but) fin(true); };
  const valider = () => {
    const g = norm(inp.value); inp.value = ""; $("#q-force").hidden = true; if (!g) return;
    const cands = cles.filter(c => c.full === g || c.fin === g || c.der === g);
    if (!cands.length) {
      dernierRefus = g;
      if (actuel) {
        const ailleurs = LISTE_EQ.map(e => [e, (e.effectif || []).find(p => { const t = norm(p[1]).split(" "); return norm(p[1]) === g || t[t.length - 1] === g || t.slice(1).join(" ") === g; })]).find(x => x[1]);
        return ret(ailleurs ? `${ailleurs[1][1]} ne joue plus ici : il est à ${ailleurs[0].affiche}.` : `« ${g} » n'est pas dans l'effectif actuel.`, false);
      }
      ret(`« ${g} » n'est pas dans ma liste. Elle n'est pas complète : si tu es sûr, compte-le.`, false); $("#q-force").hidden = false; return;
    }
    const exact = cands.filter(c => c.full === g);
    const restants = (exact.length ? exact : cands).filter(c => !trouves.has(c.nom));
    if (!exact.length && restants.length > 1) return ret(`Précise : ${restants.slice(0, 4).map(c => c.nom).join(" ou ")} ?`, false);
    const libre = restants[0];
    if (!libre) return ret(`Déjà donné.`, false);
    ret(`✓ ${libre.nom}`, true); ajouter(libre.nom);
  };
  $("#q-ok").onclick = valider; inp.onkeydown = e => e.key === "Enter" && valider();
  $("#q-force").onclick = () => { const nom = dernierRefus.replace(/\b\w/g, c => c.toUpperCase()) + " *"; $("#q-force").hidden = true; ret("Compté.", true); ajouter(nom); inp.focus(); };
  majT();
  clearInterval(minuteur);
  minuteur = setInterval(() => { reste--; majT(); if (reste <= 0) fin(false); }, 1000);
  function fin(gagne) {
    clearInterval(minuteur);
    const manques = melanger(liste.filter(x => !trouves.has(x))).slice(0, 12);
    if (gagne) record(`Cite ${club} ${but} (s d'avance)`, reste);
    z.innerHTML = `<div class="partie"><p class="question">${gagne ? `Gagné ! <b>${but}/${but}</b> avec ${reste} s d'avance.` : `Temps écoulé : <b>${trouves.size}/${but}</b>.`}</p>
      <div class="trouves">${[...trouves].map(t => `<span>${esc(t)}</span>`).join("")}</div>
      <p class="sous" style="margin-top:14px">D'autres que tu aurais pu citer :</p><div class="trouves manques">${manques.map(t => `<span>${esc(t)}</span>`).join("")}</div>
      <div class="ligne" style="margin-top:16px"><button class="principal" id="q-rej">Rejouer</button><button id="q-quit">← Quiz</button></div></div>`;
    $("#q-rej").onclick = () => jeuCite(z, n); $("#q-quit").onclick = retourMenu;
  }
}

function jeuCoach(z, n) {
  const pool = n === 1 ? CLUBS.filter(c => c.fiab === 2) : CLUBS;
  const serie = melanger(pool).slice(0, 10);
  let k = 0, score = 0;
  function tour() {
    if (k >= serie.length) return fin();
    const c = serie[k], inverse = n === 3;
    const autres = melanger(CLUBS.filter(x => x.id !== c.id && (n === 1 || x.ligue === c.ligue))).slice(0, 3);
    const opts = melanger([c, ...autres]);
    const lig = COMPS[COMP_DE_LIGUE[c.ligue]].nom;
    z.innerHTML = `<div class="partie"><div class="haut"><button id="q-quit">← Quiz</button><span>Question ${k + 1}/10 · ${NIV[n]}</span><span class="grand">${score}</span></div>
      <p class="question">${inverse ? `Quel club entraîne <b>${esc(c.coach)}</b> ?` : `Qui entraîne <b>${esc(c.nom)}</b> ?`}<br><span class="ligue-tag">${lig} · saison 2026-27</span></p>
      <div class="choix">${opts.map(o => `<button data-id="${o.id}">${esc(inverse ? o.nom : o.coach)}</button>`).join("")}</div>
      <div class="retour" id="q-ret"></div></div>`;
    $("#q-quit").onclick = retourMenu;
    $(".choix").onclick = e => {
      const b = e.target.closest("button"); if (!b || $(".choix").dataset.fait) return; $(".choix").dataset.fait = 1;
      const ok = +b.dataset.id === c.id; if (ok) score++;
      b.classList.add(ok ? "bon" : "faux"); $(`.choix [data-id="${c.id}"]`).classList.add("bon");
      const r = $("#q-ret"); r.className = "retour " + (ok ? "ok" : "ko");
      const eq = c.eq ? EQ(c.eq) : null;
      r.textContent = `${c.coach} entraîne ${c.nom}${eq ? ` · joue en ${sysEq(eq)}` : ""}.`;
      setTimeout(() => { k++; tour(); }, 1400);
    };
  }
  function fin() {
    const neuf = record(`Coachs ${NIV[n]}`, score);
    z.innerHTML = `<div class="partie"><p class="question">Score : <b>${score}</b> / 10 ${neuf ? "· nouveau record" : ""}</p><div class="ligne"><button class="principal" id="q-rej">Rejouer</button><button id="q-quit">← Quiz</button></div></div>`;
    $("#q-rej").onclick = () => jeuCoach(z, n); $("#q-quit").onclick = retourMenu;
  }
  tour();
}

// ---------- Synchronisation automatique (ESPN, sans relancer le script) ----------
const API_ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const COMPOS = lire("tf-compos", {}); // compos des matchs terminés depuis la génération de saison.js
let derniereSynchro = null;
function versMatch(e, code, slug) {
  const c = e.competitions[0], st = c.status.type;
  const dom = c.competitors.find(t => t.homeAway === "home"), ext = c.competitors.find(t => t.homeAway === "away");
  for (const t of [dom, ext]) if (!EQUIPES[t.team.id]) {
    const eq = EQUIPES[t.team.id] = { id: t.team.id, nom: t.team.displayName, affiche: t.team.displayName, court: t.team.abbreviation || "", logo: t.team.logo || "", ligues: [code], champ: code };
    LISTE_EQ.push(eq);
  }
  return [e.id, code, e.date, dom.team.id, ext.team.id, st.state === "pre" ? null : dom.score, st.state === "pre" ? null : ext.score, st.state, (c.venue || {}).fullName || "", slug, (e.season || {}).slug || "",
    st.state === "in" ? (c.status.displayClock || st.shortDetail) : ""];
}
function appliquer(liste) {
  const finis = [];
  for (const n of liste) {
    let m = MATCH_PAR_ID.get(n[0]);
    if (!m) { m = n.slice(0, 11); MATCHS.push(m); MATCH_PAR_ID.set(m[0], m); const j = jourParis(m[2]); if (!PAR_JOUR.has(j)) PAR_JOUR.set(j, []); PAR_JOUR.get(j).push(m); continue; }
    const avant = m[7];
    const jAvant = jourParis(m[2]), jApres = jourParis(n[2]);
    if (jAvant !== jApres) { PAR_JOUR.set(jAvant, (PAR_JOUR.get(jAvant) || []).filter(x => x !== m)); if (!PAR_JOUR.has(jApres)) PAR_JOUR.set(jApres, []); PAR_JOUR.get(jApres).push(m); }
    m[2] = n[2]; m[5] = n[5]; m[6] = n[6]; m[7] = n[7]; m.direct = n[11];
    if (n[7] === "post" && avant !== "post") finis.push(m);
  }
  return finis;
}
function integrerCompo(m, compo) {
  for (const [tid, v] of Object.entries(compo)) {
    const eq = EQUIPES[tid]; if (!eq || !v.f) continue;
    const date = m[2].slice(0, 10);
    if (eq.dernierXI && eq.dernierXI.date >= date) continue;
    eq.recentes = [...(eq.recentes || []), v.f].slice(-6);
    eq.formations = eq.formations || {}; eq.formations[v.f] = (eq.formations[v.f] || 0) + 1;
    eq.dernierXI = { date, f: v.f, adv: tid === m[3] ? m[4] : m[3], xi: v.xi };
  }
}
async function compoDe(m) {
  if (COMPOS[m[0]]) return COMPOS[m[0]];
  try {
    const d = await (await fetch(`${API_ESPN}/${m[9]}/summary?event=${m[0]}`)).json();
    const out = {};
    for (const r of d.rosters || []) out[r.team.id] = { f: r.formation || "", xi: (r.roster || []).filter(p => p.starter).map(p => [p.athlete.displayName, p.jersey || "", (p.position || {}).abbreviation || "", +p.formationPlace || 0]) };
    COMPOS[m[0]] = out; return out;
  } catch { return null; }
}
const dateXI = id => ((EQ(id) || {}).dernierXI || {}).date || "";
async function synchroniser(force) {
  const cache = lire("tf-synchro", null);
  let liste;
  if (!force && cache && Date.now() - cache.t < 10 * 60e3) liste = cache.liste;
  else {
    const reqs = [];
    for (const [code, c] of Object.entries(COMPS).filter(([, c]) => c.slug !== "tsdb")) for (const an of [2026, 2027])
      reqs.push(fetch(`${API_ESPN}/${c.slug}/scoreboard?dates=${an}&limit=1000`).then(r => r.json()).then(d => (d.events || []).filter(e => e.date >= "2026-07").map(e => versMatch(e, code, c.slug))).catch(() => null));
    const res = await Promise.all(reqs);
    if (res.some(r => r === null)) { majEtatSynchro("hors ligne : données du " + MAJ_SAISON); if (!cache) return; liste = cache.liste; }
    else { liste = res.flat(); ecrire("tf-synchro", { t: Date.now(), liste }); }
  }
  appliquer(liste);
  // Compos des matchs terminés après la génération de saison.js (formations et derniers onzes à jour)
  const aCharger = MATCHS.filter(m => m[7] === "post" && m[9] !== "tsdb" && !m.compoVue && (m[2].slice(0, 10) > dateXI(m[3]) || m[2].slice(0, 10) > dateXI(m[4])))
    .sort((a, b) => a[2].localeCompare(b[2])).slice(-60);
  for (let i = 0; i < aCharger.length; i += 6) {
    const lot = aCharger.slice(i, i + 6);
    const compos = await Promise.all(lot.map(compoDe));
    lot.forEach((m, k) => { m.compoVue = true; if (compos[k]) integrerCompo(m, compos[k]); });
  }
  ecrire("tf-compos", Object.fromEntries(Object.entries(COMPOS).slice(-400)));
  derniereSynchro = new Date();
  majEtatSynchro(`à jour à ${derniereSynchro.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
  rafraichirVues();
}
function majEtatSynchro(t) { $$(".etat-synchro").forEach(e => e.textContent = t); }
function rafraichirVues() {
  if ($("#vue-calendrier").classList.contains("actif")) { rendreMois(); const ms = (PAR_JOUR.get(jourSel) || []).filter(filtreMatch).sort((a, b) => a[2].localeCompare(b[2])); $("#jour-liste").innerHTML = ms.length ? ms.map(m => blocMatch(m)).join("") : `<p class="sous">Aucun match ce jour-là${equipeCal ? " pour cette équipe" : ""}.</p>`; }
  if (!$("#eq-liste").hidden) rendreEquipes();
}
// Pendant les matchs : scores du jour toutes les 45 s ; calendrier complet toutes les 15 min.
setInterval(() => {
  const j = jourParis(new Date().toISOString()), now = Date.now();
  const actifs = (PAR_JOUR.get(j) || []).some(m => m[7] === "in" || (m[7] === "pre" && Math.abs(new Date(m[2]) - now) < 15 * 60e3));
  if (actifs && !document.hidden) rafraichir(j).then(rafraichirVues);
}, 45e3);
setInterval(() => { if (!document.hidden) synchroniser(true); }, 15 * 60e3);
async function rosterFrais(eq) {
  try {
    const d = await (await fetch(`${API_ESPN}/${COMPS[eq.champ].slug}/teams/${eq.id}/roster`)).json();
    const l = (d.athletes || []).map(a => [a.jersey || "", a.displayName || "", (a.position || {}).abbreviation || "", a.citizenship || "", a.age]);
    if (l.length >= 15) { eq.effectif = l; return true; }
  } catch {}
  return false;
}

// ---------- Fiche de match (direct) ----------
const dlg = $("#fiche-match");
let matchOuvert = null, minuteurMatch = null;
const STATS = [["possessionPct", "Possession", "%"], ["totalShots", "Tirs"], ["shotsOnTarget", "Tirs cadrés"], ["wonCorners", "Corners"], ["foulsCommitted", "Fautes"],
  ["yellowCards", "Cartons jaunes"], ["redCards", "Cartons rouges"], ["offsides", "Hors-jeu"], ["accuratePasses", "Passes réussies"], ["saves", "Arrêts"], ["interceptions", "Interceptions"]];
const TYPES = { "Goal": "but", "Goal - Header": "but", "Goal - Free-kick": "but", "Goal - Volley": "but", "Penalty - Scored": "but", "Own Goal": "csc", "Yellow Card": "jaune", "Red Card": "rouge", "Second Yellow Card": "rouge", "Substitution": "chgt", "Penalty - Missed": "rate", "Penalty - Saved": "rate" };
const LIB = { but: "But", csc: "But contre son camp", jaune: "Carton jaune", rouge: "Carton rouge", chgt: "Changement", rate: "Penalty manqué" };
const typeEv = t => TYPES[t] || (/^Goal/.test(t || "") ? "but" : /Red Card/.test(t || "") ? "rouge" : null);
async function ouvrirMatch(id) {
  const m = MATCH_PAR_ID.get(id); if (!m) return;
  matchOuvert = id; clearInterval(minuteurMatch);
  if (!dlg.open) dlg.showModal();
  $("#fm-corps").innerHTML = `<div class="squelette" aria-busy="true" aria-label="Chargement de la fiche"><div class="sq-tete"><i class="sq rond"></i><i class="sq barre l"></i><i class="sq rond"></i></div><i class="sq barre"></i><i class="sq barre m"></i><i class="sq bloc"></i><i class="sq bloc"></i></div>`;
  await chargerMatch(m);
  if (m[7] === "in" || (m[7] === "pre" && new Date(m[2]) - Date.now() < 30 * 60e3)) minuteurMatch = setInterval(() => { if (dlg.open && matchOuvert === id) chargerMatch(m); }, 30e3);
}
dlg.addEventListener("close", () => { clearInterval(minuteurMatch); matchOuvert = null; });
dlg.addEventListener("click", e => {
  if (e.target === dlg || e.target.closest("#fm-fermer")) return dlg.close();
  const p = e.target.closest("button[data-moi]"); if (p) { dlg.close(); return preparer(p.dataset.moi, p.dataset.adv); }
  const dq = e.target.closest("[data-dos-adv]"); if (dq) { dlg.close(); return ouvrirDossier(dq.dataset.dosMoi, dq.dataset.dosAdv); }
  const f = e.target.closest("[data-fiche]"); if (f && f.dataset.fiche) { e.preventDefault(); dlg.close(); ouvrirEquipe(f.dataset.fiche); }
});
function forme(id, avant) {
  return MATCHS.filter(x => (x[3] === id || x[4] === id) && x[7] === "post" && x[2] < avant).slice(-5).map(x => {
    const dom = x[3] === id, a = +x[5], b = +x[6], p = dom ? a : b, c = dom ? b : a, r = p > c ? "V" : p < c ? "D" : "N";
    const adv = EQ(dom ? x[4] : x[3]);
    return `<span class="r r${r}" title="${esc((adv ? adv.affiche : "") + " " + x[5] + "-" + x[6])}">${r}</span>`;
  }).join("");
}
function terrainCompo(r, coul) {
  if (!r || !r.formation) return "";
  const xi = placerXI((r.roster || []).filter(p => p.starter).map(p => [p.athlete.displayName, p.jersey || "", (p.position || {}).abbreviation || ""]));
  const pts = positions(lignesDe(r.formation).join("-"), false);
  return `<svg class="mini-xi" viewBox="0 0 300 400"><rect x="10" y="10" width="280" height="380" rx="6" fill="#2c5a39"/><g fill="none" stroke="rgba(244,241,234,.5)" stroke-width="1.5"><rect x="20" y="20" width="260" height="360"/><line x1="20" y1="200" x2="280" y2="200"/><circle cx="150" cy="200" r="34"/><rect x="85" y="320" width="130" height="60"/></g>
    ${pts.map((p, i) => { const j = xi[i] || ["", ""]; return `<g transform="translate(${(20 + (1 - p[1]) * 260).toFixed(1)},${Math.max(30, 380 - p[0] * 2.2 * 360).toFixed(1)})"><circle r="11" fill="${i === 0 ? "#111" : coul}" stroke="#f4f1ea" stroke-width="1.5"/><text y="4" text-anchor="middle" fill="#fff" font-size="10" font-weight="700" font-family="Barlow Condensed">${esc(j[1])}</text><text y="24" text-anchor="middle" fill="#f4f1ea" font-size="10" font-weight="600" font-family="Barlow" stroke="rgba(0,0,0,.6)" stroke-width="2.5" paint-order="stroke">${esc(nomCourt(j[0]).slice(0, 16))}</text></g>`; }).join("")}</svg>`;
}
async function chargerMatch(m) {
  let d = null;
  if (m[9] === "tsdb") await rafraichirL3(jourParis(m[2]));
  else try { d = await (await fetch(`${API_ESPN}/${m[9]}/summary?event=${m[0]}`)).json(); } catch {}
  if (matchOuvert !== m[0]) return;
  m.resume = d;
  const dom = EQ(m[3]), ext = EQ(m[4]);
  const comp = d && d.header && d.header.competitions && d.header.competitions[0];
  if (comp) {
    const st = comp.status.type, cd = comp.competitors.find(t => t.homeAway === "home"), ce = comp.competitors.find(t => t.homeAway === "away");
    m[7] = st.state; if (st.state !== "pre") { m[5] = cd.score; m[6] = ce.score; }
    m.direct = st.state === "in" ? (comp.status.displayClock || st.shortDetail) : "";
  }
  const statut = m[7] === "pre" ? `${dateLongue(jourParis(m[2]))} · ${heure(m[2])}` : m[7] === "in" ? `<em class="live">EN DIRECT ${esc(m.direct || "")}</em>` : "Terminé";
  const tete = `<div class="fm-tete">
    <a href="#" data-fiche="${m[3]}" class="fm-eq">${dom && dom.logo ? `<img src="${dom.logo}" alt="" width="56" height="56">` : ""}<b>${esc(dom ? dom.affiche : "")}</b><span>${dom && dom.club ? esc(dom.club.coach) : ""}</span><span class="forme">${forme(m[3], m[2])}</span></a>
    <div class="fm-score"><span class="ligue-tag">${COMPS[m[1]].nom}</span><strong>${m[7] === "pre" ? "–" : `${m[5]} – ${m[6]}`}</strong><span>${statut}</span><span class="stade">${esc(m[8])}</span></div>
    <a href="#" data-fiche="${m[4]}" class="fm-eq">${ext && ext.logo ? `<img src="${ext.logo}" alt="" width="56" height="56">` : ""}<b>${esc(ext ? ext.affiche : "")}</b><span>${ext && ext.club ? esc(ext.club.coach) : ""}</span><span class="forme">${forme(m[4], m[2])}</span></a>
  </div>
  <div class="fm-actions"><button data-moi="${m[3]}" data-adv="${m[4]}">Préparer pour ${esc(dom ? dom.affiche : "")}</button><button data-moi="${m[4]}" data-adv="${m[3]}">Préparer pour ${esc(ext ? ext.affiche : "")}</button><button data-dos-moi="${m[3]}" data-dos-adv="${m[4]}">Dossier sur ${esc(ext ? ext.affiche : "")}</button><button data-dos-moi="${m[4]}" data-dos-adv="${m[3]}">Dossier sur ${esc(dom ? dom.affiche : "")}</button></div>`;
  if (!d) { $("#fm-corps").innerHTML = tete + (m[9] === "tsdb" ? `<section><p class="sous">Ligue 3 : les sources gratuites donnent le calendrier et le score, mais pas les buteurs, les cartons, les stats ni les compositions.</p></section>` : `<p class="sous">Impossible de joindre ESPN pour l'instant.</p>`); return; }
  const evs = (d.keyEvents || []).map(k => ({ t: typeEv((k.type || {}).text), min: (k.clock || {}).displayValue || "", eq: (k.team || {}).id, joueurs: (k.participants || []).map(p => (p.athlete || {}).displayName).filter(Boolean) })).filter(k => k.t);
  const ligneEv = k => {
    const qui = k.t === "chgt" ? `<b>${esc(k.joueurs[0] || "")}</b> <span class="sous">remplace ${esc(k.joueurs[1] || "")}</span>` : `<b>${esc(k.joueurs[0] || "")}</b>${k.t === "but" && k.joueurs[1] ? ` <span class="sous">passe de ${esc(k.joueurs[1])}</span>` : ""}`;
    return `<li class="${k.eq === m[4] ? "ext" : "dom"}"><span class="min">${esc(k.min)}</span><span class="ico ${k.t}" title="${LIB[k.t]}"></span><span class="qui">${qui}</span></li>`;
  };
  const bt = (d.boxscore || {}).teams || [];
  const sv = (tid, nom) => { const t = bt.find(x => x.team.id === tid); const s = t && (t.statistics || []).find(x => x.name === nom); return s ? +s.displayValue : null; };
  const stats = STATS.map(([k, lib, suf]) => {
    const a = sv(m[3], k), b = sv(m[4], k); if (a === null || b === null || isNaN(a) || isNaN(b)) return "";
    const tot = a + b || 1;
    return `<div class="st"><span>${a}${suf || ""}</span><em>${lib}</em><span>${b}${suf || ""}</span><div class="st-barre"><i style="width:${a / tot * 100}%"></i><i style="width:${b / tot * 100}%"></i></div></div>`;
  }).join("");
  const rosters = d.rosters || [];
  const rD = rosters.find(r => r.team.id === m[3]), rE = rosters.find(r => r.team.id === m[4]);
  const banc = r => r ? (r.roster || []).filter(p => !p.starter).map(p => `${esc(p.athlete.displayName)}${p.subbedIn ? " ↑" : ""}`).join(", ") : "";
  const comm = (d.commentary || []).slice().reverse().slice(0, 40).map(c => `<li><span class="min">${esc((c.time || {}).displayValue || "")}</span>${esc(c.text || "")}</li>`).join("");
  const blocs = [];
  if (evs.length) blocs.push(`<section><h3>Temps forts</h3><ul class="evts">${evs.map(ligneEv).join("")}</ul></section>`);
  if (stats) blocs.push(`<section><h3>Statistiques</h3><div class="stats">${stats}</div></section>`);
  if ((rD && rD.formation) || (rE && rE.formation)) blocs.push(`<section class="fm-compos"><h3>Compositions</h3><div class="deux"><div><p class="sous"><b>${esc(dom ? dom.affiche : "")}</b> · ${esc(rD ? rD.formation : "")}</p>${terrainCompo(rD, "#2448b8")}<p class="banc">Remplaçants : ${banc(rD)}</p></div><div><p class="sous"><b>${esc(ext ? ext.affiche : "")}</b> · ${esc(rE ? rE.formation : "")}</p>${terrainCompo(rE, "#d9541e")}<p class="banc">Remplaçants : ${banc(rE)}</p></div></div></section>`);
  else if (m[7] === "pre") blocs.push(`<section><h3>Avant-match</h3><p class="sous">Les compositions officielles arrivent environ une heure avant le coup d'envoi. Systèmes habituels : ${esc(dom ? dom.affiche : "")} en <b>${dom ? sysEq(dom) : ""}</b>, ${esc(ext ? ext.affiche : "")} en <b>${ext ? sysEq(ext) : ""}</b>.</p></section>`);
  if (comm) blocs.push(`<section><h3>Fil du match <span class="sous">(commentaires ESPN, en anglais)</span></h3><ul class="fil">${comm}</ul></section>`);
  $("#fm-corps").innerHTML = tete + blocs.join("");
  rafraichirVues();
}

// ---------- Démarrage ----------
rendreFiltresCal(); rendreMois(); rendreEquipes(); panneau(); rendre(); majRecords();
majEtatSynchro("synchronisation…");
synchroniser(false);
