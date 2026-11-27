// Carnet tactique : l'appli marche hors connexion (dernière version enregistrée).
const CACHE = "carnet-v2";
const COQUILLE = ["./", "index.html", "style.css", "saison.js", "data.js", "app.js", "anim.js", "dossier.js", "club.js", "jeu.js", "favoris.js",
  "partage.js", "pronos.js", "joueurs.js", "tableaupro.js", "jeux2.js", "accueil.js", "theme.js", "mobile.js", "tableau3.js", "finitions.js", "comptes.js", "config.js", "manifest.webmanifest", "icones/logo.svg", "icones/icone-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // API et logos : toujours en direct
  // Réseau d'abord (données fraîches), cache si hors ligne
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// Alertes envoyées par le serveur, même appli fermée
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch { d = { titre: "Carnet tactique", texte: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titre || "Carnet tactique", { body: d.texte || "", tag: d.tag, icon: "icones/icone-192.png", badge: "icones/icone-192.png", data: { match: d.match } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = "./" + (e.notification.data && e.notification.data.match ? "#match=" + e.notification.data.match : "#accueil");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => { const c = l.find(x => "focus" in x); if (c) { c.navigate(url); return c.focus(); } return self.clients.openWindow(url); }));
});
