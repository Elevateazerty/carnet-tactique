"use strict";
// ---------- Résumés de matchs (événements + stats), en cache ----------
const RESUMES = lire("tf-resumes", {});
const minuteDe = s => parseInt(String(s || "").replace(/'.*$/, ""), 10) || 0;
async function resumeMatch(m) {
  if (m[9] === "tsdb") return null; // Ligue 3 : pas de détail de match disponible
  if (RESUMES[m[0]]) return RESUMES[m[0]];
  try {
    const d = await (await fetch(`${API_ESPN}/${m[9]}/summary?event=${m[0]}`)).json();
    const r = {
      e: (d.keyEvents || []).map(k => [typeEv((k.type || {}).text), (k.type || {}).text || "", minuteDe((k.clock || {}).displayValue), (k.team || {}).id || "", ...(k.participants || []).map(p => (p.athlete || {}).displayName || "")]).filter(x => x[0]),
      s: Object.fromEntries(((d.boxscore || {}).teams || []).map(t => [t.team.id, Object.fromEntries((t.statistics || []).map(x => [x.name, +x.displayValue]))])),
    };
    if (d.rosters) COMPOS[m[0]] = Object.fromEntries(d.rosters.map(ro => [ro.team.id, { f: ro.formation || "", xi: (ro.roster || []).filter(p => p.starter).map(p => [p.athlete.displayName, p.jersey || "", (p.position || {}).abbreviation || "", +p.formationPlace || 0]) }]));
    RESUMES[m[0]] = r;
    return r;
  } catch { return null; }
}
function sauverResumes() {
  const cles = Object.keys(RESUMES); if (cles.length > 900) cles.slice(0, cles.length - 900).forEach(k => delete RESUMES[k]);
  ecrire("tf-resumes", RESUMES);
}
async function resumesEquipe(id, maj) {
  const ms = MATCHS.filter(m => (m[3] === id || m[4] === id) && m[7] === "post");
  const out = [];
  for (let i = 0; i < ms.length; i += 6) {
    const lot = ms.slice(i, i + 6);
    const r = await Promise.all(lot.map(resumeMatch));
    lot.forEach((m, k) => r[k] && out.push([m, r[k]]));
    if (maj) maj(Math.min(ms.length, i + 6), ms.length);
  }
  sauverResumes();
  return out;
}

// ---------- Classement calculé à partir des résultats ----------
function classement(comp) {
  const t = {};
  for (const m of MATCHS) {
    if (m[1] !== comp || m[7] !== "post") continue;
    const a = +m[5], b = +m[6];
    for (const [id, p, c] of [[m[3], a, b], [m[4], b, a]]) {
      const x = t[id] = t[id] || { id, j: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, pts: 0 };
      x.j++; x.bp += p; x.bc += c;
      if (p > c) { x.v++; x.pts += 3; } else if (p === c) { x.n++; x.pts++; } else x.d++;
    }
  }
  return Object.values(t).sort((x, y) => y.pts - x.pts || (y.bp - y.bc) - (x.bp - x.bc) || y.bp - x.bp);
}

// ---------- Analyse d'une équipe ----------
async function analyser(id, maj) {
  const eq = EQ(id), liste = await resumesEquipe(id, maj);
  const buts = {}, passes = {}, jaunes = {}, rouges = {}, tranchesP = Array(6).fill(0), tranchesC = Array(6).fill(0);
  let tete = 0, pen = 0, butsTot = 0, csc = 0;
  const sommes = {}, n = { v: 0 };
  for (const [m, r] of liste) {
    for (const [t, brut, min, eqId, j1, j2] of r.e) {
      const tranche = Math.min(5, Math.floor(Math.max(0, min - 1) / 15));
      if (t === "but" || t === "csc") {
        const pourNous = (t === "but" && eqId === id) || (t === "csc" && eqId !== id && eqId);
        if (pourNous) { tranchesP[tranche]++; if (t === "but") { butsTot++; buts[j1] = (buts[j1] || 0) + 1; if (j2) passes[j2] = (passes[j2] || 0) + 1; if (/Header/.test(brut)) tete++; if (/Penalty/.test(brut)) pen++; } else csc++; }
        else tranchesC[tranche]++;
      }
      if (eqId === id && t === "jaune") jaunes[j1] = (jaunes[j1] || 0) + 1;
      if (eqId === id && t === "rouge") rouges[j1] = (rouges[j1] || 0) + 1;
    }
    const s = r.s[id];
    if (s) { n.v++; for (const k of ["possessionPct", "totalShots", "shotsOnTarget", "wonCorners", "foulsCommitted", "offsides", "accuratePasses", "totalPasses", "yellowCards", "saves"]) sommes[k] = (sommes[k] || 0) + (s[k] || 0); }
  }
  const moy = Object.fromEntries(Object.entries(sommes).map(([k, v]) => [k, n.v ? v / n.v : 0]));
  const ms = MATCHS.filter(m => (m[3] === id || m[4] === id) && m[7] === "post");
  const bilan = (f) => { const l = ms.filter(f); let v = 0, nn = 0, d = 0, bp = 0, bc = 0; l.forEach(m => { const dom = m[3] === id, p = +(dom ? m[5] : m[6]), c = +(dom ? m[6] : m[5]); bp += p; bc += c; p > c ? v++ : p < c ? d++ : nn++; }); return { j: l.length, v, n: nn, d, bp, bc }; };
  const tri = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return { eq, liste, buts: tri(buts), passes: tri(passes), jaunes: tri(jaunes), rouges: tri(rouges), tranchesP, tranchesC, tete, pen, butsTot, csc, moy,
    dom: bilan(m => m[3] === id), ext: bilan(m => m[4] === id), tous: bilan(() => true), derniers: ms.slice(-5) };
}
function constats(a) {
  const l = [], pct = (x, t) => t ? Math.round(x / t * 100) : 0;
  const totP = a.tranchesP.reduce((x, y) => x + y, 0), totC = a.tranchesC.reduce((x, y) => x + y, 0);
  if (totC >= 5) { const fin = a.tranchesC[4] + a.tranchesC[5]; if (pct(fin, totC) >= 40) l.push(`Encaisse ${pct(fin, totC)} % de ses buts après la 60e minute (${fin} sur ${totC}) : à pousser en fin de match.`); const deb = a.tranchesC[0]; if (pct(deb, totC) >= 25) l.push(`Encaisse ${pct(deb, totC)} % de ses buts dans le premier quart d'heure : démarrer fort.`); }
  if (totP >= 5) { const fin = a.tranchesP[4] + a.tranchesP[5]; if (pct(fin, totP) >= 45) l.push(`Marque ${pct(fin, totP)} % de ses buts après la 60e : attention aux temps faibles en fin de match.`); }
  if (a.butsTot >= 5 && pct(a.tete, a.butsTot) >= 20) l.push(`${a.tete} buts de la tête sur ${a.butsTot} (${pct(a.tete, a.butsTot)} %) : surveiller le jeu aérien et les coups de pied arrêtés.`);
  if (a.pen >= 2) l.push(`${a.pen} penalties marqués : éviter les fautes dans la surface.`);
  if (a.buts.length && a.butsTot >= 4 && pct(a.buts[0][1], a.butsTot) >= 30) l.push(`${a.buts[0][0]} pèse ${pct(a.buts[0][1], a.butsTot)} % des buts (${a.buts[0][1]}) : le priver de ballons.`);
  if (a.dom.j >= 3 && a.ext.j >= 3) { const pd = (a.dom.v * 3 + a.dom.n) / a.dom.j, pe = (a.ext.v * 3 + a.ext.n) / a.ext.j; if (pd - pe >= 0.8) l.push(`Bien plus fort à domicile (${pd.toFixed(1)} pt/match) qu'à l'extérieur (${pe.toFixed(1)}).`); if (pe - pd >= 0.8) l.push(`Plus performant à l'extérieur (${pe.toFixed(1)} pt/match) qu'à domicile (${pd.toFixed(1)}).`); }
  if (a.moy.possessionPct >= 57) l.push(`Garde le ballon (${Math.round(a.moy.possessionPct)} % de possession en moyenne) : bloc compact et transitions rapides à la récupération.`);
  if (a.moy.possessionPct && a.moy.possessionPct <= 43) l.push(`Laisse le ballon (${Math.round(a.moy.possessionPct)} % de possession) : prévoir de la patience et de la largeur pour ouvrir le bloc.`);
  if (a.moy.foulsCommitted >= 14) l.push(`Commet beaucoup de fautes (${a.moy.foulsCommitted.toFixed(1)} par match) : provoquer, coups francs à travailler.`);
  const avert = a.jaunes.filter(([, k]) => k >= 4).map(([nm, k]) => `${nm} (${k})`);
  if (avert.length) l.push(`Joueurs très avertis : ${avert.join(", ")}.`);
  return l;
}

// ---------- Vue Dossier ----------
let dossierCourant = null;
function prochainAdversaire(id) {
  const m = MATCHS.find(m => (m[3] === id || m[4] === id) && m[7] !== "post");
  return m ? { m, adv: m[3] === id ? m[4] : m[3] } : null;
}
function initDossier() {
  const moi = E.monEq || "", adv = E.advEq || (E.monEq && prochainAdversaire(E.monEq) ? prochainAdversaire(E.monEq).adv : "");
  $("#do-moi").innerHTML = optsEquipes(moi, "— Sans mon équipe —");
  $("#do-adv").innerHTML = optsEquipes(adv, "— Choisis l'adversaire —");
}
$("#do-moi").onchange = () => { const p = prochainAdversaire($("#do-moi").value); if (p) $("#do-adv").value = p.adv; };
$("#do-generer").onclick = () => genererDossier($("#do-moi").value, $("#do-adv").value);
const barres6 = (t, coul) => { const mx = Math.max(1, ...t); return `<div class="tranches">${t.map((v, i) => `<div><i style="height:${v / mx * 100}%;background:${coul}"></i><b>${v}</b><span>${i * 15}-${i === 5 ? "90+" : (i + 1) * 15}'</span></div>`).join("")}</div>`; };
const topListe = (l, suf) => l.length ? `<ol class="top">${l.slice(0, 5).map(([n, k]) => `<li><span>${esc(n)}</span><b>${k}${suf || ""}</b></li>`).join("")}</ol>` : `<p class="sous">Rien à signaler.</p>`;
const forme5 = (a, id) => a.derniers.map(m => { const dom = m[3] === id, p = +(dom ? m[5] : m[6]), c = +(dom ? m[6] : m[5]), r = p > c ? "V" : p < c ? "D" : "N", ad = EQ(dom ? m[4] : m[3]); return `<li><span class="r r${r}">${r}</span>${dom ? "" : "@ "}${esc(ad ? ad.affiche : "?")} <b>${p}-${c}</b> <span class="sous">${dateCourte(jourParis(m[2]))}</span></li>`; }).join("");
async function genererDossier(moiId, advId) {
  if (!advId) return $("#do-corps").innerHTML = `<p class="sous">Choisis un adversaire.</p>`;
  const z = $("#do-corps"); z.innerHTML = `<p class="sous" id="do-prog">Analyse des matchs de la saison…</p>`;
  const prog = (i, t) => { const p = $("#do-prog"); if (p) p.textContent = `Analyse des matchs de la saison… ${i}/${t}`; };
  const A = await analyser(advId, prog), M = moiId ? await analyser(moiId) : null;
  const adv = A.eq, moi = M && M.eq;
  const comp = !estCoupe(adv.champ) ? adv.champ : null, cl = comp ? classement(comp) : [];
  const rang = id => { const i = cl.findIndex(x => x.id === id); return i < 0 ? null : { r: i + 1, ...cl[i] }; };
  const rA = rang(advId), rM = moiId ? rang(moiId) : null;
  const confr = moiId ? MATCHS.find(m => ((m[3] === moiId && m[4] === advId) || (m[3] === advId && m[4] === moiId)) && m[7] !== "post") : null;
  const notesCle = `tf-notes-${moiId}-${advId}`;
  const cmp = (lib, k, suf = "", dec = 1) => {
    const a = A.moy[k] || 0, b = M ? M.moy[k] || 0 : null;
    return `<div class="st"><span>${b === null ? "" : b.toFixed(dec) + suf}</span><em>${lib}</em><span>${a.toFixed(dec)}${suf}</span>${b === null ? "" : `<div class="st-barre"><i style="width:${b / (a + b || 1) * 100}%"></i><i style="width:${a / (a + b || 1) * 100}%"></i></div>`}</div>`;
  };
  const c = constats(A);
  dossierCourant = { A, M, c, confr };
  z.innerHTML = `
  <article class="dossier">
    <header class="do-tete">
      ${adv.logo ? `<img src="${adv.logo}" alt="" width="72" height="72">` : ""}
      <div><span class="ligue-tag">Dossier adversaire${moi ? ` · préparé pour ${esc(moi.affiche)}` : ""}</span><h2>${esc(adv.affiche)}</h2>
      <p>${adv.club ? `Coach <b>${esc(adv.club.coach)}</b> · ` : ""}${rA ? `<b>${rA.r}e</b> de ${COMPS[comp].nom} (${rA.pts} pts, ${rA.bp}-${rA.bc}) · ` : ""}${A.tous.j} matchs analysés</p>
      ${confr ? `<p class="do-match">Prochain match : <b>${dateLongue(jourParis(confr[2]))} à ${heure(confr[2])}</b> · ${COMPS[confr[1]].nom} · ${confr[3] === advId ? "chez eux" : "chez toi"} (${esc(confr[8])})</p>` : ""}</div>
      <div class="do-actions no-print"><button class="principal" id="do-tableau">Ouvrir sur le tableau</button><button id="do-copier">Copier le résumé</button><button id="do-imprimer">Imprimer / PDF</button></div>
    </header>
    <div class="do-grille">
      <section class="bloc do-large"><h3>Ce qu'il faut retenir</h3>${c.length ? `<ul class="constats">${c.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="sous">Pas assez de matchs pour tirer des tendances nettes.</p>`}</section>
      <section class="bloc"><h3>Système</h3><p class="gros-sys">${sysEq(adv)} ${sysInfo(adv)}</p>${adv.recentes ? `<p class="sous">Derniers matchs : ${adv.recentes.join(" · ")}</p>` : ""}${adv.dernierXI ? `<p class="sous">Onze probable (dernier aligné, ${dateCourte(adv.dernierXI.date)}) :</p>${miniXI(adv)}` : ""}</section>
      <section class="bloc"><h3>Forme</h3><ul class="forme-l">${forme5(A, advId)}</ul>
        <table class="bilan"><tr><th></th><th>J</th><th>V</th><th>N</th><th>D</th><th>Buts</th></tr>
        ${[["Domicile", A.dom], ["Extérieur", A.ext], ["Total", A.tous]].map(([l, b]) => `<tr><td>${l}</td><td>${b.j}</td><td>${b.v}</td><td>${b.n}</td><td>${b.d}</td><td>${b.bp}-${b.bc}</td></tr>`).join("")}</table></section>
      <section class="bloc"><h3>Joueurs clés</h3><h4>Buteurs</h4>${topListe(A.buts)}<h4>Passeurs</h4>${topListe(A.passes)}<h4>Cartons</h4>${topListe([...A.rouges.map(([n, k]) => [n + " (rouge)", k]), ...A.jaunes])}</section>
      <section class="bloc"><h3>Quand ils marquent</h3>${barres6(A.tranchesP, "var(--ok)")}<h3 style="margin-top:14px">Quand ils encaissent</h3>${barres6(A.tranchesC, "var(--ko)")}</section>
      <section class="bloc"><h3>Profil de jeu <span class="sous">moyennes par match${M ? ` · ${esc(moi.affiche)} à gauche` : ""}</span></h3><div class="stats">
        ${cmp("Possession", "possessionPct", " %", 0)}${cmp("Tirs", "totalShots")}${cmp("Tirs cadrés", "shotsOnTarget")}${cmp("Corners", "wonCorners")}${cmp("Passes réussies", "accuratePasses", "", 0)}${cmp("Fautes", "foulsCommitted")}${cmp("Hors-jeu", "offsides")}${cmp("Arrêts du gardien", "saves")}
      </div></section>
      ${M ? `<section class="bloc"><h3>Face à face</h3><table class="bilan"><tr><th></th><th>${esc(moi.affiche)}</th><th>${esc(adv.affiche)}</th></tr>
        ${rM && rA ? `<tr><td>Classement</td><td>${rM.r}e</td><td>${rA.r}e</td></tr>` : ""}
        <tr><td>Système</td><td>${sysEq(moi)}</td><td>${sysEq(adv)}</td></tr>
        <tr><td>Buts / match</td><td>${(M.tous.bp / (M.tous.j || 1)).toFixed(2)}</td><td>${(A.tous.bp / (A.tous.j || 1)).toFixed(2)}</td></tr>
        <tr><td>Encaissés / match</td><td>${(M.tous.bc / (M.tous.j || 1)).toFixed(2)}</td><td>${(A.tous.bc / (A.tous.j || 1)).toFixed(2)}</td></tr>
        <tr><td>Meilleur buteur</td><td>${M.buts[0] ? esc(M.buts[0][0]) + " (" + M.buts[0][1] + ")" : "—"}</td><td>${A.buts[0] ? esc(A.buts[0][0]) + " (" + A.buts[0][1] + ")" : "—"}</td></tr>
        </table></section>` : ""}
      <section class="bloc do-large"><h3>Mes notes</h3><textarea id="do-notes" rows="5" placeholder="Plan : …">${esc(lire(notesCle, ""))}</textarea></section>
    </div>
    <p class="sous do-source">Sources : résultats, compositions et événements ESPN, coachs vérifiés le ${MAJ_COACHS}. Dossier généré le ${new Date().toLocaleDateString("fr-FR")}.</p>
  </article>`;
  $("#do-notes").oninput = e => ecrire(notesCle, e.target.value);
  $("#do-imprimer").onclick = () => window.print();
  $("#do-tableau").onclick = () => moiId ? preparer(moiId, advId) : (choisirEquipe("adv", advId), sauver(), panneau(), rendre(), aller("tableau"));
  $("#do-copier").onclick = async () => {
    const t = [`📋 Dossier ${adv.affiche}${confr ? ` – ${dateCourte(jourParis(confr[2]))} ${heure(confr[2])}` : ""}`,
      `Système : ${sysEq(adv)}${adv.club ? ` · coach ${adv.club.coach}` : ""}${rA ? ` · ${rA.r}e` : ""}`,
      `Forme : ${A.derniers.map(m => { const dom = m[3] === advId, p = +(dom ? m[5] : m[6]), cc = +(dom ? m[6] : m[5]); return p > cc ? "V" : p < cc ? "D" : "N"; }).join("")}`,
      A.buts.length ? `Buteurs : ${A.buts.slice(0, 3).map(([n, k]) => `${n} ${k}`).join(", ")}` : "",
      ...c.map(x => "• " + x), $("#do-notes").value ? "\nPlan : " + $("#do-notes").value : ""].filter(Boolean).join("\n");
    try { await navigator.clipboard.writeText(t); $("#do-copier").textContent = "Copié ✓"; } catch { $("#do-copier").textContent = "Copie impossible"; }
    setTimeout(() => $("#do-copier").textContent = "Copier le résumé", 1800);
  };
}

HOOKS_VUE.dossier = () => { if (!$("#do-moi").options.length) initDossier(); };
function ouvrirDossier(moi, adv) { initDossier(); $("#do-moi").value = moi || ""; $("#do-adv").value = adv; aller("dossier"); genererDossier(moi || "", adv); }
