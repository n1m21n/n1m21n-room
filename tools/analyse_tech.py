#!/usr/bin/env python3
"""Measure the technical side of every track for the "technical details" charts on album and track pages.

  .venv/bin/python tools/analyse_tech.py [--jobs 3]

Measures the download MP3 (build-cache/dl, the file people get), so every number describes a real file:
  loudness   integrated LUFS, loudness range (LU) and true peak (dBTP), ffmpeg ebur128 (EBU R128 / ITU-R BS.1770)
  curve      short-term loudness (3 s window) over the track, 64 points
  spectrum   long-term average spectrum, Welch PSD on the mono sum, 40 log-spaced bands 20 Hz - 20 kHz, dB
  bands      share of energy in 7 named bands (sub, bass, low mid, mid, high mid, presence, air), percent
  stereo     left/right correlation (1 = mono, 0 = unrelated) and side-to-mid energy ratio (dB)
  plr        peak-to-loudness ratio, true peak minus integrated loudness (dB)
These are measurements of the file, not estimates; BPM and key stay in measured.json and are estimates.
A 128k original-release file has no content above about 16 kHz: the spectrum shows that, it is not a fault.
Writes site/catalog/tech.json (resumable: tracks whose file sha256 is unchanged are skipped).
"""
import argparse, concurrent.futures as cf, json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DL = ROOT / "build-cache" / "dl"
OUT = ROOT / "site" / "catalog" / "tech.json"
BANDS = [("sub", 20, 60), ("bass", 60, 250), ("low mid", 250, 500), ("mid", 500, 2000),
         ("high mid", 2000, 4000), ("presence", 4000, 6000), ("air", 6000, 20000)]
SR = 44100


def ebur(path):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    err = p.stderr
    short = [float(m) for m in re.findall(r"S:\s*(-?[\d.]+|-inf)", err.replace("-inf", "-120"))]
    summ = err[err.rfind("Summary:"):]
    g = lambda k: float(re.search(k + r":\s*(-?[\d.]+|-inf)", summ).group(1).replace("-inf", "-120"))
    return {"lufs": g(r"I"), "lra": g(r"LRA"), "tp": g(r"Peak")}, short


def pcm(path):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def measure(path):
    import numpy as np
    from scipy.signal import welch
    loud, short = ebur(path)
    x = pcm(path)
    mono, side = x.mean(axis=1), (x[:, 0] - x[:, 1]) / 2
    f, psd = welch(mono, fs=SR, nperseg=8192)
    edges = np.geomspace(20, 20000, 41)
    spec = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        sel = (f >= lo) & (f < hi)
        spec.append(float(psd[sel].mean()) if sel.any() else 1e-20)
    spec = 10 * np.log10(np.maximum(np.array(spec), 1e-20))
    spec = np.maximum(spec - spec.max(), -90)
    total = psd[(f >= 20) & (f < 20000)].sum()
    bands = {n: round(float(100 * psd[(f >= lo) & (f < hi)].sum() / total), 1) for n, lo, hi in BANDS}
    l, r = x[:, 0], x[:, 1]
    corr = float(np.corrcoef(l, r)[0, 1]) if l.std() > 0 and r.std() > 0 else 1.0
    side_mid = 10 * np.log10(max(float((side ** 2).mean()), 1e-20) / max(float((mono ** 2).mean()), 1e-20))
    # short-term loudness, 10 values a second from ebur128; skip the first 3 s while the window fills
    s = np.array(short[30:] or short, dtype=float)
    curve = [round(float(c.max()), 1) for c in np.array_split(s, 64)] if len(s) >= 64 else [round(float(v), 1) for v in s]
    return {"lufs": loud["lufs"], "lra": loud["lra"], "tp": loud["tp"], "plr": round(loud["tp"] - loud["lufs"], 1),
            "curve": curve, "spectrum": [round(float(v), 1) for v in spec], "bands": bands,
            "stereo": {"corr": round(corr, 2), "side_mid_db": round(float(side_mid), 1)}}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--jobs", type=int, default=3); args = ap.parse_args()
    man = json.loads((DL / "manifest.json").read_text())
    done = json.loads(OUT.read_text()) if OUT.exists() else {"tracks": {}}
    done.setdefault("tracks", {})
    done["method"] = ("Measured from each download MP3. Loudness: ffmpeg ebur128 (EBU R128, ITU-R BS.1770), true peak 4x oversampled. "
                      "Spectrum: Welch PSD (8192-point) of the mono sum, 40 log bands 20 Hz-20 kHz, dB relative to the loudest band. "
                      "Curve: short-term loudness (3 s window), 64 points.")
    done["spectrum_edges_hz"] = [round(v) for v in __import__("numpy").geomspace(20, 20000, 41)]
    done["bands"] = [[n, lo, hi] for n, lo, hi in BANDS]
    jobs = []
    for aid, a in man.items():
        for n, d in a.get("tracks", {}).items():
            key = f"{aid}/{n}"
            if done["tracks"].get(key, {}).get("sha256") != d["sha256"]:
                jobs.append((key, DL / d["file"], d))
    print(f"{len(jobs)} to measure")
    with cf.ProcessPoolExecutor(args.jobs) as ex:
        futs = {ex.submit(measure, p): (k, d) for k, p, d in jobs}
        for i, fu in enumerate(cf.as_completed(futs), 1):
            k, d = futs[fu]
            try:
                done["tracks"][k] = {"sha256": d["sha256"], "file_kbps": int(d["quality"]), **fu.result()}
                print(f"{i}/{len(jobs)} {k} {done['tracks'][k]['lufs']} LUFS", flush=True)
            except Exception as e:
                print(f"{i}/{len(jobs)} {k} FAILED {e}", flush=True)
            if i % 10 == 0:
                OUT.write_text(json.dumps(done, separators=(",", ":")) + "\n")
    OUT.write_text(json.dumps(done, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
