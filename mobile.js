"use strict";
// ---------- Navigation au pouce (téléphone) : barre du bas, feuille « Plus », matchs façon appli de scores ----------
const ICO = {
  accueil: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  calendrier: '<circle cx="12" cy="12" r="8"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3M9.5 9.5l5 5M14.5 9.5l-5 5"/>',
  tableau: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.6"/><path d="M3 9.5h2.5v5H3M21 9.5h-2.5v5H21"/>',
  equipes: '<path d="M12 3 19 5.5V11c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V5.5z"/>',
  plus: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
};
const svgIco = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
const barre = document.createElement("nav"); barre.className = "barre-bas"; barre.setAttribute("aria-label", "Navigation principale");
barre.innerHTML = [["accueil", "Accueil"], ["calendrier", "Matchs"], ["tableau", "Tableau"], ["equipes", "Équipes"], ["plus", "Plus"]]
  .map(([k, l]) => `<button data-bas="${k}">${svgIco(k)}<span>${l}</span></button>`).join("");
document.body.appendChild(barre);
const feuille = document.createElement("div"); feuille.className = "feuille"; feuille.hidden = true;
feuille.innerHTML = `<div class="feuille-fond" data-fermer-f></div><div class="feuille-corps" role="dialog" aria-label="Plus">
  <div class="poignee"></div>
  <button data-aller-f="quiz">Jeux<span>Joueur du jour, quiz, compo mystère</span></button>
  <button data-aller-f="dossier">Dossier adversaire<span>Analyse complète avant un match</span></button>
  <button data-aller-f="club">Mon club amateur<span>Effectif, convocations, matchs</span></button>
  <button data-theme-f>Mode sombre / clair<span>Change l'apparence</span></button>
</div>`;
document.body.appendChild(feuille);
const ouvrirFeuille = v => { feuille.hidden = !v; document.body.classList.toggle("sans-defil", v); };
feuille.addEventListener("click", e => {
  if (e.target.closest("[data-fermer-f]")) return ouvrirFeuille(false);
  const a = e.target.closest("[data-aller-f]"); if (a) { ouvrirFeuille(false); return aller(a.dataset.allerF); }
  if (e.target.closest("[data-theme-f]")) { $("#theme-btn").click(); ouvrirFeuille(false); }
});
barre.addEventListener("click", e => {
  const b = e.target.closest("[data-bas]"); if (!b) return;
  if (b.dataset.bas === "plus") return ouvrirFeuille(feuille.hidden);
  if (b.dataset.bas === "equipes") fermerEquipe();
  aller(b.dataset.bas);
});
const allerAvantMobile = aller;
aller = function (vue) {
  allerAvantMobile(vue);
  const k = ["accueil", "calendrier", "tableau", "equipes"].includes(vue) ? vue : "plus";
  $$(".barre-bas button").forEach(b => b.classList.toggle("actif", b.dataset.bas === k));
};
$$(".barre-bas button").forEach(b => b.classList.toggle("actif", b.dataset.bas === (($(".vue.actif") || {}).id || "").replace("vue-", "")));

