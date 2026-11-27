"""Récupère toute la saison 2026-27 depuis l'API publique d'ESPN :
calendrier complet (5 compétitions), effectifs, compositions et formations réellement jouées.
Usage : python3 outils/recuperer.py      -> écrit saison.js à la racine du projet.
À relancer quand on veut mettre à jour (scores, formations, effectifs) : ~3 à 5 minutes.
"""
import json, time, urllib.request, urllib.parse, pathlib, collections
from concurrent.futures import ThreadPoolExecutor

RACINE = pathlib.Path(__file__).resolve().parent.parent
UA = {"User-Agent": "Mozilla/5.0 (CarnetTactique, outil personnel)", "Accept-Encoding": "identity"}
BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer"
LIGUES = {"fra.1": "L1", "eng.1": "PL", "esp.1": "LIGA", "ita.1": "SA", "fra.2": "L2", "ger.1": "BL", "uefa.champions": "LDC", "uefa.europa": "LE", "uefa.europa.conf": "LEC"}
DEBUT, FIN = "2026-07-01", "2027-06-30"


def get(url, essais=4):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            print("  !", url.split("/soccer/")[-1][:70], e, flush=True)
            time.sleep(3 * (i + 1))
    return None


def calendrier():
    equipes, matchs = {}, []
    for slug, code in LIGUES.items():
        n = 0
        for annee in (2026, 2027):
            d = get(f"{BASE}/{slug}/scoreboard?dates={annee}&limit=1000") or {}
            for e in d.get("events", []):
                if not (DEBUT <= e["date"][:10] <= FIN):
                    continue
                c = e["competitions"][0]
                dom = next(t for t in c["competitors"] if t["homeAway"] == "home")
                ext = next(t for t in c["competitors"] if t["homeAway"] == "away")
                for t in (dom, ext):
                    tm = t["team"]
                    eq = equipes.setdefault(tm["id"], {"nom": tm.get("displayName") or tm.get("name"), "court": tm.get("abbreviation", ""),
                                                      "logo": tm.get("logo", ""), "ligues": []})
                    if code not in eq["ligues"]:
                        eq["ligues"].append(code)
                etat = c["status"]["type"]["state"]  # pre / in / post
                sc = lambda t: (t.get("score") if etat != "pre" else None)
                tour = (e.get("season") or {}).get("slug", "")
                matchs.append([e["id"], code, e["date"], dom["team"]["id"], ext["team"]["id"], sc(dom), sc(ext), etat,
                               (c.get("venue") or {}).get("fullName", ""), slug, tour])
                n += 1
        print(f"{slug}: {n} matchs", flush=True)
    matchs.sort(key=lambda m: m[2])
    return equipes, matchs


LIGNE = lambda a: 0 if a == "G" else 1 if a in ("CD", "CD-L", "CD-R", "CB", "LB", "RB", "SW", "LWB", "RWB", "D") else \
    2 if a in ("DM", "CM", "LM", "RM", "CM-L", "CM-R", "DM-L", "DM-R", "M") else 3 if a.startswith("AM") else 4


def minute(c):
    import re
    v = re.match(r"(\d+)", ((c or {}).get("displayValue") or ""))
    return int(v.group(1)) if v else 0


