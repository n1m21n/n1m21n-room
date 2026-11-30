#!/usr/bin/env python3
"""Build the download files: one tagged MP3 per track and one zip per album.

  .venv/bin/python tools/build_downloads.py [--jobs 3]

Audio   lossless master -> MP3 CBR 320k (LAME). Lossy-only source -> the original MP3 frames copied
        untouched (never re-encoded or upscaled); its real bitrate is recorded in the manifest.
Tags    ID3v2.4 from the catalogue: title, artists (feat.), album, track n/total, original date, genre,
        ISRC, UPC (TXXX BARCODE), label, ℗ line, language, credits, lyrics, cover art, page URL.
        BPM and key are written only as TXXX "... (estimate)" frames, never as TBPM / TKEY.
Output  build-cache/dl/<album>/<nn>-<track>.mp3, build-cache/dl/<album>/<zip name>.zip,
        build-cache/dl/manifest.json (sizes, sha256, source quality: the site reads this).
Audio is cached in build-cache/dl/.audio, so re-tagging after a catalogue edit takes seconds.
"""
import argparse, concurrent.futures as cf, hashlib, io, json, shutil, subprocess, zipfile
from pathlib import Path
from mutagen.id3 import (ID3, APIC, COMM, TALB, TCOM, TCON, TCOP, TDOR, TDRC, TEXT, TIT2, TLAN, TPE1,
                         TPE2, TPUB, TRCK, TSRC, TXXX, USLT, WCOP, WOAR, WOAS)
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CAT = ROOT / "site" / "catalog"
BC = ROOT / "build-cache"
DL = BC / "dl"
AUD = DL / ".audio"
SITE = "https://naman.infinitedevices.org"
LANG = {"hindi": "hin", "english": "eng", "zxx": "zxx", "hin": "hin", "eng": "eng"}


def make_audio(src, dst):
    if dst.exists():
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_suffix(".tmp.mp3")
    if src["lossless"]:
        args = ["-c:a", "libmp3lame", "-b:a", "320k", "-ar", str(min(src["rate"], 48000))]
    else:
        assert src["codec"] == "mp3", src        # only MP3 sources are copied as they are
        args = ["-c:a", "copy"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src["path"], "-map", "0:a:0", *args,
                    "-map_metadata", "-1", "-id3v2_version", "0", "-write_xing", "1", str(tmp)], check=True)
    tmp.replace(dst)


def cover_jpeg(aid):
    out = DL / ".covers" / f"{aid}.jpg"
    if not out.exists():
        out.parent.mkdir(parents=True, exist_ok=True)
        src = BC / f"{aid}.jpg"
        im = Image.open(src if src.exists() else ROOT / "site" / "public" / "media" / "covers" / f"{aid}-1000.webp").convert("RGB")
        im.thumbnail((1000, 1000)); im.save(out, "JPEG", quality=90, optimize=True)
    return out.read_bytes()


def page_url(a, t=None):
    return f"{SITE}/music/{a['id']}/" + (f"{t['id']}/" if t else "")


def tag(path, a, t, total, src, meas, art):
    tags = ID3()
    feat = t.get("featured") or []
    tags.add(TIT2(encoding=3, text=t["title"]))
    tags.add(TPE1(encoding=3, text=t["artist"] + (" feat. " + ", ".join(feat) if feat else "")))
    tags.add(TPE2(encoding=3, text=a["artist"]))
    tags.add(TALB(encoding=3, text=a["title"]))
    tags.add(TRCK(encoding=3, text=f"{t['n']}/{total}"))
    tags.add(TDRC(encoding=3, text=a["released"]))
    tags.add(TDOR(encoding=3, text=a["released"]))
    genre = a.get("genre") or (a.get("store_genre") or "").split(" / ")[0]
    if genre: tags.add(TCON(encoding=3, text=genre))
    if t.get("isrc") and not src.get("dur_mismatch"): tags.add(TSRC(encoding=3, text=t["isrc"]))
    if a.get("upc"): tags.add(TXXX(encoding=3, desc="BARCODE", text=a["upc"]))
    if a.get("label"): tags.add(TPUB(encoding=3, text=a["label"]))
    if a.get("copyright_p"): tags.add(TCOP(encoding=3, text=a["copyright_p"]))
    lang = LANG.get((t.get("language") or a.get("language") or "").lower())
    if lang: tags.add(TLAN(encoding=3, text=lang))
    if t.get("composer"): tags.add(TCOM(encoding=3, text=t["composer"]))
    if t.get("lyricist"): tags.add(TEXT(encoding=3, text=t["lyricist"]))
    if t.get("lyrics"): tags.add(USLT(encoding=3, lang=lang or "und", desc="", text=t["lyrics"]))
    if t.get("explicit"): tags.add(TXXX(encoding=3, desc="ITUNESADVISORY", text="1"))
    if meas and "bpm" in meas:
        tags.add(TXXX(encoding=3, desc="BPM (estimate)", text=f"{meas['bpm']:.0f}"))
        tags.add(TXXX(encoding=3, desc="KEY (estimate)", text=meas["key"]))
    if a.get("licence"): tags.add(TXXX(encoding=3, desc="LICENSE", text=a["licence"]))
    if a.get("licence_url"): tags.add(WCOP(url=a["licence_url"]))
    tags.add(TXXX(encoding=3, desc="SOURCE QUALITY", text="MP3 320k from lossless master" if src["lossless"]
                  else f"original release MP3 {src['kbps']}k"))
    tags.add(TXXX(encoding=3, desc="RELEASE CHANNEL", text=t["channel"]))
    tags.add(WOAR(url=f"{SITE}/music/"))
    tags.add(WOAS(url=page_url(a, t)))
    tags.add(COMM(encoding=3, lang="eng", desc="", text=f"{t['title']} by {a['artist']}. {page_url(a, t)}"))
    tags.add(APIC(encoding=3, mime="image/jpeg", type=3, desc="Cover", data=art))
    tags.save(path, v2_version=4)


