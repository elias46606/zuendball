import sys, re, json
sys.path.insert(0, '.')
from wd import api, sparql
from bs4 import BeautifulSoup

import os, hashlib, time
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache')

def abschnitt_html(site, page, section=None):
    """Seite (oder Abschnitt) als HTML. Zwischengespeichert in tools/daten/.cache, damit Wiederholungen die Wikipedia schonen.
    FRISCH=1 holt neu."""
    p = dict(action='parse', page=page, prop='text|revid', redirects=1, disableeditsection=1)
    if section is not None: p['section'] = section
    os.makedirs(CACHE, exist_ok=True)
    f = os.path.join(CACHE, hashlib.sha1(json.dumps([site, page, section]).encode()).hexdigest() + '.json')
    if os.path.exists(f) and not os.environ.get('FRISCH'):
        r = json.load(open(f))
    else:
        time.sleep(0.4)
        r = api(site, **p)['parse']; r = dict(text=r['text'], revid=r['revid'])
        json.dump(r, open(f, 'w'))
    return BeautifulSoup(r['text'], 'html.parser'), r['revid']

def sektion_nach_name(site, page, name):
    r = api(site, action='parse', page=page, prop='sections', redirects=1)['parse']['sections']
    for s in r:
        if re.sub('<[^>]+>', '', s['line']).strip().lower() == name.lower(): return s['index']
    raise KeyError(name + ' in ' + str([s['line'] for s in r]))

def tabellen(soup, roh=False):
    return soup.find_all('table') if roh else soup.select('table.wikitable')

def spalte_links(tab, spalte_kopf):
    """Links aus der Spalte mit passender Überschrift (Teilstring, klein). Beachtet rowspan nicht pro Zelle – genügt für Namensspalten."""
    zeilen = tab.find_all('tr')
    kopf = [c.get_text(' ', strip=True).lower() for c in zeilen[0].find_all(['th', 'td'])]
    idx = next(i for i, k in enumerate(kopf) if spalte_kopf in k)
    raus = []
    belegung = {}  # spaltenindex -> verbleibende rowspan
    for z in zeilen[1:]:
        zellen = z.find_all(['th', 'td'], recursive=False)
        # Spalten mit offenem rowspan überspringen
        echte, ci = {}, 0
        for c in zellen:
            while belegung.get(ci, 0) > 0: belegung[ci] -= 1; ci += 1
            echte[ci] = c
            rs = int(c.get('rowspan', 1) or 1)
            if rs > 1: belegung[ci] = rs - 1
            ci += int(c.get('colspan', 1) or 1)
        while belegung.get(ci, 0) > 0: belegung[ci] -= 1; ci += 1
        c = echte.get(idx)
        if c is None: continue
        for a in c.find_all('a', href=True):
            h = a['href']
            if h.startswith('/wiki/') and ':' not in h[6:]:
                raus.append(a.get('title') or h[6:])
    return raus

def qids(site, titel):
    """Titel -> QID (folgt Weiterleitungen)."""
    aus = {}
    titel = list(dict.fromkeys(titel))
    for i in range(0, len(titel), 50):
        r = api(site, action='query', prop='pageprops', ppprop='wikibase_item', redirects=1, titles='|'.join(titel[i:i+50]))['query']
        umleit = {x['from']: x['to'] for x in r.get('redirects', [])}
        norm = {x['from']: x['to'] for x in r.get('normalized', [])}
        seite = {p['title']: p.get('pageprops', {}).get('wikibase_item') for p in r['pages']}
        for t in titel[i:i+50]:
            t2 = norm.get(t, t); t3 = umleit.get(t2, t2)
            if seite.get(t3): aus[t] = seite[t3]
    return aus

_ENT = os.path.join(CACHE, 'entitaeten.json')

