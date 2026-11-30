"""Merge TuneCore (build-cache/tunecore_releases.json), Apple (public lookup),
Bandcamp (public pages) and the site's music.json into one sheet. Read only."""
import csv, html, json, re, time, urllib.request
from pathlib import Path

C = Path("build-cache")
UA = {"User-Agent": "Mozilla/5.0 (metadata-check)"}
norm = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())

def get(url):
    f = C / "http" / (norm(url)[-120:] + ".txt")
    if not f.exists():
        f.parent.mkdir(exist_ok=True)
        f.write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read())
        time.sleep(1.5)
    return f.read_text()

def apple(links):
    ids = [m.group(1) for l in links for m in [re.search(r"id/?(\d{6,})", l["url"])] if m]
    if not ids: return {}, {}
    res = json.loads(get(f"https://itunes.apple.com/lookup?id={ids[0]}&entity=song&country=in&limit=200"))["results"]
    album = next((r for r in res if r["wrapperType"] == "collection"), {})
    return album, {norm(re.sub(r"\s*\(feat\.[^)]*\)", "", r["trackName"])): r for r in res if r["wrapperType"] == "track"}

def bandcamp(url):
    h = get(url)
    t = json.loads(html.unescape(re.search(r'data-tralbum="([^"]+)"', h).group(1)))
    ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', h, re.S).group(1))
    lyr = {}
    for e in (ld.get("track") or {}).get("itemListElement", []):
        i = e["item"]; lyr[norm(i["name"])] = (i.get("recordingOf") or {}).get("lyrics", {}).get("text", "")
    if not lyr: lyr[norm(ld["name"])] = (ld.get("recordingOf") or {}).get("lyrics", {}).get("text", "")
    return t, ld, lyr

tc = {norm(a["title"]): a for a in json.load(open(C / "tunecore_releases.json"))}
site = json.load(open("site/public/data/music.json"))["albums"]
albums, tracks, problems = [], [], []
for a in site:
    r = tc.get(norm(a["title"])) or {}
    al, songs = apple(r.get("links") or [])
    bc_url = a["links"].get("bandcamp")
    t, ld, lyr = {}, {}, {}
    if bc_url:
        try: t, ld, lyr = bandcamp(bc_url)
        except Exception as e: problems.append(f"{a['title']}: Bandcamp read failed ({e})")
    cur = t.get("current", {})
    link = {l["label"]: l["url"] for l in r.get("links") or []}
    albums.append({
        "album": a["title"], "tracks_site": len(a["tracks"]), "tracks_tunecore": len(r.get("t", [])),
        "status": r.get("status", "not on TuneCore"), "type": r.get("type", ""),
        "upc": "".join(u["number"] for u in (r.get("upcs") or {}).values()),
        "label": r.get("label", ""), "language": r.get("language", ""), "genre": r.get("genre", ""), "genre_2": r.get("genre2", ""),
        "released_site": a["released"], "released_tunecore": r.get("released", ""), "original_tunecore": r.get("original", ""),
        "released_apple": al.get("releaseDate", "")[:10], "released_bandcamp": (ld.get("datePublished") or "")[:11],
        "copyright_apple": al.get("copyright", ""), "genre_apple": al.get("primaryGenreName", ""),
        "stores": len(r.get("stores", [])) or r.get("nstores", ""),
        "spotify": link.get("Spotify URL", a["links"].get("spotify", "")), "apple_music": link.get("Apple Music", a["links"].get("apple", "")),
        "bandcamp": bc_url or "", "bandcamp_tags": ", ".join(ld.get("keywords", [])), "bandcamp_license": ld.get("copyrightNotice") or ld.get("license", ""),
        "bandcamp_about": (cur.get("about") or "").strip(), "bandcamp_credits": (cur.get("credits") or "").strip(),
        "artwork_url": r.get("art", "")})
    codes = {norm(x[1]): x for x in r.get("t", [])}
    for s in a["tracks"]:
        k = norm(s["title"]); x = codes.get(k); ap = songs.get(k, {})
        if r.get("links") and songs and not ap: problems.append(f"{a['title']} / {s['title']}: no Apple match by title")
        tracks.append({"album": a["title"], "n": s["n"], "title": s["title"], "title_tunecore": x[1] if x else "",
            "artist": x[4] if x else "n1m21n/Naman (site)", "isrc": (x[2] or "") if x else "", "seconds": s["dur"],
            "title_apple": ap.get("trackName", ""), "featured": "".join(re.findall(r"\(feat\. ([^)]*)\)", ap.get("trackName", ""))),
            "apple_track_url": ap.get("trackViewUrl", "").split("&uo=")[0], "explicit_apple": ap.get("trackExplicitness", ""),
            "lyrics_on_bandcamp": "yes" if lyr.get(k) else "no"})
for name, rows in (("albums_metadata", albums), ("tracks_metadata", tracks)):
    with open(C / f"{name}.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, list(rows[0])); w.writeheader(); w.writerows(rows)
n = lambda rows, k, bad=("", "no"): sum(r[k] not in bad for r in rows)
print("albums", len(albums), {k: n(albums, k) for k in albums[0]})
print("tracks", len(tracks), {k: n(tracks, k) for k in tracks[0]})
for r in albums:
    print(r["album"], "|", r["released_site"], r["released_tunecore"], r["original_tunecore"], r["released_apple"], r["released_bandcamp"], "|", r["language"], "|", r["genre"], "|", r["genre_apple"], "|", r["copyright_apple"], "|", r["bandcamp_license"])
print(*problems, sep="\n")
