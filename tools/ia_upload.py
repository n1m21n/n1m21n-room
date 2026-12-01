#!/usr/bin/env python3
"""Put the releases on archive.org: the tagged MP3s and cover of each album, one item per release.

  .venv/bin/python tools/ia_upload.py               # dry run: lists what would go up, sends nothing
  .venv/bin/python tools/ia_upload.py --go          # upload (asks for the S3 keys from archive.org/account/s3.php)
  .venv/bin/python tools/ia_upload.py --go naraka   # only these albums

Everything comes from the catalogue (site/catalog) and the download manifest; nothing is written by hand here.
Re-running skips files archive.org already holds at the same size. Keys are read from IA_ACCESS / IA_SECRET
or typed at the prompt, and are never stored."""
import argparse, getpass, json, os, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAT = ROOT / "site" / "catalog"
DL = ROOT / "build-cache" / "dl"
SITE = "https://naman.infinitedevices.org"


def item(a):
    return f"n1m21n-{a['id']}"


def metadata(a):
    page = f"{SITE}/music/{a['id']}/"
    about = (a.get("about") or "").replace("\n", "<br>")
    m = [("mediatype", "audio"), ("collection", "opensource_audio"), ("title", a["title"]),
         ("creator", "Naman (n1m21n)"), ("date", a["released"]), ("licenseurl", a["licence_url"]),
         ("description", (about + "<br><br>" if about else "") +
          f'{a["title"]} by Naman (n1m21n). <a href="{page}">{page}</a>')]
    if a.get("upc"):
        m.append(("external-identifier", f"urn:upc:{a['upc']}"))
    seen = {}
    for t in ["n1m21n", "Naman"] + (a.get("tags") or []):
        seen.setdefault(t.lower(), t)
    m += [("subject", t) for t in seen.values()]
    return m


def headers(meta):
    h, n = {}, {}
    for k, v in meta:
        n[k] = n.get(k, 0) + 1
        if not v.isascii() or "\n" in v:
            v = "uri(" + urllib.parse.quote(v) + ")"
        h[f"x-archive-meta{n[k]:02d}-{k}"] = v
    return h


def remote_sizes(identifier):
    with urllib.request.urlopen(f"https://archive.org/metadata/{identifier}", timeout=60) as r:
        return {f["name"]: int(f.get("size", -1)) for f in json.load(r).get("files", [])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("albums", nargs="*")
    ap.add_argument("--go", action="store_true")
    args = ap.parse_args()
    man = json.loads((CAT / "downloads.json").read_text())
    ids = args.albums or sorted(p.stem for p in (CAT / "albums").glob("*.json"))
    plan = []
    for i in ids:
        a = json.loads((CAT / "albums" / f"{i}.json").read_text())
        # a store release goes up as released: its bonus tracks stay on the site and Bandcamp
        keep = {t["n"] for t in a["tracks"] if a["channel"] != "official" or t["channel"] == "official"}
        files = [DL / t["file"] for n, t in sorted(man[i]["tracks"].items(), key=lambda kv: int(kv[0])) if int(n) in keep]
        files.append(ROOT / "site" / "public" / a["cover"]["1000"])
        missing = [f for f in files if not f.is_file()]
        if missing:
            sys.exit(f"{i}: missing {missing[0]} (run tools/build_downloads.py)")
        plan.append((a, files))
    total = sum(f.stat().st_size for _, fs in plan for f in fs)
    for a, files in plan:
        print(f"https://archive.org/details/{item(a)}  {a['title']}  {len(files) - 1} tracks + cover")
    print(f"{len(plan)} items, {total / 1e6:.0f} MB")
    if not args.go:
        print("dry run: nothing sent (add --go)")
        return
    key = (os.environ.get("IA_ACCESS") or getpass.getpass("IA access key: ")).strip()
    secret = (os.environ.get("IA_SECRET") or getpass.getpass("IA secret key: ")).strip()
    for a, files in plan:
        have, meta = remote_sizes(item(a)), headers(metadata(a))
        for n, f in enumerate(files):
            name = "cover" + f.suffix if n == len(files) - 1 else f.name
            if have.get(name) == f.stat().st_size:
                continue
            req = urllib.request.Request(
                f"https://s3.us.archive.org/{item(a)}/{urllib.parse.quote(name)}", data=f.read_bytes(), method="PUT",
                headers={"authorization": f"LOW {key}:{secret}", "x-archive-auto-make-bucket": "1", **meta})
            try:
                urllib.request.urlopen(req, timeout=600).close()
            except urllib.error.HTTPError as e:
                sys.exit(f"{item(a)}/{name}: HTTP {e.code} {e.read()[:300]!r}\nRun again to resume.")
            print("up", item(a), name)
    print("done")


main()
