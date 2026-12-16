import json, sys, urllib.parse, urllib.request
UA = 'ZuendballDaten/0.1 (Hobby-Quizspiel; Python urllib)'
def sparql(q):
    url = 'https://query.wikidata.org/sparql?format=json&query=' + urllib.parse.quote(q)
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/sparql-results+json'})
    return json.load(urllib.request.urlopen(req, timeout=60))['results']['bindings']
def api(site, **p):
    p.setdefault('format', 'json'); p.setdefault('formatversion', '2')
    url = f'https://{site}/w/api.php?' + urllib.parse.urlencode(p)
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60))
import time
_api = api
def api(site, **p):
    for i in range(5):
        try: return _api(site, **p)
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(int(e.headers.get('Retry-After', '0') or 0) or 3 * (i + 1))
    raise RuntimeError('429 dauerhaft')
import urllib.error
