#!/usr/bin/env python3
"""Derive each album page's theme from its cover, and make social-preview JPEGs.

  .venv/bin/python tools/album_themes.py

Theme = ground, surface, ink (text), muted text, accent, accent ink (text on accent), label colours for the
record. Every text pair is pushed in lightness until it meets WCAG contrast (body >= 7:1, muted >= 4.5:1,
accent text >= 4.5:1), so a theme can never make text unreadable. Writes site/catalog/themes.json and
site/public/media/covers/<id>-og.jpg (1200x630, cover centred on its own ground colour).
"""
import colorsys, json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CAT = ROOT / "site" / "catalog"
COV = ROOT / "site" / "public" / "media" / "covers"


def lum(c):
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (f(x / 255) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def hls(c):
    return colorsys.rgb_to_hls(*(x / 255 for x in c))


def rgb(h, l, s):
    return tuple(round(x * 255) for x in colorsys.hls_to_rgb(h, max(0, min(1, l)), max(0, min(1, s))))


def push(fg, bg, target):
    """Move fg's lightness away from bg until the pair reaches the target contrast."""
    h, l, s = hls(fg)
    up = lum(bg) < 0.18
    for _ in range(100):
        c = rgb(h, l, s)
        if contrast(c, bg) >= target:
            return c
        l += 0.01 if up else -0.01
    return (255, 255, 255) if up else (10, 6, 24)


hexc = lambda c: "#%02x%02x%02x" % c


def theme(img):
    small = img.convert("RGB").resize((96, 96))
    q = small.quantize(8, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    cols = [(n, tuple(pal[i * 3:i * 3 + 3])) for n, i in sorted(q.getcolors(), reverse=True)]
    # a cover with a large black area reads as a dark record even when a light colour is the biggest cluster
    darkest = min(cols, key=lambda c: lum(c[1]))
    dark_share = sum(n for n, c in cols if lum(c) < 0.05) / sum(n for n, _ in cols)
    ground = darkest[1] if dark_share >= 0.25 else cols[0][1]
    gh, gl, gs = hls(ground)
    dark = lum(ground) < 0.18
    # keep the ground's hue but settle its lightness so long text sits well on it
    ground = rgb(gh, min(gl, 0.16) if dark else max(gl, 0.88), min(gs, 0.6))
    surface = rgb(gh, hls(ground)[1] + (0.06 if dark else -0.05), min(gs, 0.6))
    # accent: the most saturated colour that is not the ground
    vivid = lambda c: hls(c[1])[2] * (1 - abs(hls(c[1])[1] - 0.55)) * (0.4 + min(c[0], 2000) / 2000)
    rest = [c for c in cols if c[1] != ground]
    acc = max(rest, key=vivid)[1]
    second = max((c for c in rest if c[1] != acc), key=vivid)[1]
    ink = push(rgb(gh, 0.92 if dark else 0.1, 0.25), ground, 7)
    muted = push(rgb(gh, 0.7 if dark else 0.35, 0.2), ground, 4.5)
    accent = push(acc, ground, 3)                 # accent as a fill / border / large text
    accent_text = push(acc, ground, 4.5)          # accent used for small text
    on_accent = (10, 6, 24) if contrast((10, 6, 24), accent) >= contrast((255, 255, 255), accent) else (255, 255, 255)
    t = {"scheme": "dark" if dark else "light", "ground": ground, "surface": surface, "ink": ink, "muted": muted,
         "accent": accent, "accent_text": accent_text, "on_accent": on_accent, "label": acc, "label_ring": second}
    checks = {"ink": contrast(ink, ground), "muted": contrast(muted, ground), "accent_text": contrast(accent_text, ground),
              "on_accent": contrast(on_accent, accent)}
    assert checks["ink"] >= 7 and checks["muted"] >= 4.5 and checks["accent_text"] >= 4.5 and checks["on_accent"] >= 4.5, checks
    out = {k: hexc(v) if isinstance(v, tuple) else v for k, v in t.items()}
    out["contrast"] = {k: round(v, 1) for k, v in checks.items()}
    return out


def main():
    themes = {}
    for aid in json.loads((CAT / "order.json").read_text()):
        img = Image.open(COV / f"{aid}-1000.webp")
        th = theme(img)
        themes[aid] = th
        og = Image.new("RGB", (1200, 630), th["ground"])
        c = img.convert("RGB").resize((560, 560), Image.LANCZOS)
        og.paste(c, (320, 35))
        og.save(COV / f"{aid}-og.jpg", "JPEG", quality=86, optimize=True)
        print(f"{aid:28s} {th['scheme']:5s} ground {th['ground']} accent {th['accent']} {th['contrast']}")
    (CAT / "themes.json").write_text(json.dumps(themes, indent=1) + "\n")


if __name__ == "__main__":
    main()
