"use strict";
// ---------- Séquences animées et export vidéo ----------
// Une étape = instantané des positions (mes joueurs, adversaires, ballon) et des tracés de la phase affichée.
const S = () => (E.sequence = E.sequence || []);
const copie = o => JSON.parse(JSON.stringify(o));
function instantane() {
  return { moi: copie(E.moi.pos[E.phase]), adv: E.adv ? copie(E.adv.pos[E.phase]) : [], ballon: copie(E.ballon[E.phase]), traces: copie(E.traces[E.phase]) };
}
function appliquerEtape(et) {
  E.moi.pos[E.phase] = copie(et.moi);
  if (E.adv && et.adv.length === E.adv.pos[E.phase].length) E.adv.pos[E.phase] = copie(et.adv);
  E.ballon[E.phase] = copie(et.ballon); E.traces[E.phase] = copie(et.traces);
  sauver(); rendre();
}
function rendreEtapes() {
  $("#seq-etapes").innerHTML = S().map((_, i) => `<span class="seq-et"><button data-et="${i}" title="Revenir à cette étape">${i + 1}</button><button data-sup-et="${i}" aria-label="Supprimer l'étape ${i + 1}">×</button></span>`).join("")
    || `<span class="sous">Aucune étape. Place tes joueurs puis « + Étape ».</span>`;
  $("#seq-jouer").disabled = $("#seq-video").disabled = S().length < 2;
}
$("#seq-ajout").onclick = () => { S().push(instantane()); sauver(); rendreEtapes(); etatSeq(`Étape ${S().length} enregistrée. Déplace les joueurs pour la suivante.`); };
$("#seq-vider").onclick = () => { if (!S().length) return; E.sequence = []; sauver(); rendreEtapes(); etatSeq(""); };
$("#seq-etapes").onclick = e => {
  const a = e.target.closest("[data-et]"), s = e.target.closest("[data-sup-et]");
  if (a) appliquerEtape(S()[+a.dataset.et]);
  if (s) { S().splice(+s.dataset.supEt, 1); sauver(); rendreEtapes(); }
};
const etatSeq = t => $("#seq-etat").textContent = t;
const lisse = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const mix = (a, b, t) => a.map((p, i) => b[i] ? [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t] : p);
// Vue au temps t (en secondes) d'une séquence : transition puis courte pause sur chaque étape.
function vueAuTemps(seq, t, duree) {
  const pause = 0.45, bloc = duree + pause;
  if (t <= pause) return { ...copie(seq[0]) };
  const k = Math.min(seq.length - 2, Math.floor((t - pause) / bloc));
  const u = Math.min(1, ((t - pause) - k * bloc) / duree), a = seq[k], b = seq[k + 1], v = lisse(u);
  return { moi: mix(a.moi, b.moi, v), adv: mix(a.adv, b.adv, v), ballon: mix([a.ballon], [b.ballon], v)[0], traces: u > 0.85 ? b.traces : a.traces, etape: u > 0.5 ? k + 2 : k + 1 };
}
const dureeTotale = (seq, d) => 0.45 + (seq.length - 1) * (d + 0.45) + 0.6;
let lecture = null;
$("#seq-jouer").onclick = () => {
  if (lecture) { cancelAnimationFrame(lecture); lecture = null; vueAnim = null; rendre(); $("#seq-jouer").textContent = "▶ Lire"; return; }
  const seq = copie(S()), d = +$("#seq-vitesse").value, tot = dureeTotale(seq, d), t0 = performance.now();
  $("#seq-jouer").textContent = "■ Stop";
  const pas = now => {
    const t = (now - t0) / 1000;
    vueAnim = vueAuTemps(seq, Math.min(t, tot), d); rendre();
    if (t < tot) lecture = requestAnimationFrame(pas);
    else { lecture = null; vueAnim = null; appliquerEtape(seq[seq.length - 1]); $("#seq-jouer").textContent = "▶ Lire"; }
  };
  lecture = requestAnimationFrame(pas);
};

