"use strict";
// ---------- Tableau pro : zones de contrôle, lignes de passe, vue 3D, modèles ----------
const PRO = lire("tf-pro", { zones: false, lignes: false });
const M_X = 105, M_Y = 68; // terrain en mètres

// Barre d'analyse ajoutée sous la barre d'outils
const barrePro = document.createElement("div");
barrePro.className = "barre-outils barre-pro";
barrePro.innerHTML = `<div class="groupe">
    <button data-pro="zones" title="Chaque zone colorée appartient au joueur le plus proche">Zones de contrôle</button>
    <button data-pro="lignes" title="Lignes de passe du porteur : vertes si libres, rouges si un adversaire coupe">Lignes de passe</button>
    <button id="vue3d" title="Vue inclinée : glisse pour tourner autour du terrain">Vue 3D</button>
  </div>
  <div class="groupe"><select id="modele" class="auto" aria-label="Appliquer un modèle">
    <option value="">Modèles prêts…</option>
    <option value="pressing">Pressing haut</option><option value="median">Bloc médian</option><option value="bas">Bloc bas</option>
    <option value="relance">Relance courte à 3</option><option value="cornerOff">Corner offensif</option><option value="cornerDef">Corner défensif</option>
  </select></div>
  <span class="sous" id="pro-info"></span>`;
$(".barre-outils").after(barrePro);

// Habillage 3D du terrain
const scene = document.createElement("div"); scene.className = "scene3d";
svg.before(scene); scene.appendChild(svg);
const cam = { on: false, rx: 48, rz: -8, vx: 0, vz: 0 };
function poserCam() { svg.style.transform = cam.on ? `rotateX(${cam.rx}deg) rotateZ(${cam.rz}deg) scale(.86)` : ""; }
let dragCam = null;
scene.addEventListener("pointerdown", e => { if (!cam.on) return; dragCam = { x: e.clientX, y: e.clientY, t: performance.now() }; cam.vx = cam.vz = 0; scene.setPointerCapture(e.pointerId); e.stopPropagation(); }, true);
scene.addEventListener("pointermove", e => {
  if (!cam.on || !dragCam) return;
  const dx = e.clientX - dragCam.x, dy = e.clientY - dragCam.y, dt = Math.max(8, performance.now() - dragCam.t);
  cam.rz = Math.max(-40, Math.min(40, cam.rz + dx * 0.15)); cam.rx = Math.max(15, Math.min(62, cam.rx - dy * 0.15));
  cam.vz = dx * 0.15 / dt * 16; cam.vx = -dy * 0.15 / dt * 16;
  dragCam = { x: e.clientX, y: e.clientY, t: performance.now() }; poserCam();
}, true);
scene.addEventListener("pointerup", () => {
  if (!dragCam) return; dragCam = null;
  const inertie = () => {
    if (dragCam || !cam.on || (Math.abs(cam.vx) < 0.02 && Math.abs(cam.vz) < 0.02)) return;
    cam.rz = Math.max(-40, Math.min(40, cam.rz + cam.vz)); cam.rx = Math.max(15, Math.min(62, cam.rx + cam.vx));
    cam.vx *= 0.92; cam.vz *= 0.92; poserCam(); requestAnimationFrame(inertie);
  };
  requestAnimationFrame(inertie);
}, true);
$("#vue3d").onclick = () => {
  cam.on = !cam.on; scene.classList.toggle("en3d", cam.on); $("#vue3d").classList.toggle("actif", cam.on); poserCam();
  $("#pro-info").textContent = cam.on ? "Vue 3D : glisse pour tourner. Repasse en 2D pour déplacer les joueurs." : "";
};

$$("[data-pro]").forEach(b => {
  b.classList.toggle("actif", !!PRO[b.dataset.pro]);
  b.onclick = () => { PRO[b.dataset.pro] = !PRO[b.dataset.pro]; ecrire("tf-pro", PRO); b.classList.toggle("actif", PRO[b.dataset.pro]); rendre(); };
});

