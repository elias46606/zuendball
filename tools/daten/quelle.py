import sys, re, json
sys.path.insert(0, '.')
from wd import api, sparql
from bs4 import BeautifulSoup

def abschnitt_html(site, page, section=None):
    p = dict(action='parse', page=page, prop='text|revid', redirects=1, disableeditsection=1)
    if section is not None: p['section'] = section
    r = api(site, **p)['parse']
    return BeautifulSoup(r['text'], 'html.parser'), r['revid']

def sektion_nach_name(site, page, name):
    r = api(site, action='parse', page=page, prop='sections', redirects=1)['parse']['sections']
    for s in r:
        if re.sub('<[^>]+>', '', s['line']).strip().lower() == name.lower(): return s['index']
    raise KeyError(name + ' in ' + str([s['line'] for s in r]))

def tabellen(soup):
    return soup.select('table.wikitable')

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

def entitaeten(ids):
    """QID -> {de, en, alias_de, alias_en, sitelinks, enwiki, dewiki, typ}"""
    aus = {}
    ids = list(dict.fromkeys(ids))
    for i in range(0, len(ids), 10):  # kleine Pakete: große Antworten werden sonst still gekürzt
        r = api('www.wikidata.org', action='wbgetentities', ids='|'.join(ids[i:i+10]), props='labels|aliases|sitelinks|claims', languages='de|en|mul')['entities']
        for q, e in r.items():
            l = e.get('labels', {}); a = e.get('aliases', {}); s = e.get('sitelinks', {})
            p31 = [c['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for c in e.get('claims', {}).get('P31', [])]
            mul = l.get('mul', {}).get('value')
            aus[q] = dict(de=l.get('de', {}).get('value') or mul or s.get('dewiki', {}).get('title'), en=l.get('en', {}).get('value') or mul or s.get('enwiki', {}).get('title'),
                          alias_de=[x['value'] for x in a.get('de', []) + a.get('mul', [])], alias_en=[x['value'] for x in a.get('en', [])],
                          sitelinks=len([k for k in s if k.endswith('wiki') and k not in ('commonswiki', 'specieswiki', 'wikidatawiki')]),
                          dewiki=s.get('dewiki', {}).get('title'), enwiki=s.get('enwiki', {}).get('title'), p31=p31)
    fehlt = set(ids) - set(aus)
    if fehlt: raise RuntimeError(f'Wikidata lieferte nicht: {sorted(fehlt)}')
    return aus

def zeilen(tab):
    """Tabelle -> Liste von dict Spaltenkopf -> (text, [linktitel]); löst rowspan/colspan auf."""
    trs = tab.find_all('tr')
    kopf_zellen = trs[0].find_all(['th', 'td'])
    kopf = []
    for c in kopf_zellen:
        kopf += [c.get_text(' ', strip=True)] * int(c.get('colspan', 1) or 1)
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
            rs, cs = int(c.get('rowspan', 1) or 1), int(c.get('colspan', 1) or 1)
            for k in range(cs):
                reihe[ci + k] = wert
                if rs > 1: offen[ci + k] = [rs - 1, wert]
            ci += cs
        if reihe: raus.append({kopf[i]: v for i, v in reihe.items() if i < len(kopf)})
    return raus
