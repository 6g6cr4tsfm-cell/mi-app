"""Kit: junta titulares (RSS de medios y Google Noticias) e inflación del INDEC y los guarda en data/.
Lo corre GitHub cada hora. Si algo falla, deja los datos anteriores."""
import json, re, html, os, sys, time, urllib.request, urllib.parse
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

UA = {'User-Agent': 'Mozilla/5.0 (KitApp; +https://github.com/6g6cr4tsfm-cell/mi-app)'}
def get(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()

def gnews(q=None, topic=None):
    base = 'https://news.google.com/rss'
    p = 'hl=es-419&gl=AR&ceid=AR:es-419'
    if topic: return f'{base}/headlines/section/topic/{topic}?{p}'
    if q: return f'{base}/search?q={urllib.parse.quote(q)}+when:2d&{p}'
    return f'{base}?{p}'

FEEDS = {
    'portada': [('https://www.infobae.com/arc/outboundfeeds/rss/?outputType=xml', 'Infobae'), ('https://www.clarin.com/rss/lo-ultimo/', 'Clarín'), ('https://www.lanacion.com.ar/arc/outboundfeeds/rss/?outputType=xml', 'La Nación'), (gnews(), None)],
    'economia': [('https://www.ambito.com/rss/pages/economia.xml', 'Ámbito'), ('https://www.clarin.com/rss/economia/', 'Clarín'), (gnews('economía argentina'), None)],
    'israel': [('https://aurora-israel.co.il/feed/', 'Aurora'), (gnews('Israel'), None)],
    'futbol': [('https://www.ole.com.ar/rss/ultimas-noticias/', 'Olé'), (gnews('fútbol argentino'), None)],
    'mundo': [('https://www.clarin.com/rss/mundo/', 'Clarín'), (gnews(topic='WORLD'), None)],
}
NS = {'media': 'http://search.yahoo.com/mrss/'}
def text(s, n=None):
    s = html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))
    s = re.sub(r'\s+', ' ', s).strip()
    if n and len(s) > n: s = s[:n].rsplit(' ', 1)[0] + '…'
    return s

def parse(raw, src):
    out = []
    root = ET.fromstring(raw)
    for it in root.iter('item'):
        t = text(it.findtext('title'))
        l = (it.findtext('link') or '').strip()
        if not t or not l: continue
        s = src
        se = it.find('source')
        if se is not None and se.text: s = se.text.strip()
        if not src and ' - ' in t: t, s2 = t.rsplit(' - ', 1); s = s or s2
        d = it.findtext('pubDate')
        try: ts = int(parsedate_to_datetime(d).timestamp())
        except Exception: ts = int(time.time())
        desc = '' if not src else text(it.findtext('description'), 220)
        img = ''
        m = it.find('media:content', NS)
        if m is None: m = it.find('media:thumbnail', NS)
        if m is not None: img = m.get('url', '')
        enc = it.find('enclosure')
        if not img and enc is not None and (enc.get('type') or '').startswith('image'): img = enc.get('url', '')
        out.append({'t': t, 's': s or 'Google Noticias', 'l': l, 'd': ts, 'x': desc, 'i': img})
    return out

def norm(t): return re.sub(r'[^a-z0-9]', '', t.lower())[:60]

def news():
    path = 'data/news.json'
    prev = json.load(open(path)) if os.path.exists(path) else {'topics': {}}
    topics = {}
    for k, feeds in FEEDS.items():
        items, seen = [], set()
        for url, src in feeds:
            try:
                for it in parse(get(url), src):
                    n = norm(it['t'])
                    if n in seen: continue
                    seen.add(n); items.append(it)
            except Exception as e:
                print('falló', url, e, file=sys.stderr)
        cutoff = time.time() - 3 * 86400
        items = sorted([i for i in items if i['d'] > cutoff], key=lambda i: -i['d'])[:25]
        topics[k] = items or prev.get('topics', {}).get(k, [])
    json.dump({'at': int(time.time()), 'topics': topics}, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('noticias:', {k: len(v) for k, v in topics.items()})

def inflacion():
    try:
        rows = json.loads(get('https://api.argentinadatos.com/v1/finanzas/indices/inflacion'))
        rows = [r for r in rows if r.get('fecha', '') >= '1990-01-01']
        if len(rows) > 24:
            json.dump(rows, open('data/inflacion.json', 'w'), separators=(',', ':'))
            print('inflación:', rows[-1])
    except Exception as e:
        print('falló inflación', e, file=sys.stderr)

if __name__ == '__main__':
    os.makedirs('data', exist_ok=True)
    news(); inflacion()