def entitaeten(ids):
    """QID -> {de, en, alias_de, alias_en, sitelinks, enwiki, dewiki, p31, claims}; zwischengespeichert (FRISCH=1 holt neu)."""
    os.makedirs(CACHE, exist_ok=True)
    vorrat = {} if os.environ.get('FRISCH') or not os.path.exists(_ENT) else json.load(open(_ENT))
    ids = list(dict.fromkeys(ids))
    aus = {q: vorrat[q] for q in ids if q in vorrat}
    neu = [q for q in ids if q not in aus]
    _hole(neu, aus)
    if neu:
        vorrat.update({q: aus[q] for q in neu if q in aus}); json.dump(vorrat, open(_ENT, 'w'))
    fehlt = set(ids) - set(aus)
    if fehlt: raise RuntimeError(f'Wikidata lieferte nicht: {sorted(fehlt)}')
    return aus

def _wert(c):
    v = c['mainsnak'].get('datavalue', {}).get('value')
    return v.get('id') if isinstance(v, dict) else None

def _hole(ids, aus):
    for i in range(0, len(ids), 10):  # kleine Pakete: große Antworten werden sonst still gekürzt
        r = api('www.wikidata.org', action='wbgetentities', ids='|'.join(ids[i:i+10]), props='labels|aliases|sitelinks|claims', languages='de|en|mul')['entities']
        for q, e in r.items():
            l = e.get('labels', {}); a = e.get('aliases', {}); s = e.get('sitelinks', {})
            cl = e.get('claims', {})
            p31 = [_wert(c) for c in cl.get('P31', [])]
            wichtig = {p: [_wert(c) for c in cl[p]] for p in ('P1532', 'P17', 'P1082') if p in cl}
            mul = l.get('mul', {}).get('value')
            aus[q] = dict(de=l.get('de', {}).get('value') or mul or s.get('dewiki', {}).get('title'), en=l.get('en', {}).get('value') or mul or s.get('enwiki', {}).get('title'),
                          alias_de=[x['value'] for x in a.get('de', []) + a.get('mul', [])], alias_en=[x['value'] for x in a.get('en', [])],
                          sitelinks=len([k for k in s if k.endswith('wiki') and k not in ('commonswiki', 'specieswiki', 'wikidatawiki')]),
                          dewiki=s.get('dewiki', {}).get('title'), enwiki=s.get('enwiki', {}).get('title'), p31=p31, claims=wichtig)

def _zahl(x):
    m = re.match(r'\s*(\d+)', str(x or '1'))
    return int(m.group(1)) if m else 1

def zeilen(tab):
    """Tabelle -> Liste von dict Spaltenkopf -> (text, [linktitel]); löst rowspan/colspan auf."""
    trs = tab.find_all('tr')
    kopf_zellen = trs[0].find_all(['th', 'td'])
    kopf = []
    for c in kopf_zellen:
        kopf += [c.get_text(' ', strip=True)] * _zahl(c.get('colspan'))
    raus, offen = [], {}
    for z in trs[1:]:
        zellen = z.find_all(['th', 'td'], recursive=False)
        reihe, ci, it = {}, 0, iter(zellen)
        while ci < len(kopf):
            if ci in offen and offen[ci][0] > 0:
                offen[ci][0] -= 1; reihe[ci] = offen[ci][1]; ci += 1; continue
            c = next(it, None)
            if c is None: break
            wert = (c.get_text(' ', strip=True), [a.get('title') or a['href'][6:] for a in c.find_all('a', href=True)
                     if a['href'].startswith('/wiki/') and ':' not in a['href'][6:] and not a.find_parent('sup') and a.get_text(strip=True)])
            rs, cs = _zahl(c.get('rowspan')), _zahl(c.get('colspan'))
            for k in range(cs):
                reihe[ci + k] = wert
                if rs > 1: offen[ci + k] = [rs - 1, wert]
            ci += cs
        if reihe: raus.append({kopf[i]: v for i, v in reihe.items() if i < len(kopf)})
    return raus
