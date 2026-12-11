#!/usr/bin/env python3
"""Fetch more CC0 recordings from Freesound for the resample bank (research/open-world/sound-resample.md).

For each (category, query) it searches Freesound with the licence filter "Creative Commons 0", reads the result
cards (id, user, title, duration), then opens each chosen sound's own page and only keeps it if the page itself
says Creative Commons 0 / publicdomain zero. The 128 kbps public preview is saved to build-cache/sound-new/<id>.mp3
and every kept sound is written to tools/resample/sources/freesound.json (id, user, user id, title, duration,
licence, page) so the credits and the licence check can be rebuilt. No account or key is used.
  python3 tools/resample/fetch.py [--only=cat,cat] [--per=3]
"""
import html, json, os, re, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '..', '..', '..', 'build-cache', 'sound-new')
OUT = os.path.join(HERE, 'sources', 'freesound.json')
UA = {'User-Agent': 'Mozilla/5.0 (resample-bank tool)'}
os.makedirs(RAW, exist_ok=True); os.makedirs(os.path.dirname(OUT), exist_ok=True)

# category: (material or family, max seconds, [queries]).  Thin spots in the library: contact materials, water,
# hard objects set down, chairs, doors, cloth, paper, gravel, plus room-tone and machine textures
Q = {
  'glass':   ('glass', 20, ['glass clink', 'glass bottle tap', 'glass set down on table']),
  'ceramic': ('ceramic', 20, ['ceramic plate clink', 'cup set down saucer', 'dishes clatter']),
  'metal':   ('metal', 20, ['metal pot lid', 'metal tap hit', 'iron gate close', 'keys jingle metal']),
  'wood':    ('wood', 20, ['wood knock', 'wooden chair scrape', 'wood table set down object', 'wooden door close']),
  'drawer':  ('wood', 15, ['drawer open close wooden', 'cupboard door close']),
  'water':   ('water', 25, ['water drip single', 'water pour into glass', 'splash small', 'tap water running sink', 'puddle footsteps']),
  'cloth':   ('cloth', 20, ['cloth rustle', 'fabric swish', 'blanket flap', 'sari cloth rustle']),
  'paper':   ('paper', 20, ['paper rustle', 'page turn', 'cardboard box set down']),
  'gravel':  ('gravel', 20, ['gravel footsteps', 'dry leaves footsteps', 'dirt path footsteps']),
  'plastic': ('plastic', 15, ['plastic bag rustle', 'plastic bottle drop', 'plastic chair']),
  'stone':   ('stone', 20, ['stone set down', 'marble floor footsteps', 'tile floor footstep shoe']),
  'rope':    ('rope', 20, ['chain rattle', 'rope creak', 'bucket well chain']),
  'hum':     ('tone', 40, ['fluorescent light hum', 'refrigerator hum room tone', 'transformer hum', 'air conditioner room tone']),
  'wind':    ('wind', 40, ['wind through gap whistle', 'wind gusts', 'wind in wires']),
  'machine': ('machine', 40, ['machine shop ambience', 'water pump motor', 'sewing machine', 'printing press']),
  'room':    ('room', 40, ['empty hall room tone', 'church interior ambience quiet', 'hospital corridor ambience', 'library ambience quiet', 'swimming pool ambience indoor']),
}
CC0 = re.compile(r'Creative Commons 0|publicdomain/zero', re.I)


def get(url, binary=False):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=45) as r: d = r.read()
            return d if binary else d.decode('utf8', 'replace')
        except Exception as e:
            err = e; time.sleep(1.5)
    raise err


def search(q):
    u = 'https://freesound.org/search/?q=' + urllib.parse.quote_plus(q) + '&f=license%3A%22Creative+Commons+0%22&s=downloads+desc&g=1'
    h = get(u); out = []
    for m in re.finditer(r'data-mp3="https://cdn\.freesound\.org/previews/\d+/(\d+)_(\d+)-lq\.mp3".*?data-title="([^"]*)"\s+data-duration="([\d.]+)"', h, re.S):
        out.append({'id': int(m[1]), 'uid': int(m[2]), 'title': html.unescape(m[3]), 'dur': float(m[4])})
    users = dict((int(i), n) for n, i in re.findall(r'href="/people/([^/"]+)/sounds/(\d+)/"', h))
    for o in out: o['user'] = users.get(o['id'], '')
    return out


def main():
    only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
    per = int(next((a.split('=')[1] for a in sys.argv if a.startswith('--per=')), 3))
    have = json.load(open(OUT)) if os.path.exists(OUT) else {}
    for cat, (fam, maxd, qs) in Q.items():
        if only and cat not in only: continue
        for q in qs:
            try: res = search(q)
            except Exception as e: print('search failed', q, e); continue
            kept = 0
            for o in res:
                if kept >= per: break
                if str(o['id']) in have or o['dur'] > maxd or o['dur'] < 0.15: continue
                page = f"https://freesound.org/people/{o['user']}/sounds/{o['id']}/"
                try: ph = get(page)
                except Exception as e: print('page failed', page); continue
                if not CC0.search(ph): print('  not CC0, skipped', o['id']); continue
                p = os.path.join(RAW, f"{o['id']}.mp3")
                try:
                    d = get(f"https://cdn.freesound.org/previews/{o['id'] // 1000}/{o['id']}_{o['uid']}-hq.mp3", True)
                    open(p, 'wb').write(d)
                except Exception as e: print('  download failed', o['id'], e); continue
                have[str(o['id'])] = {'id': o['id'], 'uid': o['uid'], 'user': o['user'], 'title': o['title'], 'dur': o['dur'], 'cat': cat, 'family': fam, 'query': q, 'licence': 'CC0 1.0', 'page': page}
                kept += 1; print(f"{cat:8s} {o['id']:8d} {o['dur']:6.1f}s {o['title'][:50]} ({o['user']})", flush=True)
                json.dump(have, open(OUT, 'w'), indent=1)
    print(len(have), 'sources')


if __name__ == '__main__': main()
