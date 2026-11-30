#!/usr/bin/env python3
"""Estimate tempo (BPM) and musical key for every track from its best source file.
Every value is an ESTIMATE (librosa beat tracker; Krumhansl-Schmuckler key profiles on CQT chroma)
and is stored with its confidence so a page can say "about 122 BPM, estimated".

  .venv/bin/python tools/measure_audio.py [--jobs 3]
Reads build-cache/music/sources.json; writes build-cache/music/measured.json (resumable).
"""
import argparse, concurrent.futures as cf, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "build-cache" / "music" / "measured.json"
NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]


def measure(path):
    import numpy as np, librosa
    y, sr = librosa.load(path, sr=22050, mono=True)
    onset = librosa.onset.onset_strength(y=y, sr=sr)
    tempo, beats = librosa.beat.beat_track(onset_envelope=onset, sr=sr)
    tempo = float(np.atleast_1d(tempo)[0])
    # beat regularity: share of inter-beat intervals within 5 % of the median
    ibi = np.diff(librosa.frames_to_time(beats, sr=sr))
    reg = float(np.mean(np.abs(ibi - np.median(ibi)) < 0.05 * np.median(ibi))) if len(ibi) > 8 else 0.0
    chroma = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(y), sr=sr).mean(axis=1)
    scores = []
    for i in range(12):
        for mode, prof in (("major", MAJ), ("minor", MIN)):
            scores.append((float(np.corrcoef(chroma, np.roll(prof, i))[0, 1]), f"{NOTES[i]} {mode}"))
    scores.sort(reverse=True)
    return {"bpm": round(tempo, 1), "bpm_regularity": round(reg, 2),
            "key": scores[0][1], "key_corr": round(scores[0][0], 3), "key_margin": round(scores[0][0] - scores[1][0], 3),
            "method": "librosa 0.11 beat_track; Krumhansl-Schmuckler on CQT chroma"}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--jobs", type=int, default=3); args = ap.parse_args()
    src = json.loads((ROOT / "build-cache" / "music" / "sources.json").read_text())
    done = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = [(a, n, s["path"]) for a, v in src.items() for n, s in v.items() if s and f"{a}/{n}" not in done]
    print(len(todo), "to measure", flush=True)
    with cf.ProcessPoolExecutor(args.jobs) as ex:
        futs = {ex.submit(measure, p): (a, n) for a, n, p in todo}
        for i, f in enumerate(cf.as_completed(futs)):
            a, n = futs[f]
            try:
                done[f"{a}/{n}"] = f.result()
            except Exception as e:
                done[f"{a}/{n}"] = {"error": str(e)}
            if i % 10 == 0 or i == len(todo) - 1:
                OUT.write_text(json.dumps(done, indent=1)); print(i + 1, "/", len(todo), flush=True)
    OUT.write_text(json.dumps(done, indent=1))


if __name__ == "__main__":
    main()