def compo(m):
    d = get(f"{BASE}/{m[9]}/summary?event={m[0]}")
    out = {}
    # Buteurs du match : [minute, nom, id équipe, type] (type : "" but, "p" penalty, "csc" contre son camp)
    buts = []
    for k in (d or {}).get("keyEvents", []):
        t = ((k.get("type") or {}).get("text") or "").lower()
        if "goal" not in t and "penalty - scored" not in t:
            continue
        p = (k.get("participants") or [{}])[0].get("athlete") or {}
        buts.append([minute(k.get("clock")), p.get("displayName", ""), (k.get("team") or {}).get("id", ""),
                     "csc" if "own" in t else "p" if "penalty" in t else ""])
    stats = {}
    for r in (d or {}).get("rosters", []):
        tid = r["team"]["id"]
        titulaires = [p for p in r.get("roster", []) if p.get("starter")]
        # Stats individuelles : [nom, poste, app, tit, minutes, buts, passes D, tirs, cadrés, jaunes, rouges, arrêts, encaissés]
        lignes = []
        for p in r.get("roster", []):
            s = {x["name"]: x.get("value") or 0 for x in p.get("stats", [])}
            if not s.get("appearances"):
                continue
            plays = p.get("plays") or []
            remp = [minute(x.get("clock")) for x in plays if x.get("substitution")]
            if p.get("starter"):
                mins = remp[0] if p.get("subbedOut") and remp else 90
            else:
                mins = max(1, 90 - remp[0]) if remp else 10
            lignes.append([p["athlete"]["displayName"], (p.get("position") or {}).get("abbreviation", ""), 1, 1 if p.get("starter") else 0, mins,
                           int(s.get("totalGoals", 0)), int(s.get("goalAssists", 0)), int(s.get("totalShots", 0)), int(s.get("shotsOnTarget", 0)),
                           int(s.get("yellowCards", 0)), int(s.get("redCards", 0)), int(s.get("saves", 0)), int(s.get("goalsConceded", 0))])
        stats[tid] = lignes
        out[tid] = {"f": r.get("formation") or "", "xi": [[p["athlete"]["displayName"], p.get("jersey", ""), (p.get("position") or {}).get("abbreviation", ""),
                                                             int(p.get("formationPlace") or 0)] for p in titulaires]}
    return m, out, stats, buts


def effectif(args):
    slug, tid = args
    d = get(f"{BASE}/{slug}/teams/{tid}/roster") or {}
    res = []
    for a in d.get("athletes", []):
        res.append([a.get("jersey", ""), a.get("displayName", ""), (a.get("position") or {}).get("abbreviation", ""),
                    a.get("citizenship", ""), a.get("age")])
    return tid, res


TSDB = "https://www.thesportsdb.com/api/v1/json/123"


def ligue3(equipes, matchs):
    """Ligue 3 Betclic : pas couverte par ESPN, calendrier et résultats via TheSportsDB (clé gratuite)."""
    import unicodedata, re
    ident = lambda n: "l3-" + re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", n).encode("ascii", "ignore").decode().lower()).strip("-")
    n = 0
    for r in range(1, 35):
        d = None
        for essai in range(4):  # la clé gratuite renvoie 429 si on va trop vite : on patiente
            d = get(f"{TSDB}/eventsround.php?id=4637&r={r}&s=2026-2027", essais=2)
            if d and d.get("events"):
                break
            print(f"  journée {r} : nouvel essai dans 60 s", flush=True)
            time.sleep(60)
        d = d or {}
        for e in d.get("events") or []:
            for nom, badge in ((e["strHomeTeam"], e.get("strHomeTeamBadge")), (e["strAwayTeam"], e.get("strAwayTeamBadge"))):
                eq = equipes.setdefault(ident(nom), {"nom": nom, "court": nom[:3].upper(), "logo": badge or "", "ligues": ["L3"]})
                if badge and not eq["logo"]:
                    eq["logo"] = badge
            ts = (e.get("strTimestamp") or (e["dateEvent"] + "T" + (e.get("strTime") or "00:00:00")))[:16] + "Z"
            fini = e.get("intHomeScore") not in (None, "") and (e.get("strStatus") or "Match Finished") not in ("Not Started", "NS", "Postponed")
            matchs.append(["tsdb-" + e["idEvent"], "L3", ts, ident(e["strHomeTeam"]), ident(e["strAwayTeam"]),
                           e.get("intHomeScore") if fini else None, e.get("intAwayScore") if fini else None, "post" if fini else "pre",
                           e.get("strVenue") or "", "tsdb", str(r)])
            n += 1
        time.sleep(6)  # la clé gratuite limite le rythme
    print(f"Ligue 3 : {n} matchs", flush=True)


