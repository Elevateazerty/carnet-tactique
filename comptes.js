"use strict";
// ---------- Comptes, ligues de pronos entre amis, alertes appli fermée (Supabase + Netlify) ----------
const CFG = window.CONFIG_SERVEUR || {};
const enLigne = !!(CFG.supabaseUrl && CFG.supabaseCle);
let sb = null, moi = null, profil = null;

// Vue « Ligues »
const vueL = document.createElement("section"); vueL.id = "vue-ligues"; vueL.className = "vue";
$("main").appendChild(vueL);
const ongL = document.createElement("button"); ongL.dataset.vue = "ligues"; ongL.textContent = "Ligues";
$(".onglets [data-vue=quiz]").after(ongL); ongL.onclick = () => aller("ligues");
$(".feuille-corps [data-aller-f=quiz]").insertAdjacentHTML("beforebegin", `<button data-aller-f="ligues">Ligues entre amis<span>Pronos, classement, ton compte</span></button>`);
HOOKS_VUE.ligues = () => rendreLigues();

async function client() {
  if (sb || !enLigne) return sb;
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm");
  sb = createClient(CFG.supabaseUrl, CFG.supabaseCle);
  sb.auth.onAuthStateChange((_, s) => { moi = s ? s.user : null; profil = null; if (vueL.classList.contains("actif")) rendreLigues(); });
  moi = (await sb.auth.getUser()).data.user;
  if (moi) semerMatchs().catch(() => {});
  return sb;
}
const codeAleatoire = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

