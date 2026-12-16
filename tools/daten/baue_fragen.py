"""Baut data/fragen.json und data/namen.json aus Wikipedia (de + en), abgeglichen über Wikidata-Kennungen.
Aufruf (aus dem Repo-Ordner): python3 -I tools/daten/baue_fragen.py
Nur was in beiden Quellen steht, wird Antwort. Abweichungen werden ausgegeben und landen in data/abweichungen.json.
"""
import sys, os, json, re, datetime
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
from quelle import abschnitt_html, tabellen, zeilen, qids, entitaeten
from wd import api

def spalte(soup, idx, kopf, filt=None):
    out = []
    for r in zeilen(tabellen(soup)[idx]):
        k = next((k for k in r if k.startswith(kopf)), None)
        if not k or not r[k][1]: continue
        if filt and not filt(r): continue
        out += r[k][1][:1] if kopf not in ('Spieler 1', 'Top scorer(s)') else r[k][1]
    return out

FRAGEN = []

def frage(id, text, stufe, art, quellen_a, quellen_b, hinweis=''):
    FRAGEN.append(dict(id=id, text=text, stufe=stufe, art=art, a=quellen_a, b=quellen_b, hinweis=hinweis))

# 1) Deutscher WM-Kader 2014
def q1a():
    s, rev = abschnitt_html('en.wikipedia.org', '2014 FIFA World Cup squads', 32)
    return 'en.wikipedia.org', '2014 FIFA World Cup squads#Germany', rev, spalte(s, 0, 'Player')
def q1b():
    s, rev = abschnitt_html('de.wikipedia.org', 'Fußball-Weltmeisterschaft 2014/Deutschland')
    return 'de.wikipedia.org', 'Fußball-Weltmeisterschaft 2014/Deutschland', rev, spalte(s, 3, 'Spieler')
frage('wm2014-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 2014', 'stammtisch', 'person', q1a, q1b)

# 2) Deutsche Meister (DFB, Männer, ohne DDR und Saarland)
def q2a():
    s, rev = abschnitt_html('en.wikipedia.org', 'List of German football champions')
    return 'en.wikipedia.org', 'List of German football champions', rev, spalte(s, 7, 'Club', lambda r: r.get('Winners', ('0',))[0].strip() not in ('0', '–', '—', ''))
def q2b():
    s, rev = abschnitt_html('de.wikipedia.org', 'Liste der deutschen Fußballmeister')
    t = []
    for i in (3, 8, 11, 13, 14):  # DFB-Endrunden 1903-1963 und Bundesliga; ohne Zonen, Saarland, DDR
        t += spalte(s, i, 'Meister')
    return 'de.wikipedia.org', 'Liste der deutschen Fußballmeister', rev, t
frage('deutsche-meister', 'Nenn einen Verein, der schon mal Deutscher Meister war', 'kenner', 'verein', q2a, q2b,
      hinweis='Männer, seit 1903, ohne DDR-Oberliga')

# 3) Torschützenkönige der Bundesliga
def q3a():
    s, rev = abschnitt_html('de.wikipedia.org', 'Liste der Torschützenkönige der Fußball-Bundesliga')
    return 'de.wikipedia.org', 'Liste der Torschützenkönige der Fußball-Bundesliga', rev, spalte(s, 0, 'Spieler 1')
def q3b():
    s, rev = abschnitt_html('en.wikipedia.org', 'List of German football champions')
    return 'en.wikipedia.org', 'List of German football champions#Bundesliga', rev, spalte(s, 6, 'Top scorer(s)')
frage('bl-torschuetzenkoenige', 'Nenn einen Torschützenkönig der Bundesliga', 'kenner', 'person', q3a, q3b, hinweis='Torjägerkanone seit 1963/64')

# 4) Ballon d'Or
def q4a():
    s, rev = abschnitt_html('en.wikipedia.org', "Ballon d'Or", 4)
    return 'en.wikipedia.org', "Ballon d'Or#Wins by player", rev, spalte(s, 0, 'Player', lambda r: r.get('Winner', ('0',))[0].split(' ')[0] not in ('0', '—', '-', ''))
def q4b():
    s, rev = abschnitt_html('de.wikipedia.org', 'Ballon d’Or')
    return 'de.wikipedia.org', 'Ballon d’Or', rev, spalte(s, 2, 'Name')
frage('ballon-dor', 'Nenn einen Spieler, der den Ballon d’Or gewonnen hat', 'kenner', 'person', q4a, q4b,
      hinweis='Männer, inklusive FIFA Ballon d’Or 2010–2015')

# 5) Teilnehmer WM 2022
def q5a():
    s, rev = abschnitt_html('en.wikipedia.org', '2022 FIFA World Cup')
    return 'en.wikipedia.org', '2022 FIFA World Cup', rev, spalte(s, 23, 'Team')
def q5b():
    s, rev = abschnitt_html('de.wikipedia.org', 'Fußball-Weltmeisterschaft 2022')
    t = []
    for i in range(5, 20, 2): t += spalte(s, i, 'Land')
    return 'de.wikipedia.org', 'Fußball-Weltmeisterschaft 2022', rev, t
frage('wm2022-teilnehmer', 'Nenn ein Land, das bei der WM 2022 in Katar dabei war', 'stammtisch', 'land', q5a, q5b)

# ---------------------------------------------------------------------------


def varianten(e, art):
    v = [e['de'], e['en']] + e['alias_de'] + e['alias_en']
    v = [re.sub(r'\s*\((\d{4}|Verein|Fußballspieler)\)$', '', x) for x in v if x]
    v = [x for x in v if 2 < len(x) < 40 and not re.fullmatch(r'[\d\W]+', x) and not re.search(r'[„“"»«]|\.(de|com|org)$', x)
         and not (x.islower() and len(x) <= 3)]
    return list(dict.fromkeys(v))