// ---------- Matchs (téléphone) : bande des jours, direct, liste compacte, glisser pour changer de jour ----------
const mobile = () => matchMedia("(max-width: 760px)").matches;
let seulDirect = false;
const bande = document.createElement("div"); bande.className = "bande-jours"; bande.id = "bande-jours";
$("#vue-calendrier .cal").before(bande);
const JOURS = [...PAR_JOUR.keys()].sort();
function libJour(j) {
  if (j === AUJ) return ["Auj.", ""];
  const d = new Date(j + "T12:00:00"), dem = new Date(new Date(AUJ + "T12:00:00").getTime() + 864e5).toLocaleDateString("sv-SE"), hier = new Date(new Date(AUJ + "T12:00:00").getTime() - 864e5).toLocaleDateString("sv-SE");
  if (j === dem) return ["Dem.", ""]; if (j === hier) return ["Hier", ""];
  return [d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""), d.getDate() + " " + d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")];
}
function rendreBande() {
  const i = Math.max(0, JOURS.indexOf(jourSel) === -1 ? JOURS.findIndex(j => j >= jourSel) : JOURS.indexOf(jourSel));
  const l = JOURS.slice(Math.max(0, i - 15), i + 16);
  const live = MATCHS.some(m => m[7] === "in");
  bande.innerHTML = `<button class="bj-direct ${seulDirect ? "actif" : ""}" data-direct>${live ? '<i class="pt"></i>' : ""}Direct</button>` +
    l.map(j => { const [a, b] = libJour(j), n = (PAR_JOUR.get(j) || []).filter(filtreMatch).length; return `<button class="bj ${j === jourSel ? "actif" : ""} ${j === AUJ ? "auj" : ""}" data-bj="${j}" ${n ? "" : "disabled"}><b>${a}</b><span>${b || "&nbsp;"}</span></button>`; }).join("") +
    `<button class="bj-cal" data-moisb aria-label="Ouvrir le mois">${svgIco("calendrier").replace('width="24" height="24"', 'width="20" height="20"')}</button>`;
  const a = bande.querySelector(".bj.actif"); if (a) a.scrollIntoView({ inline: "center", block: "nearest" });
}
bande.addEventListener("click", e => {
  const b = e.target.closest("[data-bj]"); if (b) { seulDirect = false; jourSel = b.dataset.bj; moisSel = jourSel.slice(0, 7); rendreMois(); afficherJour(); return; }
  if (e.target.closest("[data-direct]")) { seulDirect = !seulDirect; if (seulDirect) jourSel = AUJ; afficherJour(); return; }
  if (e.target.closest("[data-moisb]")) $("#vue-calendrier").classList.toggle("mois-ouvert");
});
const afficherJourBureau = afficherJour;
afficherJour = function (sansMaj) {
  if (!mobile()) { afficherJourBureau(); return; }
  $("#jour-titre").textContent = seulDirect ? "En direct" : dateLongue(jourSel).replace(/^./, c => c.toUpperCase());
  let ms = seulDirect ? MATCHS.filter(m => m[7] === "in" && filtreMatch(m)) : (PAR_JOUR.get(jourSel) || []).filter(filtreMatch);
  ms = ms.slice().sort((a, b) => (b[7] === "in") - (a[7] === "in") || Object.keys(COMPS).indexOf(a[1]) - Object.keys(COMPS).indexOf(b[1]) || a[2].localeCompare(b[2]));
  const g = {}; ms.forEach(m => (g[m[1]] = g[m[1]] || []).push(m));
  const favs = ms.filter(m => FAV.has(m[3]) || FAV.has(m[4]));
  $("#jour-liste").innerHTML = ms.length ? (favs.length ? `<h4 class="grp" style="--cc:#f2c300">★ Mes clubs</h4>${favs.map(ligneMatchCompacte).join("")}` : "") +
    Object.entries(g).map(([k, l]) => `<h4 class="grp" style="--cc:${COMPS[k].coul}">${COMPS[k].nom}<span>${l.length}</span></h4>${l.map(ligneMatchCompacte).join("")}`).join("")
    : `<p class="vide-liste">${seulDirect ? "Aucun match en direct pour l'instant." : "Aucun match ce jour-là."}</p>`;
  rendreBande();
  if (!sansMaj && (seulDirect || Math.abs(new Date(jourSel) - new Date(AUJ)) / 864e5 <= 1)) rafraichir(seulDirect ? AUJ : jourSel).then(() => { if (mobile() && $("#vue-calendrier").classList.contains("actif")) { const av = $$("#jour-liste .lmc").map(b => b.dataset.score); afficherJour(true); $$("#jour-liste .lmc").forEach((b, i) => { if (av[i] && av[i] !== b.dataset.score) b.classList.add("flash"); }); } });
};
// Glisser à gauche / à droite sur la liste = jour suivant / précédent
let tx = null;
$("#jour-liste").addEventListener("touchstart", e => { tx = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
$("#jour-liste").addEventListener("touchend", e => {
  if (!tx || !mobile() || seulDirect) return; const dx = e.changedTouches[0].clientX - tx[0], dy = e.changedTouches[0].clientY - tx[1]; tx = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
  const l = JOURS.filter(j => (PAR_JOUR.get(j) || []).some(filtreMatch)), i = l.indexOf(jourSel);
  const n = dx < 0 ? l.find(j => j > jourSel) : [...l].reverse().find(j => j < jourSel);
  if (n) { jourSel = n; moisSel = n.slice(0, 7); rendreMois(); afficherJour(); $("#jour-liste").animate([{ transform: `translateX(${dx < 0 ? 40 : -40}px)`, opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "ease-out" }); }
}, { passive: true });
$("#cal-grille").addEventListener("click", () => { if (mobile()) $("#vue-calendrier").classList.remove("mois-ouvert"); });
matchMedia("(max-width: 760px)").addEventListener("change", () => { if ($("#vue-calendrier").classList.contains("actif")) afficherJour(); });
if ($("#vue-calendrier").classList.contains("actif")) afficherJour();