async function rendreLigues() {
  const b = bilanPronos();
  const tete = `<div class="entete-vue"><h2>Ligues entre amis</h2><p class="sous">Tes pronos comptent dans chaque ligue que tu rejoins. 3 points le score exact, 1 point le bon résultat.</p></div>
    <div class="tuiles petites"><div class="tuile"><b>${b.pts}</b><span>mes points</span></div><div class="tuile"><b>${b.exacts}</b><span>scores exacts</span></div><div class="tuile"><b>${b.bons}</b><span>bons résultats</span></div><div class="tuile"><b>${b.attente}</b><span>en attente</span></div></div>`;
  if (!enLigne) {
    vueL.innerHTML = tete + `<article class="carte-club vide"><div><p><b>Les ligues s'activent à la mise en ligne de l'appli.</b></p>
      <p class="sous">Il faut un serveur pour partager les pronos entre plusieurs téléphones. Tout est prêt : comptes par e-mail, création d'une ligue, code à envoyer aux amis, classement en direct, pronos des autres dévoilés au coup d'envoi.</p></div></article>`;
    return;
  }
  vueL.innerHTML = tete + `<div class="squelette"><i class="sq barre"></i><i class="sq bloc"></i></div>`;
  await client();
  if (!moi) {
    vueL.innerHTML = tete + `<article class="acc-bloc connexion"><h3>Ton compte</h3><p class="sous">Un e-mail et un mot de passe, et c'est parti. Si tu n'as pas encore de compte, il est créé tout de suite.</p>
      <form id="f-compte" class="form-compte"><input type="email" id="l-mail" required placeholder="prenom@exemple.fr" autocomplete="email">
      <input type="password" id="l-mdp" required minlength="6" placeholder="Mot de passe (6 caractères minimum)" autocomplete="current-password">
      <div class="ligne"><button class="principal" data-mode="connexion">Se connecter</button><button data-mode="creation">Créer mon compte</button></div></form><p class="sous" id="l-etat"></p></article>`;
    let mode = "connexion";
    $$("#f-compte [data-mode]").forEach(b => b.onclick = () => { mode = b.dataset.mode; });
    $("#f-compte").onsubmit = async e => { e.preventDefault();
      const email = $("#l-mail").value.trim(), password = $("#l-mdp").value;
      $("#l-etat").textContent = "Un instant…";
      const { error } = mode === "creation" ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
      $("#l-etat").textContent = !error ? "" : /Invalid login/.test(error.message) ? "E-mail ou mot de passe incorrect. Pas encore de compte ? Touche « Créer mon compte »."
        : /already registered/.test(error.message) ? "Ce compte existe déjà : touche « Se connecter »." : error.message;
      if (!error) { moi = (await sb.auth.getUser()).data.user; rendreLigues(); } };
    return;
  }
  if (!profil) profil = (await sb.from("profils").select("*").eq("id", moi.id).maybeSingle()).data;
  if (!profil) {
    vueL.innerHTML = tete + `<article class="acc-bloc"><h3>Choisis ton pseudo</h3><form id="f-pseudo" class="ligne"><input id="l-pseudo" required minlength="2" maxlength="24" placeholder="Pseudo visible par tes amis"><button class="principal">Valider</button></form><p class="sous" id="l-etat"></p></article>`;
    $("#f-pseudo").onsubmit = async e => { e.preventDefault();
      const { error } = await sb.from("profils").insert({ id: moi.id, pseudo: $("#l-pseudo").value.trim(), club: [...FAV][0] || null });
      if (error) $("#l-etat").textContent = /duplicate|unique/.test(error.message) ? "Ce pseudo est déjà pris." : error.message; else { await synchroPronos(); rendreLigues(); } };
    return;
  }
  const mes = (await sb.from("membres").select("ligue, ligues(id,nom,code,createur)").eq("joueur", moi.id)).data || [];
  const ids = mes.map(x => x.ligue);
  const cl = ids.length ? (await sb.from("classement_ligues").select("*").in("ligue", ids).order("points", { ascending: false })).data || [] : [];
  vueL.innerHTML = tete + `<div class="ligues-actions">
      <form id="f-creer" class="ligne"><input id="l-nom" required minlength="2" maxlength="40" placeholder="Nom de la ligue (ex. Les potes du lundi)"><button class="principal">Créer</button></form>
      <form id="f-rejoindre" class="ligne"><input id="l-code" required pattern="[A-Za-z0-9]{6}" maxlength="6" placeholder="Code à 6 caractères" autocapitalize="characters"><button>Rejoindre</button></form>
    </div>
    ${mes.length ? mes.map(({ ligues: l }) => { const rangs = cl.filter(x => x.ligue === l.id);
      return `<article class="acc-bloc ligue"><header><h3>${esc(l.nom)}</h3><button data-inviter="${l.code}" data-nom="${esc(l.nom)}">Inviter · ${l.code}</button></header>
      <ol class="cl-ligue">${rangs.map((r, i) => `<li class="${r.joueur === moi.id ? "moi" : ""}"><span class="rg">${i + 1}</span><b>${esc(r.pseudo)}</b><span class="sous">${r.exacts} exact${r.exacts > 1 ? "s" : ""} · ${r.joues} matchs</span><strong>${r.points}</strong></li>`).join("")}</ol>
      <button class="lien-plus" data-quitter="${l.id}">Quitter la ligue</button></article>`; }).join("")
      : `<p class="sous">Crée une ligue et envoie le code à tes amis, ou entre le code qu'on t'a donné.</p>`}
    <p class="sous">Connecté : <b>${esc(profil.pseudo)}</b> · <a href="#" id="l-deco">se déconnecter</a></p>`;
  $("#f-creer").onsubmit = async e => { e.preventDefault();
    const { data, error } = await sb.from("ligues").insert({ nom: $("#l-nom").value.trim(), code: codeAleatoire(), createur: moi.id }).select().single();
    if (error) return toast("Ligue", error.message);
    await sb.from("membres").insert({ ligue: data.id, joueur: moi.id }); rendreLigues(); };
  $("#f-rejoindre").onsubmit = async e => { e.preventDefault();
    const { data } = await sb.from("ligues").select("id,nom").eq("code", $("#l-code").value.trim().toUpperCase()).maybeSingle();
    if (!data) return toast("Code inconnu", "Vérifie les 6 caractères.");
    await sb.from("membres").insert({ ligue: data.id, joueur: moi.id }); toast("Bienvenue", `Tu as rejoint « ${data.nom} ».`); rendreLigues(); };
  $("#l-deco").onclick = async e => { e.preventDefault(); await sb.auth.signOut(); };
}
vueL.addEventListener("click", async e => {
  const inv = e.target.closest("[data-inviter]");
  if (inv) { const url = location.origin + location.pathname + "#ligues", txt = `Rejoins ma ligue de pronos « ${inv.dataset.nom} » sur Carnet tactique : code ${inv.dataset.inviter}\n${url}`;
    if (navigator.share) { try { await navigator.share({ text: txt }); } catch {} } else { await navigator.clipboard.writeText(txt).catch(() => {}); toast("Invitation copiée", "Colle-la dans WhatsApp."); } }
  const q = e.target.closest("[data-quitter]");
  if (q && confirm("Quitter cette ligue ?")) { await sb.from("membres").delete().eq("ligue", q.dataset.quitter).eq("joueur", moi.id); rendreLigues(); }
});

