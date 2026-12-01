#!/usr/bin/env python3
"""Merge every collected metadata source into the catalogue, the one source of truth per track.

  python3 tools/import_metadata.py                 # import collected data (safe to re-run)
  python3 tools/import_metadata.py --owner FILE    # import a filled-in blanks sheet (build-cache/music/blanks.csv)

Reads   site/public/data/music.json      site titles, original dates, durations, stream files, peaks, covers
        ../catalog.json                  per-track Spotify / Apple / YouTube Music / Bandcamp links
        handover/metadata/*.csv          TuneCore, Apple and Bandcamp data (tools/metadata_sheet.py)
        site/catalog/decisions.json      the owner's rulings on conflicts (applied last, source "owner")
Writes  site/catalog/artist.json, site/catalog/albums/<id>.json
        build-cache/music/conflicts.md   every place two sources disagree, and what was kept

Rules: never invent a value; a value the owner set (source "owner") is never overwritten; every value
records where it came from in "_src". Measured values (BPM, key) are added by tools/measure_audio.py
and carry "estimate": true.
"""
import argparse, csv, json, re, sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "site" / "public"
CAT = ROOT / "site" / "catalog"
META = ROOT / "handover" / "metadata"
OUT = ROOT / "build-cache" / "music"
norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())
slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower().replace("&", "and")).strip("-") or "x"

# Album fields in display order. Track fields likewise. Anything not listed here is not part of the model.
ALBUM_FIELDS = ["id", "title", "artist", "kind", "channel", "released", "store_date", "bandcamp_date", "upc",
                "label", "copyright_p", "copyright_c", "genre", "store_genre", "store_genre_2", "tags",
                "language", "store_language", "licence", "licence_url", "about", "credits_text", "links", "musicbrainz", "press", "videos", "cover", "tracks"]
TRACK_FIELDS = ["n", "id", "title", "title_site", "artist", "featured", "channel", "dur", "isrc", "explicit",
                "genre", "language", "instrumental", "mood", "bpm", "key", "composer", "lyricist", "producer",
                "mixing", "mastering", "lyrics", "story", "ai_use", "links", "src", "bytes", "peaks"]
OWNER_ONLY = ["mood", "composer", "lyricist", "producer", "mixing", "mastering", "lyrics", "story", "ai_use",
              "copyright_c", "licence"]
conflicts = []


def setv(obj, field, value, source, where):
    """Set obj[field] unless the owner already set it; log a conflict when sources disagree."""
    if value in (None, "", [], {}):
        return
    src = obj.setdefault("_src", {})
    old, old_src = obj.get(field), src.get(field)
    if old_src == "owner" and source != "owner":
        if old != value:
            conflicts.append(f"- {where} `{field}`: kept owner value {old!r}; {source} says {value!r}")
        return
    if old not in (None, "", [], {}) and old != value and old_src not in (None, source):
        conflicts.append(f"- {where} `{field}`: {old_src} {old!r} replaced by {source} {value!r}")
    obj[field], src[field] = value, source


def bc_date(s):
    try:
        return datetime.strptime(s.strip(), "%d %b %Y").date().isoformat()
    except ValueError:
        return None


def load_existing():
    have = {}
    for f in sorted((CAT / "albums").glob("*.json")):
        a = json.loads(f.read_text())
        have[a["id"]] = a
    return have