// Positions affichées (séquence en lecture ou phase courante)
const posCourantes = cle => E[cle] ? (vueAnim ? vueAnim[cle] : E[cle].pos[E.phase]) : [];
const dist = (a, b) => Math.hypot((a[0] - b[0]) * M_X, (a[1] - b[1]) * M_Y);
function distSegment(p, a, b) {
  const ax = a[0] * M_X, ay = a[1] * M_Y, bx = b[0] * M_X, by = b[1] * M_Y, px = p[0] * M_X, py = p[1] * M_Y;
  const l2 = (bx - ax) ** 2 + (by - ay) ** 2; let t = l2 ? ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)), t };
}

function dessinerZones(g) {
  const moi = posCourantes("moi"), adv = posCourantes("adv");
  if (!adv.length) return null;
  const NX = 42, NY = 27, cw = W / NX, ch = H / NY;
  let nMoi = 0;
  for (let j = 0; j < NY; j++) {
    let debut = 0, prec = null;
    const fermer = (i) => { if (prec !== null) el("rect", { x: debut * cw, y: j * ch, width: (i - debut) * cw + .5, height: ch + .5, fill: prec ? "#2448b8" : "#d9541e", "fill-opacity": .2 }, g); };
    for (let i = 0; i <= NX; i++) {
      let camp = null;
      if (i < NX) {
        const c = [(i + .5) / NX, (j + .5) / NY];
        const dm = Math.min(...moi.slice(1).map(p => dist(p, c))), da = Math.min(...adv.slice(1).map(p => dist(p, c)));
        camp = dm <= da; if (camp) nMoi++;
      }
      if (camp !== prec || i === NX) { fermer(i); debut = i; prec = camp; }
    }
  }
  return Math.round(nMoi / (NX * NY) * 100);
}

function dessinerLignes(g) {
  const ballon = vueAnim ? vueAnim.ballon : E.ballon[E.phase];
  // Équipe qui a le ballon : celle dont un joueur est le plus proche
  const eqs = ["moi", "adv"].filter(k => E[k]);
  let porteur = null;
  for (const k of eqs) posCourantes(k).forEach((p, i) => { const d = dist(p, ballon); if (!porteur || d < porteur.d) porteur = { k, i, d }; });
  if (!porteur) return null;
  const nous = posCourantes(porteur.k), eux = porteur.k === "moi" ? posCourantes("adv") : posCourantes("moi");
  const a = nous[porteur.i]; let libres = 0;
  nous.forEach((b, i) => {
    if (i === porteur.i || dist(a, b) > 45) return;
    const coupe = eux.some(p => { const s = distSegment(p, a, b); return s.d < 2.2 && s.t > 0.05 && s.t < 0.97; });
    if (!coupe) libres++;
    el("line", { x1: a[0] * W, y1: a[1] * H, x2: b[0] * W, y2: b[1] * H, stroke: coupe ? "#ff6b5c" : "#7dffa8", "stroke-width": coupe ? 2 : 3, "stroke-dasharray": coupe ? "4 6" : "", "stroke-opacity": .85, "stroke-linecap": "round" }, g);
  });
  el("circle", { cx: a[0] * W, cy: a[1] * H, r: 30, fill: "none", stroke: "#7dffa8", "stroke-width": 2, "stroke-opacity": .8 }, g);
  return { libres, equipe: porteur.k };
}

const rendreBase = rendre;
rendre = function () {
  rendreBase();
  if (!PRO.zones && !PRO.lignes) { $("#pro-info").textContent = cam.on ? $("#pro-info").textContent : ""; return; }
  const g = document.createElementNS(NS, "g"); g.setAttribute("class", "calque-pro"); g.style.pointerEvents = "none";
  // Sous les joueurs, au-dessus de la pelouse
  svg.insertBefore(g, svg.querySelector(".joueur"));
  const info = [];
  if (PRO.zones) { const p = dessinerZones(g); info.push(p === null ? "Zones : ajoute un adversaire" : `Contrôle de l'espace : ${p} % pour ${esc(E.moi.nom || "mon équipe")}`); }
  if (PRO.lignes) { const r = dessinerLignes(g); if (r) info.push(`${r.libres} ligne${r.libres > 1 ? "s" : ""} de passe libre${r.libres > 1 ? "s" : ""} pour ${r.equipe === "moi" ? "mon équipe" : "l'adversaire"}`); }
  if (!cam.on) $("#pro-info").textContent = info.join(" · ");
};

