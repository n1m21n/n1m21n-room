#!/usr/bin/env python3
"""Check the catalogue and write the owner's to-do sheets. Read-only on the catalogue.

  python3 tools/catalog_report.py

Writes build-cache/music/report.md   conflicts and odd values, each with a recommendation
       build-cache/music/blanks.csv  every empty field, ready to fill and import with
                                     python3 tools/import_metadata.py --owner build-cache/music/blanks.csv
Rows with album_id "*" apply to every album; n "all" applies to every track of that album.
"""
import csv, json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAT = ROOT / "site" / "catalog"
OUT = ROOT / "build-cache" / "music"
D = lambda s: date.fromisoformat(s)

HINT = {
    "upc": "from TuneCore once the release is approved", "isrc": "from TuneCore once the release is approved",
    "copyright_p": "sound recording line, e.g. ℗ 2026 Naman", "copyright_c": "composition line, e.g. © 2026 Naman Soni",
    "label": "label name as filed", "genre": "genre shown on the site", "language": "ISO name or code; zxx = no words",
    "licence": "the download licence you choose", "about": "plain factual description (optional)",
    "composer": "who wrote the music", "lyricist": "who wrote the words (blank if instrumental)",
    "producer": "", "mixing": "", "mastering": "", "lyrics": "full lyrics text (optional)",
    "mood": "a few words, comma separated", "story": "what the track is about, plain words (optional)",
    "ai_use": "none / which tools and for what", "instrumental": "yes or no",
}
TRACK_BLANKS = ["isrc", "instrumental", "language", "composer", "lyricist", "producer", "mixing", "mastering",
                "lyrics", "mood", "story", "ai_use"]
ALBUM_BLANKS = ["upc", "label", "copyright_p", "copyright_c", "genre", "language", "about"]


def main():
    order = json.loads((CAT / "order.json").read_text())
    albums = [json.loads((CAT / "albums" / f"{i}.json").read_text()) for i in order]
    src = json.loads((OUT / "sources.json").read_text())
    rep, rows = [], [] if all(a.get("licence") for a in albums) else [
        {"album_id": "*", "album": "(every album)", "n": "", "track": "", "field": "licence", "value": "", "hint": HINT["licence"]}]

    # ---- odd values
    gen = {}
    for a in albums:
        gen.setdefault((a.get("store_genre") or "").split(" / ")[0], []).append(a["title"])
    for g, names in gen.items():
        if g and g != "Electronic":
            rep.append(f"- **Genre filed as {g}**: {', '.join(names)}. Kept as `store_genre`. Site `genre` is yours to set "
                       f"(blanks sheet)." + (" Instrumental is kept as a track property, not a genre." if g == "Instrumental" else ""))
    for a in albums:
        W = a["title"]
        rel, st, bc = a.get("released"), a.get("store_date"), a.get("bandcamp_date")
        if st and st != rel:
            rep.append(f"- **{W}**: store date {st} vs original {rel} ({(D(st) - D(rel)).days:+} days). Original stays `released`.")
        if bc and abs((D(bc) - D(rel)).days) > 3:
            rep.append(f"- **{W}**: Bandcamp date {bc} vs original {rel} ({(D(bc) - D(rel)).days:+} days). "
                       f"If Bandcamp came first, the original date should be {bc}: say so and I'll set it.")
        cp = a.get("copyright_p") or ""
        if cp and rel and rel[:4] not in cp:
            rep.append(f"- **{W}**: copyright line `{cp}` but original release {rel[:4]}. Kept verbatim (it is what was filed).")
        if a.get("store_language") and all(t.get("instrumental") for t in a["tracks"]):
            rep.append(f"- **{W}**: filed language {a['store_language']} on an instrumental album; site uses `zxx` (no words).")
        for t in a["tracks"]:
            s = src[a["id"]].get(str(t["n"]))
            if s and s.get("dur_mismatch"):
                rep.append(f"- **{W} #{t['n']} {t['title']}**: the file the site streams is {s['dur_mismatch']:+} s longer than the "
                           f"released version ({t['dur']} s). Which is right? The download will not carry the ISRC until this is settled.")
            if t.get("title_site") and t["title_site"] != t["title"]:
                pass   # store title wins for official tracks; listed once below
        diff = [t for t in a["tracks"] if t.get("title_site") and t["title_site"] != t["title"]]
        if diff:
            rep.append(f"- **{W}**: {len(diff)} titles take the store spelling ({diff[0]['title_site']} -> {diff[0]['title']}, ...).")

    # ---- blanks
    for a in albums:
        aid, W, official = a["id"], a["title"], a.get("channel") == "official"
        allinstr = all(t.get("instrumental") for t in a["tracks"])
        for f in ALBUM_BLANKS:
            if a.get(f) in (None, "", []):
                if f == "upc" and not official: continue
                if f == "language" and allinstr: continue
                rows.append({"album_id": aid, "album": W, "n": "", "track": "", "field": f, "value": "", "hint": HINT[f]})
        for f in ("composer", "lyricist", "producer", "mixing", "mastering", "ai_use"):
            rows.append({"album_id": aid, "album": W, "n": "all", "track": "(every track; fill per track below only if it differs)",
                         "field": f, "value": "", "hint": HINT[f]})
        for t in a["tracks"]:
            for f in TRACK_BLANKS:
                if t.get(f) not in (None, "", []): continue
                if f == "isrc" and t.get("channel") != "official": continue
                if f in ("lyricist", "lyrics", "language") and t.get("instrumental"): continue
                rows.append({"album_id": aid, "album": W, "n": t["n"], "track": t["title"], "field": f, "value": "",
                             "hint": HINT[f]})

    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "blanks.csv", "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=["album_id", "album", "n", "track", "field", "value", "hint"])
        w.writeheader(); w.writerows(rows)
    (OUT / "report.md").write_text("# Catalogue check\n\n" + "\n".join(rep) + "\n")
    print("\n".join(rep)); print(f"\n{len(rows)} blanks in blanks.csv")


if __name__ == "__main__":
    main()