def ordered(obj, fields):
    out = {k: obj[k] for k in fields if k in obj}
    out.update({k: v for k, v in obj.items() if k not in fields and k != "_src"})
    out["_src"] = obj.get("_src", {})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--owner", help="filled-in blanks.csv to import as owner values")
    args = ap.parse_args()

    site = json.loads((PUB / "data" / "music.json").read_text())
    links_cat = {norm(a["album_title"]): a for a in json.loads((ROOT.parent / "catalog.json").read_text())["albums"]}
    A = {norm(r["album"]): r for r in csv.DictReader(open(META / "albums_metadata.csv", encoding="utf-8-sig"))}
    T = {(norm(r["album"]), int(r["n"])): r for r in csv.DictReader(open(META / "tracks_metadata.csv", encoding="utf-8-sig"))}
    have = load_existing()
    albums = []

    for sa in site["albums"]:
        aid = sa["id"]
        a = have.get(aid, {"id": aid, "_src": {}})
        k = norm(sa["title"])
        am, lc = A.get(k, {}), links_cat.get(k, {})
        W = sa["title"]
        # --- from the site (original release date is the site's "released")
        setv(a, "title", sa["title"], "site", W)
        setv(a, "artist", site["artist"]["name"], "site", W)
        setv(a, "released", sa["released"], "site", W)
        setv(a, "cover", sa["cover"], "site", W)
        on_tc = am.get("status") in ("live", "submitted")
        setv(a, "kind", (am.get("type") or "").lower() or ("single" if len(sa["tracks"]) == 1 else "album"),
             "tunecore" if am.get("type") else "site", W)
        setv(a, "channel", "official" if on_tc else "site+bandcamp", "tunecore", W)
        # --- TuneCore / Apple / Bandcamp (handover sheet)
        setv(a, "store_date", am.get("released_tunecore"), "tunecore", W)
        setv(a, "bandcamp_date", bc_date(am.get("released_bandcamp", "")), "bandcamp", W)
        setv(a, "upc", am.get("upc"), "tunecore", W)
        setv(a, "label", am.get("label"), "tunecore", W)
        setv(a, "copyright_p", am.get("copyright_apple"), "apple", W)
        setv(a, "store_genre", am.get("genre"), "tunecore", W)
        setv(a, "store_genre_2", am.get("genre_2"), "tunecore", W)
        setv(a, "store_language", am.get("language"), "tunecore", W)
        tags = [t.strip() for t in (am.get("bandcamp_tags") or "").split(",") if t.strip()]
        setv(a, "tags", tags, "bandcamp", W)
        setv(a, "about", am.get("bandcamp_about"), "bandcamp", W)
        setv(a, "credits_text", am.get("bandcamp_credits"), "bandcamp", W)
        links = dict(sa.get("links") or {})
        for svc in ("spotify", "apple_music", "youtube_music", "bandcamp"):
            if isinstance(lc.get(svc), dict) and lc[svc].get("url"):
                links[svc] = lc[svc]["url"]
        setv(a, "links", links, "site", W)
        # Instrumental filing at the store means no lyrics: language "zxx" (no linguistic content), per the plan.
        store_instr = "instrumental" in (am.get("genre") or "").lower()

        tracks_old = {t["n"]: t for t in a.get("tracks", [])}
        lc_tracks = {t["track_number"]: t for t in lc.get("tracks", [])}
        tracks = []
        for st in sa["tracks"]:
            n = st["n"]
            t = tracks_old.get(n, {"n": n, "_src": {}})
            tm = T.get((k, n), {})
            Wt = f"{W} #{n} {st['title']}"
            setv(t, "title_site", st["title"], "site", Wt)
            # official tracks show the title as filed at the stores; extras keep the site's styling
            setv(t, "title", tm.get("title_tunecore") or st["title"], "tunecore" if tm.get("title_tunecore") else "site", Wt)
            setv(t, "id", slug(t["title"]), "site", Wt)
            setv(t, "artist", site["artist"]["name"], "site", Wt)
            if tm.get("featured"):
                setv(t, "featured", [x.strip() for x in tm["featured"].split(",")], "apple", Wt)
            on_store = bool(tm.get("title_tunecore"))
            setv(t, "channel", "official" if on_store else "site+bandcamp", "tunecore", Wt)
            setv(t, "dur", st["dur"], "site", Wt)
            setv(t, "isrc", tm.get("isrc"), "tunecore", Wt)
            if tm.get("explicit_apple"):
                setv(t, "explicit", tm["explicit_apple"] == "explicit", "apple", Wt)
            if store_instr:
                setv(t, "instrumental", True, "tunecore", Wt)
                setv(t, "language", "zxx", "tunecore", Wt)
            tl = dict(st.get("links") or {})
            for svc in ("spotify", "apple_music", "youtube_music", "bandcamp"):
                if lc_tracks.get(n, {}).get(svc):
                    tl[svc] = lc_tracks[n][svc]
            if tm.get("apple_track_url"):
                tl.setdefault("apple_music", tm["apple_track_url"])
            setv(t, "links", tl, "site", Wt)
            for f in ("src", "bytes", "peaks"):
                setv(t, f, st.get(f), "site", Wt)
            tracks.append(t)
        a["tracks"] = tracks
        albums.append(a)

    # --- measured estimates (tools/measure_audio.py): always flagged as estimates
    mf = ROOT / "build-cache" / "music" / "measured.json"
    measured = json.loads(mf.read_text()) if mf.exists() else {}
    for a in albums:
        for t in a["tracks"]:
            m = measured.get(f"{a['id']}/{t['n']}")
            if m and "bpm" in m:
                W = f"{a['title']} #{t['n']}"
                setv(t, "bpm", {"value": round(m["bpm"]), "estimate": True, "regularity": m["bpm_regularity"]}, "measured", W)
                setv(t, "key", {"value": m["key"], "estimate": True, "confidence": m["key_margin"]}, "measured", W)

    # --- owner rulings and filled-in sheets
    dec = CAT / "decisions.json"
    rulings = json.loads(dec.read_text()) if dec.exists() else []
    if args.owner:
        for r in csv.DictReader(open(args.owner, encoding="utf-8-sig")):
            if (r.get("value") or "").strip():
                v = r["value"].strip()
                if r["field"] == "instrumental":
                    v = v.lower() in ("yes", "y", "true", "1")
                n = (r.get("n") or "").strip()
                rulings.append({"album": r["album_id"], "track": n if n == "all" else int(n) if n else None,
                                "field": r["field"], "value": v})
        dec.write_text(json.dumps(rulings, ensure_ascii=False, indent=1) + "\n")
    byid = {a["id"]: a for a in albums}
    # general rulings first ("*" = every album, "all" = every track), specific ones override them
    rank = lambda r: (r["album"] != "*", r.get("track") not in (None, "all"))
    for r in sorted(rulings, key=rank):
        targets = albums if r["album"] == "*" else [byid.get(r["album"])]
        if None in targets:
            sys.exit(f"decisions.json: no album {r['album']}")
        for a in targets:
            tr = r.get("track")
            objs = [a] if tr is None else a["tracks"] if tr == "all" else [t for t in a["tracks"] if t["n"] == tr]
            for obj in objs:
                obj.get("_src", {}).pop(r["field"], None) if obj.get("_src", {}).get(r["field"]) == "owner" else None
                setv(obj, r["field"], r["value"], "owner", f"{a['title']} #{tr}")

    (CAT / "albums").mkdir(parents=True, exist_ok=True)
    (CAT / "artist.json").write_text(json.dumps(site["artist"], ensure_ascii=False, indent=1) + "\n")
    for a in albums:
        a["tracks"] = [ordered(t, TRACK_FIELDS) for t in a["tracks"]]
        (CAT / "albums" / f"{a['id']}.json").write_text(json.dumps(ordered(a, ALBUM_FIELDS), ensure_ascii=False, indent=1) + "\n")
    order = [a["id"] for a in sorted(albums, key=lambda a: a["released"], reverse=True)]
    (CAT / "order.json").write_text(json.dumps(order, indent=1) + "\n")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "conflicts.md").write_text("# Import conflicts\n\n" + ("\n".join(conflicts) or "none") + "\n")
    print(f"{len(albums)} albums, {sum(len(a['tracks']) for a in albums)} tracks; {len(conflicts)} conflicts")


if __name__ == "__main__":
    main()
