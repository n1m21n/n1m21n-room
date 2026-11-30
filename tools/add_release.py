#!/usr/bin/env python3
"""Add one Bandcamp-only album to the site without rebuilding the rest of music.json.

  1. copy masters to ../music/<Title>/<nn> - <track>.wav
  2. python3 tools/add_release.py <bandcamp album url> <Title> <masters folder map.json>
     map.json: {"<track title>": "/path/to/master.wav"}
Also records the album in ../catalog.json so a full build_music.py run keeps it.
"""
import html, json, os, re, shutil, sys
import build_music as bm

url, title, mapping = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
page = bm.get(url)
tr = json.loads(html.unescape(re.search(r'data-tralbum="([^"]+)"', page).group(1)))
meta = bm.bandcamp(url)
base = url.split("/album/")[0]
aslug = bm.slug(title)
folder = os.path.join(bm.SRC, "music", title)
os.makedirs(folder, exist_ok=True)
tracks, entry = [], []
for t in tr["trackinfo"]:
    n, name, link = t["track_num"], t["title"], base + t["title_link"]
    master = os.path.join(folder, f"{n:02d} - {name}.wav")
    if not os.path.exists(master):
        shutil.copy(mapping[name], master)
    rel = f"media/audio/{aslug}/{n:02d}-{bm.slug(name)}.m4a"
    dst = bm.encode(master, os.path.join(bm.PUB, rel))
    pk, secs = bm.peaks(dst)
    assert abs(secs - t["duration"]) < 1.5, (name, secs, t["duration"])   # wrong master
    tracks.append({"n": n, "title": name, "src": rel, "dur": round(t["duration"], 3),
                   "links": {"bandcamp": link}, "peaks": pk, "bytes": os.path.getsize(dst)})
    entry.append({"track_number": n, "title": name, "bandcamp": link})

album = {"id": aslug, "title": title, "kind": "album", "released": meta["released"], "genre": "Electronic",
         "cover": bm.cover(meta["art"], aslug), "links": {"bandcamp": url}, "tracks": tracks}
mj = os.path.join(bm.PUB, "data", "music.json")
d = json.load(open(mj))
d["albums"] = [album] + [a for a in d["albums"] if a["id"] != aslug]
d["albums"].sort(key=lambda a: a["released"] or "", reverse=True)
json.dump(d, open(mj, "w"), ensure_ascii=False, separators=(",", ":"))

cj = os.path.join(bm.SRC, "catalog.json")
c = json.load(open(cj))
c["albums"] = [{"album_title": title, "bandcamp": {"title": tr["current"]["title"], "url": url, "track_count": len(entry)},
                "url": url, "tracks": entry}] + [a for a in c["albums"] if a.get("album_title") != title]
json.dump(c, open(cj, "w"), ensure_ascii=False, indent=2)
print("added", title, len(tracks), "tracks, released", album["released"])
