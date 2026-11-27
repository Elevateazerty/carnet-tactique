"use strict";
// ---------- Joueur du jour : un joueur à trouver par jour, 8 essais ----------
const PAYS_FR = { "France": "France", "Spain": "Espagne", "England": "Angleterre", "Germany": "Allemagne", "Italy": "Italie", "Portugal": "Portugal", "Brazil": "Brésil", "Argentina": "Argentine", "Netherlands": "Pays-Bas", "Belgium": "Belgique", "Morocco": "Maroc", "Senegal": "Sénégal", "Ivory Coast": "Côte d'Ivoire", "Côte d'Ivoire": "Côte d'Ivoire", "Algeria": "Algérie", "Croatia": "Croatie", "Denmark": "Danemark", "Norway": "Norvège", "Sweden": "Suède", "Switzerland": "Suisse", "Austria": "Autriche", "Poland": "Pologne", "Scotland": "Écosse", "Wales": "Pays de Galles", "Ireland": "Irlande", "Republic of Ireland": "Irlande", "Northern Ireland": "Irlande du Nord", "United States": "États-Unis", "USA": "États-Unis", "Uruguay": "Uruguay", "Colombia": "Colombie", "Mexico": "Mexique", "Japan": "Japon", "South Korea": "Corée du Sud", "Korea Republic": "Corée du Sud", "Nigeria": "Nigeria", "Ghana": "Ghana", "Cameroon": "Cameroun", "Mali": "Mali", "Guinea": "Guinée", "Serbia": "Serbie", "Turkey": "Turquie", "Türkiye": "Turquie", "Ukraine": "Ukraine", "Georgia": "Géorgie", "Ecuador": "Équateur", "Czechia": "Tchéquie", "Czech Republic": "Tchéquie", "Greece": "Grèce", "Tunisia": "Tunisie", "Egypt": "Égypte", "DR Congo": "RD Congo", "Congo DR": "RD Congo", "Canada": "Canada", "Australia": "Australie", "Paraguay": "Paraguay", "Chile": "Chili", "Venezuela": "Venezuela", "Slovenia": "Slovénie", "Slovakia": "Slovaquie", "Hungary": "Hongrie", "Romania": "Roumanie", "Albania": "Albanie", "Kosovo": "Kosovo", "Bosnia and Herzegovina": "Bosnie-Herzégovine", "Bosnia-Herzegovina": "Bosnie-Herzégovine", "Finland": "Finlande", "Iceland": "Islande", "Gabon": "Gabon", "Burkina Faso": "Burkina Faso", "Gambia": "Gambie", "The Gambia": "Gambie", "Angola": "Angola", "Cape Verde": "Cap-Vert", "Cape Verde Islands": "Cap-Vert", "Jamaica": "Jamaïque", "Russia": "Russie", "Israel": "Israël", "Iran": "Iran", "Uzbekistan": "Ouzbékistan", "Peru": "Pérou", "North Macedonia": "Macédoine du Nord", "Montenegro": "Monténégro", "Luxembourg": "Luxembourg", "Haiti": "Haïti", "Togo": "Togo", "Benin": "Bénin", "Zambia": "Zambie", "Zimbabwe": "Zimbabwe", "Comoros": "Comores", "Madagascar": "Madagascar", "Equatorial Guinea": "Guinée équatoriale", "Guinea-Bissau": "Guinée-Bissau", "Mauritania": "Mauritanie", "Sierra Leone": "Sierra Leone", "Congo": "Congo", "Central African Republic": "Centrafrique", "Kenya": "Kenya", "Costa Rica": "Costa Rica", "Honduras": "Honduras", "Panama": "Panama", "New Zealand": "Nouvelle-Zélande", "Armenia": "Arménie", "Cyprus": "Chypre", "Lithuania": "Lituanie", "Latvia": "Lettonie", "Estonia": "Estonie", "Bulgaria": "Bulgarie", "Belarus": "Biélorussie", "Azerbaijan": "Azerbaïdjan", "China PR": "Chine", "China": "Chine", "Saudi Arabia": "Arabie saoudite", "Qatar": "Qatar", "Libya": "Libye", "Suriname": "Suriname", "Curaçao": "Curaçao", "Mozambique": "Mozambique", "South Africa": "Afrique du Sud", "Tanzania": "Tanzanie", "Uganda": "Ouganda", "Sudan": "Soudan", "Moldova": "Moldavie", "Faroe Islands": "Îles Féroé", "Malta": "Malte" };
const paysFr = p => PAYS_FR[p] || p || "?";
const POSTE_J = { G: "Gardien", D: "Défenseur", M: "Milieu", F: "Attaquant" };
let POOL = null;
function pool() {
  if (POOL) return POOL;
  const out = [], vus = new Set();
  for (const eq of LISTE_EQ) {
    if (estCoupe(eq.champ) || !eq.effectif) continue;
    const reguliers = new Set((eq.titulaires || []).slice(0, 11).map(t => t[0]));
    for (const p of eq.effectif) {
      if (!reguliers.has(p[1]) || vus.has(p[1])) continue;
      vus.add(p[1]);
      out.push({ nom: p[1], num: +p[0] || null, poste: (p[2] || "F")[0], pays: paysFr(p[3]), age: p[4] || null, eq: eq.id, club: eq.affiche, champ: eq.champ });
    }
  }
  return POOL = out.sort((a, b) => a.nom.localeCompare(b.nom));
}
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function joueurDuJour() {
  const cle = "tf-jdj-" + AUJ, mem = lire(cle, null), P = pool();
  if (mem && mem.cible) { const c = P.find(p => p.nom === mem.cible); if (c) return { cible: c, essais: mem.essais || [], cle }; }
  const c = P[hash("joueur-du-jour-" + AUJ) % P.length];
  return { cible: c, essais: [], cle };
}
const MAX_ESSAIS = 8;
function comparer(g, c) {
  const num = (a, b, tol) => a == null || b == null ? ["gris", "?"] : a === b ? ["vert", ""] : [Math.abs(a - b) <= tol ? "jaune" : "gris", b > a ? "↑" : "↓"];
  return [
    ["Club", g.club, g.eq === c.eq ? "vert" : "gris", ""],
    ["Champ.", COMPS[g.champ].nom, g.champ === c.champ ? "vert" : "gris", ""],
    ["Poste", POSTE_J[g.poste] || g.poste, g.poste === c.poste ? "vert" : "gris", ""],
    ["Pays", g.pays, g.pays === c.pays ? "vert" : "gris", ""],
    ["Âge", g.age ?? "?", ...num(g.age, c.age, 2)],
    ["N°", g.num ?? "?", ...num(g.num, c.num, 3)],
  ];
}
function jeuJdj(z, libre) {
  const P = pool();
  let partie = libre ? { cible: P[Math.floor(Math.random() * P.length)], essais: [], cle: null } : joueurDuJour();
  const stats = lire("tf-jdj-stats", { jouees: 0, gagnees: 0, serie: 0, dernier: "" });
  function fini() { const e = partie.essais; return e.includes(partie.cible.nom) || e.length >= MAX_ESSAIS; }
  function enregistrer() {
    if (partie.cle) ecrire(partie.cle, { cible: partie.cible.nom, essais: partie.essais });
    if (!libre && fini() && stats.dernier !== AUJ) {
      const g = partie.essais.includes(partie.cible.nom);
      const hier = jourParis(new Date(Date.now() - 864e5).toISOString());
      stats.jouees++; if (g) { stats.gagnees++; stats.serie = stats.dernier === hier && stats.serieOk ? stats.serie + 1 : 1; stats.serieOk = true; } else { stats.serie = 0; stats.serieOk = false; }
      stats.dernier = AUJ; ecrire("tf-jdj-stats", stats);
    }
  }
  function partage() {
    const g = partie.essais.includes(partie.cible.nom);
    const lignes = partie.essais.map(n => comparer(P.find(p => p.nom === n), partie.cible).map(x => ({ vert: "🟩", jaune: "🟨", gris: "⬜" })[x[2]]).join(""));
    return `Joueur du jour ${new Date().toLocaleDateString("fr-FR")} – ${g ? partie.essais.length : "X"}/${MAX_ESSAIS}\n${lignes.join("\n")}\nCarnet tactique`;
  }
  function rendreJ() {
    const c = partie.cible, f = fini(), g = partie.essais.includes(c.nom);
    z.innerHTML = `<div class="partie jdj">
      <div class="haut"><button id="q-quit">← Jeux</button><span>${libre ? "Partie libre" : "Joueur du jour · " + new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</span><span class="grand">${partie.essais.length}/${MAX_ESSAIS}</span></div>
      <p class="sous">Un titulaire régulier de Ligue 1, Premier League, Liga ou Serie A. Vert = identique, jaune = proche (âge ±2, numéro ±3), la flèche indique s'il faut monter ou descendre.</p>
      ${f ? "" : `<div class="saisie"><input id="q-rep" list="jdj-liste" placeholder="Tape un nom de joueur…" autocomplete="off"><button class="principal" id="q-ok">Essayer</button></div><datalist id="jdj-liste">${P.map(p => `<option value="${esc(p.nom)}">${esc(p.club)}</option>`).join("")}</datalist><div class="retour ko" id="q-ret"></div>`}
      <div class="jdj-grille"><div class="jdj-tete"><span>Joueur</span>${["Club", "Champ.", "Poste", "Pays", "Âge", "N°"].map(t => `<span>${t}</span>`).join("")}</div>
        ${partie.essais.slice().reverse().map(n => { const p = P.find(x => x.nom === n); return `<div class="jdj-ligne"><span class="jdj-nom">${esc(n)}</span>${comparer(p, c).map(([, v, coul, fl]) => `<span class="cell ${coul}">${esc(v)}${fl ? ` <b>${fl}</b>` : ""}</span>`).join("")}</div>`; }).join("")}
      </div>
      ${f ? `<div class="jdj-fin"><p class="question">${g ? `Trouvé en <b>${partie.essais.length}</b> essai${partie.essais.length > 1 ? "s" : ""} !` : `Perdu. C'était <b>${esc(c.nom)}</b>.`}</p>
        <p class="sous">${esc(c.nom)} · ${esc(c.club)} · ${POSTE_J[c.poste]} · ${esc(c.pays)}${c.age ? " · " + c.age + " ans" : ""}${c.num ? " · n°" + c.num : ""}</p>
        ${libre ? "" : `<p class="sous">Série : ${stats.serie} · ${stats.gagnees}/${stats.jouees} réussis. Nouveau joueur demain.</p>`}
        <div class="ligne"><button class="principal" id="jdj-partager">Copier mon résultat</button><button id="jdj-libre">Partie libre</button><button data-fiche-j="${c.eq}">Voir ${esc(c.club)}</button></div></div>` : ""}
    </div>`;
    $("#q-quit").onclick = retourMenu;
    const inp = $("#q-rep");
    if (inp) {
      inp.focus();
      const essayer = () => {
        const v = norm(inp.value); if (!v) return;
        const p = P.find(x => norm(x.nom) === v) || (P.filter(x => norm(x.nom).includes(v)).length === 1 ? P.find(x => norm(x.nom).includes(v)) : null);
        if (!p) { $("#q-ret").textContent = "Choisis un joueur dans la liste proposée."; return; }
        if (partie.essais.includes(p.nom)) { $("#q-ret").textContent = "Déjà essayé."; return; }
        partie.essais.push(p.nom); enregistrer(); rendreJ();
      };
      $("#q-ok").onclick = essayer; inp.onkeydown = e => e.key === "Enter" && essayer();
    }
    const bp = $("#jdj-partager"); if (bp) bp.onclick = async () => { try { await navigator.clipboard.writeText(partage()); bp.textContent = "Copié ✓"; } catch { bp.textContent = "Copie impossible"; } };
    const bl = $("#jdj-libre"); if (bl) bl.onclick = () => jeuJdj(z, true);
    const bf = z.querySelector("[data-fiche-j]"); if (bf) bf.onclick = () => ouvrirEquipe(bf.dataset.ficheJ);
  }
  rendreJ();
}
// Carte dans le menu des jeux
$(".jeux").insertAdjacentHTML("afterbegin", `<article class="jeu jeu-une">
  <span class="ligue-tag">Chaque jour</span><h3>Joueur du jour</h3>
  <p>Un titulaire des grands championnats à deviner en 8 essais, avec des indices sur son club, son poste, son pays, son âge et son numéro.</p>
  <div class="niveaux"><button class="principal" id="jdj-go">Jouer</button><button id="jdj-libre-menu">Partie libre</button></div>
</article>`);
const ouvrirJdj = libre => { $("#quiz-menu").hidden = true; const z = $("#quiz-jeu"); z.hidden = false; jeuJdj(z, libre); };
$("#jdj-go").onclick = () => ouvrirJdj(false);
$("#jdj-libre-menu").onclick = () => ouvrirJdj(true);