def fname(t):
    return f"{t['n']:02d}-{t['id']}.mp3"


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--jobs", type=int, default=3); args = ap.parse_args()
    order = json.loads((CAT / "order.json").read_text())
    albums = [json.loads((CAT / "albums" / f"{i}.json").read_text()) for i in order]
    sources = json.loads((BC / "music" / "sources.json").read_text())
    mfile = BC / "music" / "measured.json"
    measured = json.loads(mfile.read_text()) if mfile.exists() else {}

    jobs = [(sources[a["id"]][str(t["n"])], AUD / a["id"] / fname(t)) for a in albums for t in a["tracks"]]
    with cf.ThreadPoolExecutor(args.jobs) as ex:
        list(ex.map(lambda j: make_audio(*j), jobs))

    manifest = {}
    for a in albums:
        art, out = cover_jpeg(a["id"]), DL / a["id"]
        out.mkdir(parents=True, exist_ok=True)
        entry = {"tracks": {}}
        for t in a["tracks"]:
            src = sources[a["id"]][str(t["n"])]
            dst = out / fname(t)
            shutil.copyfile(AUD / a["id"] / fname(t), dst)
            tag(dst, a, t, len(a["tracks"]), src, measured.get(f"{a['id']}/{t['n']}"), art)
            b = dst.read_bytes()
            entry["tracks"][t["n"]] = {"file": f"{a['id']}/{fname(t)}", "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest(),
                                       "quality": "320" if src["lossless"] else f"{src['kbps']}", "from_master": src["lossless"]}
        # zip: stored (MP3 does not compress), fixed timestamps so an unchanged album gives the same bytes
        year = a["released"][:4]
        zname = f"naman-{a['id']}-{year}.zip"
        folder = f"Naman - {a['title']} ({year})".replace("/", "-").replace("?", "")
        readme = [f"{a['title']} by {a['artist']} ({a['released']})", page_url(a), ""]
        for t in a["tracks"]:
            readme.append(f"{t['n']:02d}. {t['title']}" + (f"  ISRC {t['isrc']}" if t.get("isrc") else ""))
        readme += ["", a.get("copyright_p") or "", f"UPC {a['upc']}" if a.get("upc") else "",
                   f"Licence: {a['licence']}" if a.get("licence") else "Licence: see " + page_url(a)]
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
            def put(name, data):
                zi = zipfile.ZipInfo(f"{folder}/{name}", (2000, 1, 1, 0, 0, 0)); z.writestr(zi, data)
            for t in a["tracks"]:
                safe = t["title"].replace("/", "-").replace("?", "").replace(":", " -")
                put(f"{t['n']:02d} - {safe}.mp3", (out / fname(t)).read_bytes())
            put("cover.jpg", art)
            put("about.txt", "\n".join(x for x in readme if x is not None).strip() + "\n")
        (out / zname).write_bytes(buf.getvalue())
        entry["zip"] = {"file": f"{a['id']}/{zname}", "bytes": len(buf.getvalue()),
                        "sha256": hashlib.sha256(buf.getvalue()).hexdigest()}
        manifest[a["id"]] = entry
        print(f"{a['title']}: {len(a['tracks'])} tracks, zip {len(buf.getvalue()) / 1e6:.1f} MB", flush=True)
    (DL / "manifest.json").write_text(json.dumps(manifest, indent=1))
    tot = sum(x["bytes"] for e in manifest.values() for x in e["tracks"].values()) + sum(e["zip"]["bytes"] for e in manifest.values())
    print(f"total {tot / 1e9:.2f} GB")


if __name__ == "__main__":
    main()
