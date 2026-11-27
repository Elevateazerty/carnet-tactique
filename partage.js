"use strict";
// ---------- Cartes à partager (image 1080×1350) ----------
const chargerImg = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
function couper(x, txt, larg) {
  const mots = String(txt).split(" "), out = []; let l = "";
  for (const m of mots) { const t = l ? l + " " + m : m; if (x.measureText(t).width > larg && l) { out.push(l); l = m; } else l = t; }
  if (l) out.push(l); return out;
}
async function partagerCarte({ sur = "", titre = "", grand = "", lignes = [], logos = [] }) {
  await document.fonts.ready;
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
  const x = c.getContext("2d");
  x.fillStyle = "#0f0f0f"; x.fillRect(0, 0, 1080, 1350);
  // Terrain en filigrane
  x.strokeStyle = "rgba(241,235,222,.09)"; x.lineWidth = 4;
  x.strokeRect(90, 760, 900, 520); x.beginPath(); x.moveTo(540, 760); x.lineTo(540, 1280); x.stroke();
  x.beginPath(); x.arc(540, 1020, 95, 0, Math.PI * 2); x.stroke();
  x.strokeRect(90, 900, 130, 240); x.strokeRect(860, 900, 130, 240);
  x.fillStyle = "#c8b68e"; x.fillRect(90, 112, 90, 2);
  x.font = "500 28px Barlow, sans-serif"; x.fillStyle = "#c8b68e"; if (x.letterSpacing !== undefined) x.letterSpacing = "6px"; x.fillText(sur.toUpperCase(), 90, 180); if (x.letterSpacing !== undefined) x.letterSpacing = "0px";
  x.font = "500 96px 'Bodoni Moda', serif"; x.fillStyle = "#f1ebde";
  let y = 300; for (const l of couper(x, titre, 900)) { x.fillText(l, 90, y); y += 100; }
  const imgs = (await Promise.all(logos.map(chargerImg))).filter(Boolean);
  if (imgs.length) { y += 20; imgs.forEach((im, i) => x.drawImage(im, 90 + i * 170, y, 140, 140)); y += 180; }
  x.font = "italic 500 62px 'Bodoni Moda', serif"; x.fillStyle = "#c8b68e";
  for (const l of couper(x, grand, 900)) { x.fillText(l, 90, y + 40); y += 70; }
  x.font = "500 36px Barlow, sans-serif"; x.fillStyle = "#d9d4c6"; y += 40;
  for (const ligne of lignes) for (const l of couper(x, ligne, 900)) { x.fillText(l, 90, y); y += 50; }
  x.fillStyle = "#f1ebde"; x.font = "500 36px 'Bodoni Moda', serif"; x.fillText("CARNET", 90, 1276);
  const lw = x.measureText("CARNET").width; x.fillRect(90, 1288, lw, 1.5);
  x.font = "italic 500 26px 'Bodoni Moda', serif"; const tw = x.measureText("tactique").width; x.fillText("tactique", 90 + (lw - tw) / 2, 1318);
  let blob;
  try { blob = await new Promise(ok => c.toBlob(ok, "image/png")); } catch { blob = null; }
  if (!blob) { // logo d'un autre site sans CORS : on refait sans logos
    if (logos.length) return partagerCarte({ sur, titre, grand, lignes, logos: [] });
    return toast("Partage", "Impossible de créer l'image.");
  }
  const fichier = new File([blob], "carnet-tactique.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier], title: titre }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "carnet-tactique.png"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("Image prête", "Elle est dans tes téléchargements, prête à envoyer.");
}
