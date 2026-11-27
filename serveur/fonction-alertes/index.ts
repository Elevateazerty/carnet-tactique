// Carnet tactique : fonction Supabase « alertes », appelée chaque minute par pg_cron.
// Source des scores côté serveur : football-data.org (offre gratuite, faite pour ça). L'appli, elle, garde ESPN.
// Les matchs (identifiants ESPN, utilisés par l'appli et les pronos) sont envoyés dans la table « matchs » par l'appli
// (fonction semer_matchs) ; ici on retrouve chaque match football-data dans cette table par l'heure et le nom des équipes.
// Secrets : FOOTBALL_DATA_KEY, VAPID_PUBLIC, VAPID_PRIVATE (SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const MOTS_VIDES = new Set(["fc", "afc", "cf", "sc", "ac", "as", "ss", "ssc", "us", "rc", "sv", "vfb", "vfl", "tsg", "fsv", "bsc", "1", "de", "la", "le", "the", "club", "calcio", "football", "and", "hotspur", "1899", "1909", "1846", "05", "04", "29", "1907", "1910", "1913", "1900"]);
const mots = s => new Set((s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w && !MOTS_VIDES.has(w)));
const ALIAS = { cologne: "koln", munich: "munchen", rome: "roma", naples: "napoli", turin: "torino", seville: "sevilla" };
const cle = w => (ALIAS[w] || w).slice(0, 4);
const proche = (a, b) => { const y = new Set([...mots(b)].map(cle)); for (const w of mots(a)) if (y.has(cle(w))) return true; return false; };
const ETAT = { SCHEDULED: "pre", TIMED: "pre", IN_PLAY: "in", PAUSED: "in", FINISHED: "post", AWARDED: "post" };
const jour = d => d.toISOString().slice(0, 10);

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  webpush.setVapidDetails("mailto:alertes@carnet-tactique.app", Deno.env.get("VAPID_PUBLIC"), Deno.env.get("VAPID_PRIVATE"));
  const maintenant = Date.now();
  const { data: connus } = await db.from("matchs").select("*").gte("debut", new Date(maintenant - 864e5 * 1.5).toISOString()).lte("debut", new Date(maintenant + 864e5 * 1.5).toISOString());
  const liste = connus || [];
  const r = await fetch(`https://api.football-data.org/v4/matches?dateFrom=${jour(new Date(maintenant - 864e5))}&dateTo=${jour(new Date(maintenant + 864e5))}`, { headers: { "X-Auth-Token": Deno.env.get("FOOTBALL_DATA_KEY") } });
  if (!r.ok) return new Response(`football-data : erreur ${r.status}`, { status: 502 });
  const fd = (await r.json()).matches || [];
  const evenements = [], majs = [];
  for (const f of fd) {
    const t = new Date(f.utcDate).getTime();
    const m = liste.find(x => (x.fd_id && x.fd_id === f.id) || (!x.fd_id && Math.abs(new Date(x.debut).getTime() - t) < 3 * 36e5 && (proche(x.dom_nom, f.homeTeam.name) || proche(x.dom_nom, f.homeTeam.shortName)) && (proche(x.ext_nom, f.awayTeam.name) || proche(x.ext_nom, f.awayTeam.shortName))));
    if (!m) continue;
    const etat = ETAT[f.status] || "pre", sc = (f.score && f.score.fullTime) || {};
    const bd = etat === "pre" ? null : (sc.home ?? 0), be = etat === "pre" ? null : (sc.away ?? 0);
    const noms = `${m.dom_nom} ${etat === "pre" ? "–" : `${bd}–${be}`} ${m.ext_nom}`;
    if (m.etat === "pre" && etat === "in") evenements.push({ cle: `ko-${m.id}`, m, titre: "Coup d'envoi", texte: noms });
    if (m.etat !== "pre" && etat !== "pre" && (bd > (m.bd ?? 0) || be > (m.be ?? 0))) evenements.push({ cle: `but-${m.id}-${bd}-${be}`, m, titre: `But de ${bd > (m.bd ?? 0) ? m.dom_nom : m.ext_nom} !`, texte: noms });
    if (m.etat !== "post" && etat === "post") evenements.push({ cle: `fin-${m.id}`, m, titre: "Fin du match", texte: noms });
    majs.push({ ...m, fd_id: f.id, debut: f.utcDate, etat, bd, be, maj: new Date().toISOString() });
  }
  for (const m of liste) { const d = new Date(m.debut).getTime() - maintenant; if (m.etat === "pre" && d > 0 && d < 36e5) evenements.push({ cle: `avant-${m.id}`, m, titre: "Dans moins d'une heure", texte: `${m.dom_nom} – ${m.ext_nom}` }); }
  if (majs.length) await db.from("matchs").upsert(majs);
  if (!evenements.length) return new Response(`ok, ${fd.length} matchs lus, ${majs.length} suivis, rien à envoyer`);
  const { data: deja } = await db.from("alertes_envoyees").select("cle").in("cle", evenements.map(e => e.cle));
  const envoyees = new Set((deja || []).map(x => x.cle));
  const nouveaux = evenements.filter(e => !envoyees.has(e.cle));
  if (!nouveaux.length) return new Response("ok, déjà envoyé");
  await db.from("alertes_envoyees").insert(nouveaux.map(e => ({ cle: e.cle })));
  const clubs = [...new Set(nouveaux.flatMap(e => [e.m.dom, e.m.ext]))];
  const { data: abos } = await db.from("abonnements").select("*").overlaps("clubs", clubs);
  let n = 0;
  for (const ab of abos || []) for (const e of nouveaux) {
    if (!ab.clubs.includes(e.m.dom) && !ab.clubs.includes(e.m.ext)) continue;
    try {
      await webpush.sendNotification({ endpoint: ab.endpoint, keys: { p256dh: ab.p256dh, auth: ab.auth } }, JSON.stringify({ titre: e.titre, texte: e.texte, match: e.m.id, tag: e.cle }), { TTL: 600 });
      n++;
    } catch (err) { if (err.statusCode === 404 || err.statusCode === 410) await db.from("abonnements").delete().eq("endpoint", ab.endpoint); }
  }
  return new Response(`ok, ${n} alertes envoyées`);
});
