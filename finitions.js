"use strict";
// ---------- Finitions : frise du match en direct, score qui s'anime, clavier, accessibilité ----------
// Frise 0-90' avec buts, cartons et changements, placée sous le score
function frise(m) {
  const d = m.resume; if (!d || !d.keyEvents) return "";
  const ev = d.keyEvents.map(k => ({ t: typeEv((k.type || {}).text), min: parseInt(((k.clock || {}).displayValue || "0").replace(/\D.*$/, "")) || 0, dom: (k.team || {}).id === m[3], qui: (((k.participants || [])[0] || {}).athlete || {}).displayName || "" }))
    .filter(e => e.t && e.t !== "rate");
  if (!ev.length && m[7] === "pre") return "";
  const fin = Math.max(90, ...ev.map(e => e.min));
  const ecoule = m[7] === "post" ? fin : m[7] === "in" ? Math.min(fin, parseInt(m.direct) || 0) : 0;
  const ico = { but: "●", csc: "●", jaune: "▮", rouge: "▮", chgt: "⇅" };
  return `<div class="frise" role="img" aria-label="Frise du match : ${ev.filter(e => e.t === "but" || e.t === "csc").map(e => `but ${e.min}e ${e.qui}`).join(", ") || "aucun but"}">
    <div class="fr-piste"><i class="fr-ecoule" style="width:${ecoule / fin * 100}%"></i><i class="fr-mi" style="left:${45 / fin * 100}%"></i>
    ${ev.map(e => `<span class="fr-ev ${e.t} ${e.dom ? "haut" : "bas"}" style="left:${Math.min(100, e.min / fin * 100)}%" title="${e.min}' ${esc(LIB[e.t] || "")} ${esc(e.qui)}">${ico[e.t]}</span>`).join("")}</div>
    <div class="fr-leg"><span>0'</span><span>45'</span><span>${fin}'</span></div></div>`;
}
const scoresVus = new Map();
const chargerMatchFin = chargerMatch;
chargerMatch = async function (m) {
  await chargerMatchFin(m);
  if (matchOuvert !== m[0]) return;
  const tete = $("#fm-corps .fm-tete"); if (!tete) return;
  if (!$("#fm-corps .frise")) tete.insertAdjacentHTML("afterend", frise(m));
  // Le score s'anime quand il change pendant qu'on regarde
  const sc = `${m[5]}-${m[6]}`, av = scoresVus.get(m[0]);
  if (av && av !== sc) { const s = $("#fm-corps .fm-score strong"); if (s) s.classList.add("but-anim"); }
  scoresVus.set(m[0], sc);
  $("#fm-corps .fm-score").setAttribute("aria-live", "polite");
};

// Clavier sur le tableau : flèches pour déplacer le joueur sélectionné (Maj = plus vite), Échap pour désélectionner
document.addEventListener("keydown", e => {
  if (!$("#vue-tableau").classList.contains("actif") || !sel || e.target.closest("input,textarea,select")) return;
  const pas = e.shiftKey ? 0.03 : 0.008, d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
  if (e.key === "Escape") { sel = null; majJoueur(); rendre(); return; }
  if (!d || !E[sel.eq]) return;
  e.preventDefault();
  const p = E[sel.eq].pos[E.phase][sel.i];
  p[0] = Math.min(1.02, Math.max(-0.02, p[0] + d[0])); p[1] = Math.min(1.03, Math.max(-0.03, p[1] + d[1]));
  sauver(); rendre();
});
// Accessibilité : listes de matchs annoncées quand les scores changent, terrain décrit
$("#jour-liste").setAttribute("aria-live", "polite");
svg.setAttribute("role", "application");
svg.setAttribute("aria-roledescription", "tableau tactique");
svg.setAttribute("aria-label", "Terrain tactique. Clique un joueur pour le sélectionner, puis utilise les flèches du clavier pour le déplacer.");
