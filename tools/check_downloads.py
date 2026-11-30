#!/usr/bin/env python3
"""Check every download against the catalogue. Exit 1 on any failure.

  .venv/bin/python tools/check_downloads.py

Per track: file exists and matches manifest sha256; ID3v2.4 title / artist / album / track number /
date / ℗ / cover art match the catalogue; ISRC present exactly when it should be; BPM and key only as
"(estimate)" frames; audio length within 1.5 s of the catalogue (or of its source file when the
lengths are known to differ); 320k CBR when made from a master, else the source's own bitrate.
Per album: zip holds every track byte-for-byte plus cover.jpg and about.txt.
"""
import hashlib, json, subprocess, sys, zipfile
from pathlib import Path
from mutagen.id3 import ID3

ROOT = Path(__file__).resolve().parent.parent
CAT = ROOT / "site" / "catalog"
BC = ROOT / "build-cache"
DL = BC / "dl"
fails, checked = [], 0


def ok(cond, msg):
    if not cond:
        fails.append(msg)


def probe(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
                        "stream=bit_rate,codec_name:format=duration", "-of", "json", str(p)], capture_output=True, text=True)
    d = json.loads(r.stdout)
    return d["streams"][0], float(d["format"]["duration"])


manifest = json.loads((DL / "manifest.json").read_text())
sources = json.loads((BC / "music" / "sources.json").read_text())
for aid in json.loads((CAT / "order.json").read_text()):
    a = json.loads((CAT / "albums" / f"{aid}.json").read_text())
    m = manifest.get(aid)
    ok(m is not None, f"{aid}: missing from manifest")
    if not m:
        continue
    for t in a["tracks"]:
        W = f"{a['title']} #{t['n']} {t['title']}"
        e = m["tracks"].get(str(t["n"]))
        p = DL / e["file"]
        ok(p.exists(), f"{W}: file missing")
        if not p.exists():
            continue
        checked += 1
        b = p.read_bytes()
        ok(hashlib.sha256(b).hexdigest() == e["sha256"], f"{W}: sha256 differs from manifest")
        tg = ID3(p)
        g = lambda k: str(tg[k].text[0]) if k in tg else None
        ok(tg.version[:2] == (2, 4), f"{W}: not ID3v2.4")
        ok(g("TIT2") == t["title"], f"{W}: title tag {g('TIT2')!r}")
        ok((g("TPE1") or "").startswith(t["artist"]), f"{W}: artist tag {g('TPE1')!r}")
        for f in t.get("featured") or []:
            ok(f in (g("TPE1") or ""), f"{W}: featured {f} missing from artist tag")
        ok(g("TALB") == a["title"], f"{W}: album tag {g('TALB')!r}")
        ok(g("TRCK") == f"{t['n']}/{len(a['tracks'])}", f"{W}: track tag {g('TRCK')!r}")
        ok(g("TDRC") == a["released"], f"{W}: date tag {g('TDRC')!r}")
        if a.get("copyright_p"):
            ok(g("TCOP") == a["copyright_p"], f"{W}: ℗ tag {g('TCOP')!r}")
        ok(any(k.startswith("APIC") for k in tg), f"{W}: no cover art")
        src = sources[aid][str(t["n"])]
        want_isrc = t.get("isrc") if not src.get("dur_mismatch") else None
        ok(g("TSRC") == want_isrc, f"{W}: ISRC tag {g('TSRC')!r}, expected {want_isrc!r}")
        ok("TBPM" not in tg and "TKEY" not in tg, f"{W}: BPM/key written as fact")
        st, dur = probe(p)
        ref = src["dur"] if src.get("dur_mismatch") else t["dur"]
        ok(abs(dur - ref) <= 1.5, f"{W}: length {dur:.1f}s vs {ref}s")
        kbps = round(int(st.get("bit_rate") or 0) / 1000)
        if e["from_master"]:
            ok(kbps == 320, f"{W}: {kbps}k, expected 320k from master")
        else:
            ok(abs(kbps - src["kbps"]) <= 8, f"{W}: {kbps}k, source was {src['kbps']}k (re-encoded?)")
    z = DL / m["zip"]["file"]
    ok(z.exists(), f"{aid}: zip missing")
    if z.exists():
        with zipfile.ZipFile(z) as zf:
            names = zf.namelist()
            mp3s = sorted(n for n in names if n.endswith(".mp3"))
            ok(len(mp3s) == len(a["tracks"]), f"{aid}: zip has {len(mp3s)} tracks, album has {len(a['tracks'])}")
            for t, n in zip(a["tracks"], mp3s):
                ok(zf.read(n) == (DL / m["tracks"][str(t["n"])]["file"]).read_bytes(), f"{aid}: zip copy of #{t['n']} differs")
            ok(any(n.endswith("cover.jpg") for n in names) and any(n.endswith("about.txt") for n in names),
               f"{aid}: zip lacks cover.jpg or about.txt")

print(f"{checked} tracks checked, {len(fails)} failures")
for f in fails:
    print(" -", f)
sys.exit(1 if fails else 0)
