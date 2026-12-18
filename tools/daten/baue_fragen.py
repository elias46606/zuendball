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
    return 'de.wikipedia.org', 'Fußball-Weltmeisterschaft 2022', rev, [x.split('/', 1)[1] if '/' in x else x for x in t]
frage('wm2022-teilnehmer', 'Nenn ein Land, das bei der WM 2022 in Katar dabei war', 'stammtisch', 'land', q5a, q5b)

# ---------------------------------------------------------------------------


# Falsche Aliasse aus Wikidata (würden andere Antworten erkennen lassen)
FALSCHE_VARIANTEN = {'Nigerien', 'Bundesrepublik Nigerien', 'GSV Be Quick 1887'}

def varianten(e, art):
    v = [x for x in [e['de'], e['en']] + e['alias_de'] + e['alias_en'] if x not in FALSCHE_VARIANTEN]
    v = [re.sub(r'\s*\((\d{4}|Verein|Fußballspieler)\)$', '', x) for x in v if x]
    v = [x for x in v if 2 < len(x) < 40 and not re.fullmatch(r'[\d\W]+', x) and not re.search(r'[„“"»«]|\.(de|com|org)$', x)
         and not (x.islower() and len(x) <= 3)]
    return list(dict.fromkeys(v))

TEAM_TYPEN = {'Q6979593', 'Q1194951', 'Q23905105', 'Q20639856', 'Q47542613'}  # Nationalmannschaften (Männer, Frauen, allgemein)

def zu_land(qm):
    """Titel->QID: Nationalteams auf ihr Land abbilden (P1532/P17). Gibt Titel->Land und Land->Sprachversionen des Teams zurück."""
    ent = entitaeten(sorted(set(qm.values())))
    aus, team_links = {}, {}
    for t, q in qm.items():
        e = ent[q]; c = e['claims']; land = None
        if c.get('P1532'): land = c['P1532'][0]
        elif set(e['p31']) & TEAM_TYPEN and c.get('P17'): land = c['P17'][0]
        if land is None and re.search(r'national (football|soccer) team|nationalmannschaft', t, re.I):
            k = re.sub(r"( men's| women's)? national (football|soccer) team$", '', t)
            k = {'Congo': 'Republic of the Congo'}.get(k, k)
            land = qids('en.wikipedia.org', [k]).get(k)
        if land:
            team_links[land] = max(team_links.get(land, 0), e['sitelinks'])
        aus[t] = land or q
    return aus, team_links

def passt_art(e, art):
    """Grobe Typprüfung, damit Städte, Länder oder Vereine nicht in Personenfragen rutschen (und umgekehrt)."""
    mensch = 'Q5' in e['p31']; ort = 'P1082' in e['claims']  # Einwohnerzahl = Ort
    if art == 'person': return mensch
    if art in ('verein', 'stadion'): return not mensch and not ort
    return True

# Nachfolgevereine: en.wikipedia zählt diese Titel dem heutigen Verein zu, de.wikipedia dem damaligen.
# Beide gelten als Antwort; abgeglichen wird über das Paar (beide Seiten stehen je in ihrer Quelle).
NACHFOLGER = {
    'Karlsruher FC Phönix': 'Karlsruher SC',
    'VfB Leipzig (1893)': '1. FC Lokomotive Leipzig',
    'BFC Viktoria 1889': 'FC Viktoria 1889 Berlin',
    'Union 92 Berlin': 'SpVg Blau-Weiß 90 Berlin',
    'VfB Leipzig (1991)': '1. FC Lokomotive Leipzig',
    'FC Bayern München': 'FC Bayern Munich II',  # nur 3. Liga: de verlinkt den Gesamtverein, en die zweite Mannschaft
    # Frauen: de führt die Frauenabteilungen unter altem Namen, en unter dem heutigen Verein
    '1. FFC Frankfurt': 'Eintracht Frankfurt (women)',
    'TSV Siegen': 'Sportfreunde Siegen',
    'FSV Frankfurt (Frauenfußball)': 'FSV Frankfurt',
    'Grün-Weiß Brauweiler': 'FFC Brauweiler Pulheim',
    'SV Bergisch Gladbach 09 (Frauenfußball)': 'Bergisch Gladbach 09',
    'De Volewijckers': 'De Volewijckers',  # de und en verweisen auf verschiedene Wikidata-Einträge desselben Vereins
    # DDR: de nennt den damaligen Namen, en den heutigen Verein
    'SC Wismut Karl-Marx-Stadt': 'FC Erzgebirge Aue',
    'Turbine Halle': 'Hallescher FC',
    'ASK Vorwärts Berlin': '1. FC Frankfurt',
    # Belgien: de führt den heutigen Verein, en den damaligen
    'Beerschot AC': 'K. Beerschot V.A.C.',
    'FC Brüssel': 'R.W.D. Molenbeek (1909)',
    # Länder: de nennt den damaligen Staat
    'Kaiserreich Abessinien': 'Ethiopia national football team',
    'Volksrepublik Kongo': 'Congo national football team',
    'Vereinigte Arabische Republik': 'Egypt national football team',
}