// Export : vidéo verticale 1080×1920, terrain tourné, titre et numéro d'étape.
function svgImage() {
  return new Promise(res => {
    const clone = svg.cloneNode(true); clone.setAttribute("width", 1110); clone.setAttribute("height", 740);
    clone.querySelectorAll(".joueur").forEach(g => g.setAttribute("transform", g.getAttribute("transform") + " rotate(90)")); // textes droits une fois le terrain tourné
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    const img = new Image(); img.onload = () => { URL.revokeObjectURL(url); res(img); }; img.src = url;
  });
}
function dessinerCadre(ctx, img, titre, sous, etape, total) {
  const Wc = 1080, Hc = 1920;
  ctx.fillStyle = "#16181a"; ctx.fillRect(0, 0, Wc, Hc);
  // terrain tourné de 90° : il occupe la largeur
  const ph = Wc - 120, pw = ph * 1110 / 740, haut = 240; // largeur affichée = hauteur d'origine
  ctx.save(); ctx.translate(Wc / 2, haut + pw / 2); ctx.rotate(-Math.PI / 2);
  ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph); ctx.restore();
  ctx.fillStyle = "#f1eee6"; ctx.textAlign = "left";
  ctx.font = "700 64px 'Barlow Condensed', sans-serif"; ctx.fillText(titre.toUpperCase().slice(0, 30), 60, 130);
  ctx.font = "500 36px 'Barlow', sans-serif"; ctx.fillStyle = "#9cc7a4"; ctx.fillText(sous.slice(0, 48), 60, 190);
  ctx.fillStyle = "#f1eee6"; ctx.font = "600 40px 'Barlow Condensed', sans-serif";
  ctx.fillText(`ÉTAPE ${etape} / ${total}`, 60, haut + pw + 80);
  ctx.fillStyle = "rgba(241,238,230,.5)"; ctx.font = "500 30px 'Barlow', sans-serif"; ctx.fillText("Carnet tactique", 60, Hc - 70);
}
$("#seq-video").onclick = async () => {
  if (S().length < 2 || lecture) return;
  const typeVideo = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!typeVideo) return etatSeq("Ce navigateur ne sait pas enregistrer de vidéo.");
  await document.fonts.ready;
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; const ctx = c.getContext("2d");
  const flux = c.captureStream(30), rec = new MediaRecorder(flux, { mimeType: typeVideo, videoBitsPerSecond: 8e6 }), morceaux = [];
  rec.ondataavailable = e => e.data.size && morceaux.push(e.data);
  const fini = new Promise(r => rec.onstop = r);
  const seq = copie(S()), d = +$("#seq-vitesse").value, tot = dureeTotale(seq, d) + 0.8;
  const titre = $("#seq-titre").value.trim() || "Plan de jeu", sous = `${E.moi.nom || "Mon équipe"}${E.adv ? " – " + E.adv.nom : ""}`;
  $("#seq-video").disabled = true; rec.start();
  const t0 = performance.now();
  for (let i = 0; ; i++) {
    const t = i / 30; if (t > tot) break;
    vueAnim = vueAuTemps(seq, Math.min(t, tot - 0.8), d); rendre();
    const img = await svgImage();
    dessinerCadre(ctx, img, titre, sous, vueAnim.etape || 1, seq.length);
    etatSeq(`Enregistrement… ${Math.round(t / tot * 100)} %`);
    const attente = t0 + t * 1000 - performance.now(); if (attente > 0) await new Promise(r => setTimeout(r, attente));
  }
  rec.stop(); await fini; vueAnim = null; rendre();
  const ext = typeVideo.includes("mp4") ? "mp4" : "webm";
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(morceaux, { type: typeVideo.split(";")[0] }));
  a.download = `${titre.replace(/\W+/g, "-").toLowerCase()}.${ext}`; a.click();
  $("#seq-video").disabled = false;
  etatSeq(`Vidéo enregistrée (${ext.toUpperCase()}, 1080×1920, ${Math.round(tot)} s) dans tes Téléchargements.${ext === "webm" ? " Le WebM passe sur Instagram via la plupart des applis de montage." : ""}`);
};
rendreEtapes();
