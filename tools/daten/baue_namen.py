"""Baut data/namen.json: die Namensdatenbank für Vorschläge beim Tippen.
Vorschläge kommen aus der GESAMTEN Datenbank, damit sie nicht verraten, was richtig ist.
Quellen: alle Kader der WM 2014 und 2022 (en.wikipedia), alle deutschen Nationalspieler, Ewige Tabellen 1. und 2. Bundesliga (de.wikipedia), Endrundenteilnehmer und Vizemeister
der deutschen Meisterschaft (de.wikipedia), größte Fußballstadien in Deutschland und Europa (de.wikipedia), Liste der Staaten der Erde (de.wikipedia) plus Fußballverbände ohne eigenen Staat, dazu alle Antworten aus data/fragen.json.
Aufruf (aus dem Repo-Ordner): python3 -I tools/daten/baue_namen.py
"""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from quelle import abschnitt_html, tabellen, zeilen, qids, entitaeten

def anzeigetexte(soup, kopf, idx=None):
    out = []
    for i, t in enumerate(tabellen(soup)):
        if idx is not None and i not in idx: continue
        for r in zeilen(t):
            for k, (text, links) in r.items():
                if not k.startswith(kopf) or not links: continue
                text = re.sub(r'\s*\(.*?\)|\[.*?\]|[*†‡]', '', text).strip()
                text = re.sub(r'^(Deutschland|Bundesrepublik|Deutsches Reich)\s+', '', text)
                if 2 < len(text) < 40: out.append(text)
    return out

personen, vereine, laender, stadien = [], [], [], []
for seite in ('2014 FIFA World Cup squads', '2022 FIFA World Cup squads'):
    s, rev = abschnitt_html('en.wikipedia.org', seite)
    personen += anzeigetexte(s, 'Player'); print(seite, len(personen))
s, rev = abschnitt_html('de.wikipedia.org', 'Liste der deutschen Fußballnationalspieler')
personen += anzeigetexte(s, 'Name'); print('mit Nationalspielern', len(personen))
for seite in ('Ewige Tabelle der Fußball-Bundesliga', 'Ewige Tabelle der 2. Fußball-Bundesliga'):
    s, rev = abschnitt_html('de.wikipedia.org', seite)
    vereine += anzeigetexte(s, 'Verein', idx={0})
s, rev = abschnitt_html('de.wikipedia.org', 'Liste der deutschen Fußballmeister')
for kopf in ('Meister', 'Finalist', 'Vizemeister', 'Dritter', 'Vierter'):
    vereine += anzeigetexte(s, kopf, idx={3, 8, 11, 13, 14})
vereine = [re.sub(r'\s*\(\d+\)$', '', v) for v in vereine]
print('Vereine', len(set(vereine)))
s, rev = abschnitt_html('de.wikipedia.org', 'Liste der Staaten der Erde')
for r in zeilen(tabellen(s)[0]):
    t, l = r['Staat oder Gebiet']
    if l: laender.append(re.sub(r'\s*\(.*?\)', '', t).strip())
laender += ['England', 'Schottland', 'Wales', 'Nordirland', 'Färöer', 'Gibraltar', 'Kosovo', 'Hongkong', 'Tahiti', 'Neukaledonien']  # eigene FIFA-Verbände ohne eigenen Staat
print('Länder', len(laender))
for seite in ('Liste der größten Fußballstadien in Deutschland', 'Liste der größten Fußballstadien in Europa'):
    s, rev = abschnitt_html('de.wikipedia.org', seite)
    stadien += anzeigetexte(s, 'Name', idx={0})
print('Stadien', len(set(stadien)))

F = json.load(open('data/fragen.json'))
art = {'person': personen, 'verein': vereine, 'land': laender, 'stadion': stadien}
for f in F:
    art[f['art']] += [a['name'] for a in f['antworten']]
sauber = lambda x: re.sub(r'\s*\[\s*\d+\s*\]|\s*\d+\)$', '', x).strip()
aus = {k: sorted({sauber(x) for x in v if sauber(x)}, key=str.lower) for k, v in art.items()}
json.dump(aus, open('data/namen.json', 'w'), ensure_ascii=False, indent=0)
print({k: len(v) for k, v in aus.items()})