def principal(l3=None):
    t0 = time.time()
    equipes, matchs = calendrier()
    if l3:
        matchs += l3[0]; equipes.update(l3[1])
    else:
        ligue3(equipes, matchs)
    effectifs_l3(equipes)
    matchs.sort(key=lambda m: m[2])
    joues = [m for m in matchs if m[7] == "post" and m[9] != "tsdb"]
    print(f"Compos de {len(joues)} matchs joués…", flush=True)
    hist = collections.defaultdict(list)  # équipe -> [(date, formation, xi, adversaire)]
    STATS, BUTS = {}, {}
    STATS_C = {}   # [compétition][équipe][joueur] = [matchs, minutes, buts, passes D]
    FORME = collections.defaultdict(lambda: collections.defaultdict(list))  # équipe -> joueur -> [[date, comp, adv, min, buts, passes, tit]]
    with ThreadPoolExecutor(8) as ex:
        for i, (m, out, st, buts) in enumerate(ex.map(compo, joues)):
            if buts:
                BUTS[m[0]] = buts
            for tid, lignes in st.items():
                eq = STATS.setdefault(tid, {})
                adv = m[4] if tid == m[3] else m[3]
                sc = STATS_C.setdefault(m[1], {}).setdefault(tid, {})
                for l in lignes:
                    c = sc.setdefault(l[0], [0, 0, 0, 0])
                    c[0] += 1; c[1] += l[4]; c[2] += l[5]; c[3] += l[6]
                    FORME[tid][l[0]].append([m[2][:10], m[1], adv, l[4], l[5], l[6], l[3]])
                for l in lignes:
                    cum = eq.setdefault(l[0], [l[1]] + [0] * 11)
                    if l[1] and l[1] != "SUB":
                        cum[0] = l[1]
                    for j in range(2, 13):
                        cum[j - 1] += l[j]
            for tid, v in out.items():
                adv = m[4] if tid == m[3] else m[3]
                hist[tid].append([m[2][:10], v["f"], v["xi"], adv, m[1]])
            if i % 50 == 0:
                print(f"  {i}/{len(joues)}", flush=True)
    # Effectifs : uniquement les clubs des 4 championnats
    a_charger = []
    for tid, eq in equipes.items():
        lig = next((l for l in eq["ligues"] if l not in ("LDC", "LE", "LEC", "L3")), None)
        if lig:
            slug = {v: k for k, v in LIGUES.items()}[lig]
            a_charger.append((slug, tid))
    with ThreadPoolExecutor(8) as ex:
        for tid, res in ex.map(effectif, a_charger):
            equipes[tid]["effectif"] = res
    for tid, eq in equipes.items():
        h = sorted(hist.get(tid, []), key=lambda x: x[0])
        eq["formations"] = dict(collections.Counter(x[1] for x in h if x[1]).most_common())
        eq["recentes"] = [x[1] for x in h[-6:] if x[1]]
        if h:
            der = h[-1]
            eq["dernierXI"] = {"date": der[0], "f": der[1], "adv": der[3], "xi": der[2]}
        # titulaires les plus fréquents
        cpt = collections.Counter(p[0] for x in h for p in x[2])
        eq["titulaires"] = cpt.most_common(16)
    (RACINE / "saison.js").write_text(
        f"// Généré le {time.strftime('%d/%m/%Y %H:%M')} par outils/recuperer.py (API publique ESPN)\n"
        f"const MAJ_SAISON = \"{time.strftime('%d/%m/%Y à %H:%M')}\";\n"
        f"// [id, compétition, date UTC, id domicile, id extérieur, score dom, score ext, état pre/in/post, stade, slug ESPN, tour]\n"
        f"const MATCHS = {json.dumps(matchs, ensure_ascii=False)};\n"
        f"const EQUIPES = {json.dumps(equipes, ensure_ascii=False)};\n"
        f"// STATS[équipe][joueur] = [poste, matchs, titularisations, minutes, buts, passes D, tirs, cadrés, jaunes, rouges, arrêts, encaissés]\n"
        f"const STATS_J = {json.dumps(STATS, ensure_ascii=False)};\n"
        f"// STATS_C[compétition][équipe][joueur] = [matchs, minutes, buts, passes D]\n"
        f"const STATS_C = {json.dumps(STATS_C, ensure_ascii=False)};\n"
        f"// FORME_J[équipe][joueur] = 5 derniers matchs [date, comp, adversaire, minutes, buts, passes D, titulaire]\n"
        f"const FORME_J = {json.dumps({t: {j: sorted(l)[-5:] for j, l in d.items()} for t, d in FORME.items()}, ensure_ascii=False)};\n"
        f"// BUTS[match] = [[minute, buteur, id équipe, type p/csc]]\n"
        f"const BUTS = {json.dumps(BUTS, ensure_ascii=False)};\n", encoding="utf-8")
    print(f"saison.js : {len(matchs)} matchs, {len(equipes)} équipes, {round(time.time() - t0)} s")