// ---------- Modèles prêts (repère : mon équipe attaque vers la droite) ----------
function transformer(pos, f) { return pos.map((p, i) => i === 0 ? p : f(p, i)); }
const MODELES = {
  pressing: { nom: "Pressing haut", phase: "def", f: p => [Math.min(0.9, 0.2 + p[0] * 1.55), 0.5 + (p[1] - 0.5) * 0.92], ballon: [0.86, 0.3], gardien: [0.16, 0.5] },
  median: { nom: "Bloc médian", phase: "def", f: p => [0.18 + p[0] * 0.95, 0.5 + (p[1] - 0.5) * 0.78], ballon: [0.62, 0.5] },
  bas: { nom: "Bloc bas", phase: "def", f: p => [0.08 + p[0] * 0.62, 0.5 + (p[1] - 0.5) * 0.7], ballon: [0.42, 0.25] },
  relance: { nom: "Relance courte à 3", phase: "off", fixe: [[0.04, 0.5], [0.12, 0.2], [0.1, 0.5], [0.12, 0.8], [0.3, 0.06], [0.24, 0.4], [0.32, 0.6], [0.3, 0.94], [0.5, 0.32], [0.55, 0.68], [0.68, 0.5]], ballon: [0.06, 0.5] },
  cornerOff: { nom: "Corner offensif", phase: "off", fixe: [[0.12, 0.5], [0.55, 0.3], [0.62, 0.7], [0.94, 0.44], [0.92, 0.58], [0.89, 0.4], [0.9, 0.52], [0.87, 0.64], [0.82, 0.32], [0.8, 0.62], [0.995, 0.005]], ballon: [0.995, 0.005],
    advFixe: [[0.99, 0.5], [0.97, 0.42], [0.97, 0.58], [0.93, 0.47], [0.93, 0.55], [0.9, 0.44], [0.9, 0.6], [0.95, 0.33], [0.85, 0.5], [0.83, 0.38], [0.68, 0.5]] },
  cornerDef: { nom: "Corner défensif", phase: "def", fixe: [[0.01, 0.5], [0.03, 0.42], [0.03, 0.58], [0.07, 0.47], [0.07, 0.55], [0.1, 0.44], [0.1, 0.6], [0.05, 0.33], [0.15, 0.5], [0.17, 0.38], [0.32, 0.5]], ballon: [0.005, 0.005],
    advFixe: [[0.7, 0.5], [0.45, 0.3], [0.38, 0.7], [0.06, 0.44], [0.08, 0.58], [0.11, 0.4], [0.1, 0.52], [0.13, 0.64], [0.18, 0.32], [0.2, 0.62], [0.005, 0.005]] },
};
$("#modele").onchange = e => {
  const m = MODELES[e.target.value]; e.target.value = ""; if (!m) return;
  E.phase = m.phase; majPhases();
  const n = E.moi.pos[m.phase].length;
  if (m.fixe && n === 11) E.moi.pos[m.phase] = m.fixe.map(p => p.slice());
  else if (m.f) {
    const base = positions(E.moi.sys, m.phase === "off");
    E.moi.pos[m.phase] = transformer(base, m.f);
    if (m.gardien) E.moi.pos[m.phase][0] = m.gardien.slice();
  }
  if (E.adv && m.advFixe && E.adv.pos[m.phase].length === 11) E.adv.pos[m.phase] = m.advFixe.map(p => p.slice());
  E.ballon[m.phase] = m.ballon.slice();
  sauver(); rendre();
  toast(m.nom, "Modèle appliqué à la phase « " + (m.phase === "def" ? "sans ballon" : "avec ballon") + " ». Ajuste les joueurs à la main.");
};
rendre();
