"use strict";
// ---------- Tableau : tracés courbes, fantômes, lien de partage, vidéo qui suit le ballon ----------
// 1) Outil « Courbe » : un tracé dont on tord le milieu avec la poignée
$("#outils [data-outil=passe]").insertAdjacentHTML("afterend", `<button data-outil="courbe" title="Course courbe : trace, puis tire la poignée du milieu pour la tordre">Courbe</button>`);
$("#outils [data-outil=courbe]").onclick = e => { outil = "courbe"; $$("#outils button").forEach(x => x.classList.toggle("actif", x === e.currentTarget)); rendre(); };
const ctrlDefaut = t => { const mx = (t.x1 + t.x2) / 2, my = (t.y1 + t.y2) / 2, dx = (t.x2 - t.x1) * W, dy = (t.y2 - t.y1) * H, l = Math.hypot(dx, dy) || 1; return [mx + (-dy / l) * 0.22 * l / W, my + (dx / l) * 0.22 * l / H]; };
const milieuCourbe = t => [0.25 * t.x1 + 0.5 * t.cx + 0.25 * t.x2, 0.25 * t.y1 + 0.5 * t.cy + 0.25 * t.y2];

// 2) Fantômes : la position de l'étape précédente en transparence
barrePro.querySelector(".groupe").insertAdjacentHTML("beforeend", `<button data-pro="fantomes" title="Montre où étaient les joueurs à l'étape précédente de la séquence">Fantômes</button>`);
$("[data-pro=fantomes]").classList.toggle("actif", !!PRO.fantomes);
$("[data-pro=fantomes]").onclick = e => { PRO.fantomes = !PRO.fantomes; ecrire("tf-pro", PRO); e.currentTarget.classList.toggle("actif", PRO.fantomes); rendre(); };

const rendrePro = rendre;
rendre = function () {
  rendrePro();
  const traces = vueAnim ? vueAnim.traces : E.traces[E.phase];
  traces.forEach((t, i) => {
    if (t.t !== "courbe") return;
    if (t.cx == null || t === enTrace) { const c = ctrlDefaut(t); t.cx = c[0]; t.cy = c[1]; }
    const vieux = svg.querySelector(`.trace[data-i="${i}"]`); if (!vieux) return;
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", `M${t.x1 * W},${t.y1 * H} Q${t.cx * W},${t.cy * H} ${t.x2 * W},${t.y2 * H}`);
    for (const [k, v] of Object.entries({ fill: "none", stroke: t.c, "stroke-width": 3.5, "stroke-linecap": "round", "marker-end": `url(#f${t.c.slice(1)})` })) p.setAttribute(k, v);
    p.classList.add("trace"); p.dataset.i = i; vieux.replaceWith(p);
    if (outil === "deplacer" && !vueAnim) {
      const m = milieuCourbe(t), h = document.createElementNS(NS, "circle");
      for (const [k, v] of Object.entries({ cx: m[0] * W, cy: m[1] * H, r: 9, fill: t.c, stroke: "#111", "stroke-width": 2, class: "poignee-courbe" })) h.setAttribute(k, v);
      h.dataset.i = i; svg.appendChild(h);
    }
  });
  if (PRO.fantomes && !vueAnim && typeof S === "function" && S().length) {
    const et = S()[S().length - 1], g = document.createElementNS(NS, "g"); g.setAttribute("class", "fantomes"); g.style.pointerEvents = "none";
    svg.insertBefore(g, svg.querySelector(".joueur"));
    for (const [cle, coul] of [["moi", "#7fb2ff"], ["adv", "#ff8a5c"]]) {
      const av = et[cle] || [], ap = E[cle] ? E[cle].pos[E.phase] : [];
      av.forEach((p, i) => {
        const q = ap[i]; if (!q) return;
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01) el("line", { x1: p[0] * W, y1: p[1] * H, x2: q[0] * W, y2: q[1] * H, stroke: coul, "stroke-width": 1.5, "stroke-dasharray": "3 5", opacity: .8 }, g);
        el("circle", { cx: p[0] * W, cy: p[1] * H, r: 19, fill: coul, "fill-opacity": .18, stroke: coul, "stroke-width": 1.5, "stroke-dasharray": "4 4" }, g);
      });
    }
  }
};
// Glisser la poignée d'une courbe (avant les gestes du tableau)
let poignee = null;
svg.addEventListener("pointerdown", e => {
  const h = e.target.closest(".poignee-courbe"); if (!h) return;
  e.stopImmediatePropagation(); poignee = +h.dataset.i; svg.setPointerCapture(e.pointerId);
}, true);
svg.addEventListener("pointermove", e => {
  if (poignee === null) return; e.stopImmediatePropagation();
  const t = E.traces[E.phase][poignee]; if (!t) return;
  const [x, y] = pt(e); // le milieu de la courbe suit le doigt
  t.cx = 2 * x - 0.5 * (t.x1 + t.x2); t.cy = 2 * y - 0.5 * (t.y1 + t.y2); rendre();
}, true);
svg.addEventListener("pointerup", e => { if (poignee === null) return; e.stopImmediatePropagation(); poignee = null; sauver(); }, true);