# Effectifs de Ligue 3 : ni ESPN ni TheSportsDB gratuit ne les donnent -> pages Wikipedia (en) des clubs.
PAGES_L3 = {
    "l3-caen": "Stade Malherbe Caen", "l3-valenciennes": "Valenciennes FC", "l3-bourg-peronnas": "Football Bourg-en-Bresse Péronnas 01",
    "l3-villefranche-beaujolais": "FC Villefranche Beaujolais", "l3-concarneau": "US Concarneau", "l3-orleans": "US Orléans",
    "l3-bastia": "SC Bastia", "l3-le-puy-en-velay": "Le Puy Foot 43 Auvergne", "l3-fleury": "FC Fleury 91 (men)", "l3-amiens": "Amiens SC",
    "l3-rouen": "FC Rouen", "l3-cannes": "AS Cannes", "l3-paris-13-atletico": "Paris 13 Atletico",
    "l3-quevilly-rouen-metropole": "US Quevilly-Rouen Métropole", "l3-vfc-la-roche-sur-yon": "La Roche VF",
    "l3-versailles": "FC Versailles 78", "l3-aubagne-air-bel": "SC Aubagne Air Bel", "l3-thionville-lusitanos": "US Thionville Lusitanos",
}
PAYS = {"FRA": "France", "SEN": "Senegal", "CIV": "Ivory Coast", "MLI": "Mali", "CMR": "Cameroon", "ALG": "Algeria", "MAR": "Morocco",
        "TUN": "Tunisia", "GUI": "Guinea", "COD": "DR Congo", "CGO": "Congo", "GAB": "Gabon", "BFA": "Burkina Faso", "TOG": "Togo",
        "BEN": "Benin", "HAI": "Haiti", "MTQ": "Martinique", "GLP": "Guadeloupe", "GUF": "French Guiana", "COM": "Comoros",
        "MAD": "Madagascar", "CPV": "Cape Verde", "GNB": "Guinea-Bissau", "MTN": "Mauritania", "BEL": "Belgium", "SUI": "Switzerland",
        "POR": "Portugal", "ESP": "Spain", "ITA": "Italy", "GER": "Germany", "NED": "Netherlands", "LUX": "Luxembourg", "BRA": "Brazil",
        "ARG": "Argentina", "USA": "United States", "CAN": "Canada", "JPN": "Japan", "NGA": "Nigeria", "GHA": "Ghana", "GAM": "Gambia",
        "ANG": "Angola", "EQG": "Equatorial Guinea", "CTA": "Central African Republic", "BDI": "Burundi", "ENG": "England", "IRL": "Ireland",
        "POL": "Poland", "SRB": "Serbia", "CRO": "Croatia", "ARM": "Armenia", "GEO": "Georgia", "UKR": "Ukraine", "TUR": "Turkey",
        "REU": "Réunion", "NCL": "New Caledonia", "TAH": "Tahiti", "SUR": "Suriname", "COL": "Colombia", "URU": "Uruguay", "VEN": "Venezuela"}
POSTES_WIKI = {"GK": "G", "DF": "D", "MF": "M", "FW": "F"}


def wikitexte(titre):
    q = urllib.parse.urlencode({"action": "parse", "page": titre, "prop": "wikitext", "format": "json", "redirects": 1, "formatversion": 2})
    d = get(f"https://en.wikipedia.org/w/api.php?{q}")
    return ((d or {}).get("parse") or {}).get("wikitext", "")