def team_land(ids):
    land = {}
    for i in range(0, len(ids), 10):
        r = api('www.wikidata.org', action='wbgetentities', ids='|'.join(ids[i:i+10]), props='claims', format='json')
        for q, e in r['entities'].items():
            for p in ('P1532', 'P17'):
                c = e.get('claims', {}).get(p)
                if c: land[q] = c[0]['mainsnak']['datavalue']['value']['id']; break
    return land

# Nachfolgevereine: en.wikipedia zählt diese Titel dem heutigen Verein zu, de.wikipedia dem damaligen.
# Beide gelten als Antwort; abgeglichen wird über das Paar (beide Seiten stehen je in ihrer Quelle).
NACHFOLGER = {
    'Karlsruher FC Phönix': 'Karlsruher SC',
    'VfB Leipzig (1893)': '1. FC Lokomotive Leipzig',
    'BFC Viktoria 1889': 'FC Viktoria 1889 Berlin',
    'Union 92 Berlin': 'SpVg Blau-Weiß 90 Berlin',
}

def baue():
    heute = datetime.date.today().isoformat()
    alle, abw = [], []
    for f in FRAGEN:
        sa, pa, ra, la = f['a'](); sb, pb, rb, lb = f['b']()
        if f['art'] == 'land':
            ta = qids(sa, la); la_land = team_land(sorted(set(ta.values())))
            fehlt = [t for t, q in ta.items() if q not in la_land]
            if fehlt:  # Team ohne Land-Angabe in Wikidata: Land über den englischen Seitentitel
                lt = qids(sa, [re.sub(r"( men's)? national (football|soccer) team$", '', t) for t in fehlt])
                for t in fehlt:
                    k = re.sub(r"( men's)? national (football|soccer) team$", '', t)
                    if k in lt: la_land[ta[t]] = lt[k]
            qa = {t: la_land.get(q, q) for t, q in ta.items()}
            qb = qids(sb, [x.split('/', 1)[1] for x in lb])
        else:
            qa, qb = qids(sa, la), qids(sb, lb)
        paar = {}
        for alt, neu in NACHFOLGER.items():
            qalt = next((q for t, q in qb.items() if t == alt), None); qneu = next((q for t, q in qa.items() if t == neu), None)
            if qalt and qneu: paar[qalt] = qneu; qb = {t: (qneu if q == qalt else q) for t, q in qb.items()}
        A, B = set(qa.values()), set(qb.values())
        gemeinsam = sorted(A & B)
        nurA = sorted({t for t, q in qa.items() if q not in B}); nurB = sorted({t for t, q in qb.items() if q not in A})
        print(f"{f['id']}: {sa} {len(A)} / {sb} {len(B)} -> {len(gemeinsam)} gemeinsam")
        if nurA: print('   nur', sa, nurA)
        if nurB: print('   nur', sb, nurB)
        abw.append(dict(frage=f['id'], quelle_a=pa, nur_a=nurA, quelle_b=pb, nur_b=nurB))
        ent = entitaeten(gemeinsam + list(paar.keys()))
        if f['art'] == 'land':
            # Teams -> Länder (P17/P1532) für deutsche Ländernamen; Teamname bleibt Variante
            land = {q: q for q in gemeinsam}
            te = entitaeten(sorted(set(ta.values())))
            team_links = {qa[t]: te[ta[t]]['sitelinks'] for t in ta if ta[t] in te}
            le = ent
        antworten = []
        for q in gemeinsam:
            e = ent[q]
            if f['art'] == 'land' and q in land:
                l = le[land[q]]
                name = l['de'] or l['en']; var = varianten(l, 'land')
                links = team_links.get(q, l['sitelinks'])
            else:
                name = e['de'] or e['en']; var = varianten(e, f['art']); links = e['sitelinks']
                alt = next((a for a, n in paar.items() if n == q), None)
                if alt: var += [ent[alt]['de'], ent[alt]['en']] + ent[alt]['alias_de']
            name = re.sub(r'\s*\(\d{4}\)$', '', name)
            antworten.append(dict(qid=q, name=name, varianten=[x for x in var if x != name], sprachversionen=links))
        # Seltenheit, vorläufig geschätzt: Bekanntheit = Sprachversionen relativ zur bekanntesten Antwort.
        # "etwa 1 von N" ~ 1,5 / Bekanntheit^1,6 (bekannteste ~ 1 von 2). Wird später durch echte Spieldaten ersetzt.
        m = max(a['sprachversionen'] for a in antworten)
        for a in antworten:
            b = a['sprachversionen'] / m
            a['bekanntheit'] = round(b, 3); a['etwa_1_von'] = max(1, round(1.5 / b ** 1.6))
        antworten.sort(key=lambda a: a['etwa_1_von'])
        alle.append(dict(id=f['id'], text=f['text'], stufe=f['stufe'], art=f['art'], hinweis=f['hinweis'], stichtag=heute,
                         quellen=[dict(site=sa, seite=pa, revision=ra), dict(site=sb, seite=pb, revision=rb)], antworten=antworten))
    os.makedirs('data', exist_ok=True)
    json.dump(alle, open('data/fragen.json', 'w'), ensure_ascii=False, indent=1)
    json.dump(abw, open('data/abweichungen.json', 'w'), ensure_ascii=False, indent=1)
    return alle

if __name__ == '__main__':
    baue()