// Envoie mes pronos locaux au serveur (quand je suis connecté)
// Envoie au serveur le calendrier des 30 prochains jours (identifiants ESPN + noms) : sert aux pronos et aux alertes
let semeLe = 0;
async function semerMatchs() {
  if (!enLigne || !sb || !moi || Date.now() - semeLe < 30 * 60e3) return; semeLe = Date.now();
  const min = Date.now() - 2 * 864e5, max = Date.now() + 30 * 864e5;
  const l = MATCHS.filter(m => m[9] !== "tsdb" && EQ(m[3]) && EQ(m[4]) && new Date(m[2]) > min && new Date(m[2]) < max).slice(0, 600)
    .map(m => ({ id: m[0], comp: m[1], debut: m[2], dom: m[3], ext: m[4], dom_nom: EQ(m[3]).nom, ext_nom: EQ(m[4]).nom }));
  if (l.length) await sb.rpc("semer_matchs", { l });
}
async function synchroPronos() {
  if (!enLigne) return; await client(); if (!moi) return;
  await semerMatchs().catch(() => {});
  const lignes = Object.entries(PRONOS).filter(([id]) => { const m = MATCH_PAR_ID.get(id); return m && new Date(m[2]) > Date.now() && m[9] !== "tsdb"; })
    .map(([id, p]) => ({ joueur: moi.id, match: id, bd: p[0], be: p[1], maj: new Date().toISOString() }));
  if (lignes.length) await sb.from("pronos").upsert(lignes);
}
const sauverPronosLocal = sauverPronos;
sauverPronos = () => { sauverPronosLocal(); synchroPronos().catch(() => {}); };

// Alertes appli fermée : abonnement Web Push pour les clubs de cœur
const b64Clef = s => Uint8Array.from(atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function abonnerAlertes() {
  if (!enLigne || !CFG.vapidPublique || !("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  await client(); if (!moi) return false;
  const reg = await navigator.serviceWorker.ready;
  const ab = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64Clef(CFG.vapidPublique) });
  const j = ab.toJSON();
  await sb.from("abonnements").upsert({ endpoint: j.endpoint, joueur: moi.id, p256dh: j.keys.p256dh, auth: j.keys.auth, clubs: [...FAV] });
  return true;
}
if (enLigne) {
  document.addEventListener("click", e => { if (e.target.closest("#bf-alertes")) setTimeout(() => { if (Notification.permission === "granted") abonnerAlertes().then(ok => ok && toast("Alertes sur ton téléphone", "Tu les recevras même appli fermée.")); }, 600); });
  const basculerFavBase = basculerFav;
  basculerFav = id => { basculerFavBase(id); if (Notification.permission === "granted") abonnerAlertes().catch(() => {}); };
}

// Lien d'une alerte : #match=ID ouvre la fiche du match
function ouvrirDepuisAdresse() { const m = location.hash.match(/^#match=(\w+)/); if (m && MATCH_PAR_ID.has(m[1])) { aller("calendrier"); ouvrirMatch(m[1]); } }
ouvrirDepuisAdresse(); addEventListener("hashchange", ouvrirDepuisAdresse);
if (location.hash === "#ligues") aller("ligues");