def effectif_wiki(txt):
    import re
    debut = re.search(r"==+\s*(First[- ]team squad|Current squad|Players|Squad)\s*==+", txt, re.I)
    if debut:
        txt = txt[debut.end():]
    fin = re.search(r"==+\s*(Out on loan|On loan|Reserve|Youth|Academy|Under|Retired|Notable|Former|Player records|Women|Personnel|Club officials|Coaching|Staff|Management)", txt, re.I)
    if fin:
        txt = txt[:fin.start()]
    out = []
    for m in re.finditer(r"\{\{\s*(?:fs player|football squad player)\s*\|(.*?)\}\}\s*(?=\n|\{\{|<|$)", txt, re.I | re.S):
        champs = {}
        for part in re.split(r"\|(?![^\[]*\]\])", m.group(1)):
            if "=" in part:
                k, v = part.split("=", 1)
                champs[k.strip().lower()] = v.strip()
        nom = re.sub(r"<ref.*?(</ref>|/>)", "", champs.get("name", ""), flags=re.S)
        lien = re.search(r"\[\[([^\]|]+)\|?([^\]]*)\]\]", nom)
        if lien:
            nom = lien.group(2) or lien.group(1)
        nom = re.sub(r"\{\{.*?\}\}|\(.*?\)|'{2,3}", "", nom).strip()
        if nom:
            nat = champs.get("nat", "").strip().upper()
            out.append([champs.get("no", "").strip(), nom, POSTES_WIKI.get(champs.get("pos", "").strip().upper(), "F"), PAYS.get(nat, nat), None])
    return out


def effectifs_l3(equipes):
    for tid, titre in PAGES_L3.items():
        if tid not in equipes:
            print("  ! équipe absente du calendrier :", tid)
            continue
        e = []
        for essai in range(3):  # Wikipedia freine parfois (429) : on patiente puis on réessaie
            e = effectif_wiki(wikitexte(titre))
            if e:
                break
            time.sleep(20)
        if e:
            equipes[tid]["effectif"] = e
        else:
            print("  ! effectif non reçu, on garde l'ancien :", titre)
        equipes[tid]["sourceEffectif"] = "Wikipedia"
        print(f"  {equipes[tid]['nom']} : {len(e)} joueurs", flush=True)
        time.sleep(2)


def rapide():
    """ESPN complet (dont Ligue 2) + Ligue 3 reprise du fichier existant + effectifs Ligue 3 Wikipedia."""
    import re
    txt = (RACINE / "saison.js").read_text(encoding="utf-8")
    anc_m = json.loads(re.search(r"const MATCHS = (\[.*?\]);\n", txt, re.S).group(1))
    anc_e = json.loads(re.search(r"const EQUIPES = (\{.*?\});\n", txt, re.S).group(1))
    principal(l3=([m for m in anc_m if m[1] == "L3"], {k: v for k, v in anc_e.items() if k.startswith("l3-")}))


def seulement_ligue3():
    import re
    txt = (RACINE / "saison.js").read_text(encoding="utf-8")
    matchs = json.loads(re.search(r"const MATCHS = (\[.*?\]);\n", txt, re.S).group(1))
    equipes = json.loads(re.search(r"const EQUIPES = (\{.*?\});\n", txt, re.S).group(1))
    matchs = [m for m in matchs if m[1] != "L3"]
    equipes = {k: v for k, v in equipes.items() if not k.startswith("l3-")}
    ligue3(equipes, matchs)
    effectifs_l3(equipes)
    matchs.sort(key=lambda m: m[2])
    lignes = txt.split("\n")
    lignes = [f"const MATCHS = {json.dumps(matchs, ensure_ascii=False)};" if l.startswith("const MATCHS") else
              f"const EQUIPES = {json.dumps(equipes, ensure_ascii=False)};" if l.startswith("const EQUIPES") else l for l in lignes]
    (RACINE / "saison.js").write_text("\n".join(lignes), encoding="utf-8")
    print("saison.js :", len(matchs), "matchs dont", sum(1 for m in matchs if m[1] == "L3"), "en Ligue 3")


if __name__ == "__main__":
    import sys
    arg = sys.argv[1:]
    seulement_ligue3() if arg == ["ligue3"] else rapide() if arg == ["rapide"] else principal()
