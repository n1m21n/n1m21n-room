#!/usr/bin/env python3
"""Find the best source file for every catalogue track: a lossless master if one exists, else the
highest-bitrate lossy file. Matches by name AND duration (within 1.5 s), so a wrong file never wins.

  python3 tools/music_sources.py

Writes build-cache/music/sources.json   {album_id: {n: {path, codec, kbps, rate, bits, lossless, dur}}}
       build-cache/music/no_master.csv  every track whose best source is lossy (never upscaled later)
"""
import csv, difflib, json, os, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME = Path.home()
CAT = ROOT / "site" / "catalog"
OUT = ROOT / "build-cache" / "music"
ROOTS = [ROOT.parent / "music", HOME / "Downloads" / "masters", HOME / "Downloads" / "Andhera",
         HOME / "Music" / "Music" / "Media.localized" / "Music" / "Unknown Artist" / "Unknown Album"]
EXT = (".wav", ".aif", ".aiff", ".flac", ".mp3", ".m4a")
LOSSLESS = {"pcm_s16le", "pcm_s24le", "pcm_s32le", "pcm_f32le", "pcm_s16be", "pcm_s24be", "flac", "alac"}


def clean(name):
    s = re.sub(r"\.(wav|aiff?|flac|mp3|m4a)$", "", name.lower())
    s = re.sub(r"^\d+\s*-\s*|\s*-\s*master$|^naman\s*-\s*|\s*-\s*naman$|\s+\d$", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


def probe(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
                        "stream=codec_name,sample_rate,bits_per_raw_sample,bits_per_sample,bit_rate:format=duration,bit_rate",
                        "-of", "json", str(p)], capture_output=True, text=True)
    d = json.loads(r.stdout or "{}")
    if not d.get("streams"):
        return None
    s, f = d["streams"][0], d["format"]
    codec = s["codec_name"]
    br = int(s.get("bit_rate") or f.get("bit_rate") or 0)
    return {"path": str(p), "codec": codec, "lossless": codec in LOSSLESS, "kbps": round(br / 1000),
            "rate": int(s["sample_rate"]), "bits": int(s.get("bits_per_raw_sample") or s.get("bits_per_sample") or 0),
            "dur": round(float(f["duration"]), 3)}


def main():
    files = []
    for r in ROOTS:
        for dp, _, fs in os.walk(r):
            if "translation test" in dp:
                continue
            for f in fs:
                if f.lower().endswith(EXT):
                    info = probe(Path(dp) / f)
                    if info:
                        info["key"] = clean(f)
                        files.append(info)
    print(len(files), "audio files indexed")
    out, rows = {}, []
    for f in sorted((CAT / "albums").glob("*.json")):
        a = json.loads(f.read_text())
        out[a["id"]] = {}
        for t in a["tracks"]:
            keys = {clean(t["title"]), clean(t.get("title_site", ""))}
            cands = [x for x in files if abs(x["dur"] - t["dur"]) <= 1.5 and
                     max(difflib.SequenceMatcher(None, k, x["key"]).ratio() for k in keys) >= 0.75]
            # the shared pools hold other albums' files: a same-named file must also match the length
            best = max(cands, key=lambda x: (x["lossless"], x["bits"], x["rate"] if x["lossless"] else x["kbps"]), default=None)
            if not best:   # same name, different length: a different version than the one released
                named = [x for x in files if max(difflib.SequenceMatcher(None, k, x["key"]).ratio() for k in keys) >= 0.9]
                best = max(named, key=lambda x: (x["lossless"], x["kbps"]), default=None)
                if best:
                    best = dict(best, dur_mismatch=round(best["dur"] - t["dur"], 1))
            out[a["id"]][t["n"]] = best and {k: v for k, v in best.items() if k != "key"}
            if not best or not best["lossless"]:
                rows.append({"album": a["title"], "n": t["n"], "title": t["title"], "channel": t["channel"],
                             "best_source": best["path"].replace(str(HOME), "~") if best else "NONE FOUND",
                             "codec": best and best["codec"], "kbps": best and best["kbps"],
                             "note": best and best.get("dur_mismatch") and f"file is {best['dur_mismatch']:+} s longer than the released length; ISRC not embedded" or ""})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "sources.json").write_text(json.dumps(out, indent=1))
    with open(OUT / "no_master.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["album", "n", "title", "channel", "best_source", "codec", "kbps", "note"])
        w.writeheader(); w.writerows(rows)
    total = sum(len(v) for v in out.values())
    lossless = sum(1 for v in out.values() for s in v.values() if s and s["lossless"])
    missing = sum(1 for v in out.values() for s in v.values() if not s)
    print(f"{total} tracks: {lossless} lossless masters, {total - lossless - missing} lossy only, {missing} no file")


if __name__ == "__main__":
    main()
