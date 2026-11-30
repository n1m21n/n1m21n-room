#!/usr/bin/env python3
"""Look up UPC, label and ISRC for released albums on Deezer's public API (no key).
Writes build-cache/codes.json; does not touch music.json. A match needs the same
track count and at least 80% of track titles."""
import json, os, re, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def api(path):
    time.sleep(0.15)   # limit is 50 requests / 5 s
    with urllib.request.urlopen("https://api.deezer.com" + path, timeout=30) as r:
        return json.load(r)

norm = lambda s: re.sub(r"[^a-z0-9]", "", re.sub(r"\(.*?\)", "", s.lower()))
data = json.load(open(os.path.join(ROOT, "site/public/data/music.json")))
out, artist_ids = {}, set()
for a in data["albums"]:
    if not any(k in a["links"] for k in ("spotify", "apple_music")):
        continue
    mine = {norm(t["title"]) for t in a["tracks"]}
    q = urllib.parse.quote(f'artist:"{data["artist"]["name"]}" album:"{a["title"]}"')
    for hit in api("/search/album?q=" + q).get("data", [])[:5]:
        al = api(f"/album/{hit['id']}")
        tr = api(f"/album/{hit['id']}/tracks?limit=100").get("data", [])
        same = sum(norm(t["title"]) in mine for t in tr)
        if len(tr) == len(a["tracks"]) and same >= 0.8 * len(tr):
            artist_ids.add(al["artist"]["id"])
            out[a["id"]] = {"upc": al.get("upc"), "label": al.get("label"), "deezer": al.get("link"),
                            "released": al.get("release_date"), "artist_id": al["artist"]["id"],
                            "tracks": [{"title": t["title"], "isrc": t.get("isrc") or api(f"/track/{t['id']}").get("isrc")} for t in tr]}
            break
    r = out.get(a["id"])
    print(f"{a['title']:24s}", f"upc {r['upc']}  isrc {sum(bool(t['isrc']) for t in r['tracks'])}/{len(a['tracks'])}  label {r['label']}  date {a['released']} / {r['released']}" if r else "NOT FOUND")
json.dump(out, open(os.path.join(ROOT, "build-cache/codes.json"), "w"), ensure_ascii=False, indent=1)
print("albums", len(out), "isrc", sum(bool(t["isrc"]) for v in out.values() for t in v["tracks"]), "artist ids", artist_ids)
