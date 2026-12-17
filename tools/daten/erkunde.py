"""Zeigt die Tabellen von Wikipedia-Seiten (Index, Zeilen, Spaltenköpfe, Beispielzeile), um Fragen-Quellen festzulegen.
Aufruf: python3 -I tools/daten/erkunde.py 'site|Seite' ['site|Seite' ...]   (BSP=1 zeigt eine Beispielzeile)"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from quelle import abschnitt_html, tabellen, zeilen
for arg in sys.argv[1:]:
    site, seite = arg.split('|', 1)
    time.sleep(0.5)
    try: s, rev = abschnitt_html(site, seite)
    except Exception as e: print('###', arg, 'FEHLER', e); continue
    print('###', site, seite)
    for i, t in enumerate(tabellen(s, bool(os.environ.get("ROH")))):
        z = zeilen(t)
        if not z: continue
        kopf = [k for k in z[0].keys()][:10]
        zeile = f'  [{i}] {len(z)}Z {kopf}'
        if os.environ.get('BSP'):
            r = z[min(1, len(z) - 1)]
            zeile += '\n       ' + str({k: v[1][:2] for k, v in r.items() if v[1]})[:260]
        print(zeile[:400])
