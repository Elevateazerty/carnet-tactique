"use strict";
// ---------- Mode sombre, transitions, appli installable ----------
const racine = document.documentElement;
function appliquerTheme(t) {
  racine.dataset.theme = t;
  const b = $("#theme-btn"); if (b) { b.textContent = t === "dark" ? "☀" : "☾"; b.title = t === "dark" ? "Mode clair" : "Mode sombre"; }
}
const btnTheme = document.createElement("button"); btnTheme.id = "theme-btn"; btnTheme.className = "icone-tete"; btnTheme.setAttribute("aria-label", "Changer de thème");
$(".tete").appendChild(btnTheme);
appliquerTheme(lire("tf-theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
btnTheme.onclick = () => { const t = racine.dataset.theme === "dark" ? "light" : "dark"; ecrire("tf-theme", t); appliquerTheme(t); };

// Adresse = vue courante (retour arrière du navigateur, lien direct)
const allerBase = aller;
aller = function (vue) { allerBase(vue); if (location.hash !== "#" + vue) history.replaceState(null, "", "#" + vue); };

// Installation (Android / Chrome / Edge) ; sur iPhone : Partager > Sur l'écran d'accueil
let invite = null;
const btnInstall = document.createElement("button"); btnInstall.className = "icone-tete installer"; btnInstall.textContent = "Installer l'appli"; btnInstall.hidden = true;
$(".tete").appendChild(btnInstall);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = e; btnInstall.hidden = false; });
btnInstall.onclick = async () => { if (!invite) return; invite.prompt(); await invite.userChoice; invite = null; btnInstall.hidden = true; };
addEventListener("appinstalled", () => { btnInstall.hidden = true; toast("Appli installée", "Carnet tactique est sur ton écran d'accueil."); });
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