def baue():
    from katalog import katalog
    katalog(frage)
    nur = set(filter(None, os.environ.get('NUR', '').split(',')))
    heute = datetime.date.today().isoformat()
    alt = {f['id']: f for f in json.load(open('data/fragen.json'))} if nur and os.path.exists('data/fragen.json') else {}
    alt_abw = {f['frage']: f for f in json.load(open('data/abweichungen.json'))} if nur and os.path.exists('data/abweichungen.json') else {}
    alle, abw = [], []
    for f in FRAGEN:
        if nur and f['id'] not in nur:
            if f['id'] in alt: alle.append(alt[f['id']]); abw.append(alt_abw.get(f['id'], dict(frage=f['id'])))
            continue
        sa, pa, ra, la = f['a'](); sb, pb, rb, lb = f['b']()
        qa, qb = qids(sa, la), qids(sb, lb)
        team_links = {}
        if f['art'] == 'land':
            qa, t1 = zu_land(qa); qb, t2 = zu_land(qb)
            for k, v in list(t1.items()) + list(t2.items()): team_links[k] = max(team_links.get(k, 0), v)
        paar = {}
        for alt_n, neu in NACHFOLGER.items():
            qalt = next((q for t, q in qb.items() if t == alt_n), None); qneu = next((q for t, q in qa.items() if t == neu), None)
            if qalt and qneu: paar[qalt] = qneu; qb = {t: (qneu if q == qalt else q) for t, q in qb.items()}
        ent = entitaeten(sorted(set(qa.values()) | set(qb.values()) | set(paar)))
        raus = sorted({ent[q]['de'] or ent[q]['en'] for q in set(qa.values()) | set(qb.values()) if not passt_art(ent[q], f['art'])})
        qa = {t: q for t, q in qa.items() if passt_art(ent[q], f['art'])}; qb = {t: q for t, q in qb.items() if passt_art(ent[q], f['art'])}
        A, B = set(qa.values()), set(qb.values())
        gemeinsam = sorted(A & B)
        nurA = sorted({t for t, q in qa.items() if q not in B}); nurB = sorted({t for t, q in qb.items() if q not in A})
        print(f"{f['id']}: {sa[:2]} {len(A)} / {sb[:2]} {len(B)} -> {len(gemeinsam)} gemeinsam ({round(100 * len(gemeinsam) / max(1, len(A), len(B)))} %)")
        if nurA: print('   nur', sa[:2], nurA)
        if nurB: print('   nur', sb[:2], nurB)
        if os.environ.get('RAUS') and raus: print('   Typ passt nicht:', raus[:30])
        abw.append(dict(frage=f['id'], quelle_a=pa, nur_a=nurA, quelle_b=pb, nur_b=nurB))
        if not gemeinsam:
            print('   !! keine gemeinsamen Antworten, Frage fällt weg'); continue
        antworten = []
        for q in gemeinsam:
            e = ent[q]
            name = e['de'] or e['en']; var = varianten(e, f['art'])
            links = team_links.get(q, e['sitelinks']) if f['art'] == 'land' else e['sitelinks']
            alt_q = next((a for a, n in paar.items() if n == q), None)
            if alt_q: var += [ent[alt_q]['de'], ent[alt_q]['en']] + ent[alt_q]['alias_de']
            name = re.sub(r'\s*\(\d{4}\)$', '', name)
            antworten.append(dict(qid=q, name=name, varianten=[x for x in dict.fromkeys(var) if x and x != name], sprachversionen=links))
        # Seltenheit, vorläufig geschätzt: Bekanntheit = Sprachversionen relativ zur bekanntesten Antwort.
        # "etwa 1 von N" ~ 1,5 / Bekanntheit^1,6 (bekannteste ~ 1 von 2). Wird später durch echte Spieldaten ersetzt.
        m = max(a['sprachversionen'] for a in antworten)
        for a in antworten:
            b = a['sprachversionen'] / m
            a['bekanntheit'] = round(b, 3); a['etwa_1_von'] = max(1, round(1.5 / b ** 1.6))
        antworten.sort(key=lambda a: a['etwa_1_von'])
        vorher = alt.get(f['id'], {})
        stichtag = vorher['stichtag'] if vorher.get('antworten') == antworten else heute
        alle.append(dict(id=f['id'], text=f['text'], stufe=f['stufe'], art=f['art'], hinweis=f['hinweis'], stichtag=stichtag,
                         quellen=[dict(site=sa, seite=pa, revision=ra), dict(site=sb, seite=pb, revision=rb)], antworten=antworten))
    os.makedirs('data', exist_ok=True)
    json.dump(alle, open('data/fragen.json', 'w'), ensure_ascii=False, indent=1)
    json.dump(abw, open('data/abweichungen.json', 'w'), ensure_ascii=False, indent=1)
    return alle

if __name__ == '__main__':
    baue()