// 3) Partager un plan par lien (tout tient dans l'adresse, pas besoin de compte)
const b64url = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64url = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function compresser(txt) { const s = new Blob([txt]).stream().pipeThrough(new CompressionStream("deflate-raw")); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function decompresser(u8) { const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw")); return await new Response(s).text(); }
const arrondir = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === "number" ? Math.round(v * 1000) / 1000 : v));
async function lienPlan() {
  const plan = arrondir({ v: 1, moi: E.moi, adv: E.adv, monEq: E.monEq, advEq: E.advEq, phase: E.phase, ballon: E.ballon, traces: E.traces, notes: E.notes, sequence: E.sequence || [] });
  const u8 = await compresser(JSON.stringify(plan));
  let s = ""; for (let i = 0; i < u8.length; i += 8000) s += String.fromCharCode(...u8.subarray(i, i + 8000));
  return location.origin + location.pathname + "#plan=" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
$("#export").insertAdjacentHTML("afterend", `<button id="lien-plan" title="Crée un lien qui ouvre ce plan chez n'importe qui">Lien à partager</button>`);
$("#lien-plan").onclick = async () => {
  const url = await lienPlan();
  if (navigator.share && matchMedia("(max-width: 760px)").matches) { try { await navigator.share({ title: "Plan tactique", url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); toast("Lien copié", "Colle-le dans WhatsApp : il ouvre ce plan (joueurs, tracés, séquence) chez la personne."); }
  catch { prompt("Copie ce lien :", url); }
};
async function ouvrirPlanDuLien() {
  const m = location.hash.match(/^#plan=([\w-]+)/); if (!m) return;
  try {
    const p = JSON.parse(await decompresser(deB64url(m[1])));
    if (!p.moi) throw 0;
    Object.assign(E, { moi: p.moi, adv: p.adv, monEq: p.monEq || "", advEq: p.advEq || "", phase: p.phase || "def", ballon: p.ballon, traces: p.traces, notes: p.notes || "", sequence: p.sequence || [] });
    sauver(); panneau(); majPhases(); rendre(); if (typeof rendreEtapes === "function") rendreEtapes();
    history.replaceState(null, "", "#tableau"); aller("tableau");
    toast("Plan reçu", `${p.moi.nom || "Plan"}${p.adv ? " – " + p.adv.nom : ""} est ouvert sur le tableau.`);
  } catch { toast("Lien illisible", "Ce lien de plan est incomplet ou abîmé."); }
}
ouvrirPlanDuLien();
addEventListener("hashchange", ouvrirPlanDuLien);

// 4) Vidéo : option caméra qui suit le ballon (zoom doux), aux couleurs de la marque
$("#seq-video").insertAdjacentHTML("beforebegin", `<label class="sous case"><input type="checkbox" id="seq-suivre"> Caméra qui suit le ballon</label>`);
const cam2 = { x: 0, y: 0, z: 1 };
dessinerCadre = function (ctx, img, titre, sous, etape, total) {
  const Wc = 1080, Hc = 1920, ph = Wc - 120, pw = ph * 1110 / 740, haut = 300;
  ctx.fillStyle = "#0f0f0f"; ctx.fillRect(0, 0, Wc, Hc);
  ctx.save(); ctx.translate(Wc / 2, haut + pw / 2); ctx.rotate(-Math.PI / 2);
  ctx.beginPath(); ctx.rect(-pw / 2, -ph / 2, pw, ph); ctx.clip();
  const suivre = $("#seq-suivre").checked && vueAnim && vueAnim.ballon;
  const zc = suivre ? 1.7 : 1;
  let tx = 0, ty = 0;
  if (suivre) {
    const b = vueAnim.ballon, dx = (b[0] * W + 30) / 1110 * pw - pw / 2, dy = (b[1] * H + 30) / 740 * ph - ph / 2;
    const mx = pw / 2 * (1 - 1 / zc), my = ph / 2 * (1 - 1 / zc);
    tx = Math.max(-mx, Math.min(mx, dx)); ty = Math.max(-my, Math.min(my, dy));
  }
  cam2.z += (zc - cam2.z) * 0.12; cam2.x += (tx - cam2.x) * 0.12; cam2.y += (ty - cam2.y) * 0.12;
  ctx.scale(cam2.z, cam2.z); ctx.translate(-cam2.x, -cam2.y);
  ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph); ctx.restore();
  ctx.textAlign = "left"; ctx.fillStyle = "#c8b68e"; ctx.fillRect(60, 92, 80, 2);
  ctx.font = "500 76px 'Bodoni Moda', serif"; ctx.fillStyle = "#f1ebde"; ctx.fillText(titre.slice(0, 26), 60, 190);
  ctx.font = "italic 500 40px 'Bodoni Moda', serif"; ctx.fillStyle = "#c8b68e"; ctx.fillText(sous.slice(0, 44), 60, 250);
  ctx.fillStyle = "#f1ebde"; ctx.font = "500 34px Barlow, sans-serif";
  ctx.fillText(`Étape ${etape} / ${total}`, 60, haut + pw + 80);
  ctx.font = "500 34px 'Bodoni Moda', serif"; ctx.fillText("CARNET", 60, Hc - 96);
  const lw = ctx.measureText("CARNET").width; ctx.fillRect(60, Hc - 84, lw, 1.5);
  ctx.font = "italic 500 24px 'Bodoni Moda', serif"; ctx.fillText("tactique", 60 + (lw - ctx.measureText("tactique").width) / 2, Hc - 54);
};
rendre();
