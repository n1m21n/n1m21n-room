"""Contact sheet: tile PNGs into one labelled grid for review.
  python3 tools/sheet.py OUT.png "build-cache/review/stills/lab-kitchen-*.png" [--cols 4] [--w 450] [--title "kitchen"]
Labels come from the file name (the part after the last '-' prefix group: lab-kitchen-7 -> #7)."""
import glob, re, sys, argparse
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('pattern'); ap.add_argument('--cols', type=int, default=4)
ap.add_argument('--w', type=int, default=450); ap.add_argument('--title', default='')
a = ap.parse_args()
num = lambda p: int(re.findall(r'(\d+)\.png$', p)[0]) if re.findall(r'(\d+)\.png$', p) else 0
files = sorted(glob.glob(a.pattern), key=num)
if not files: sys.exit('no files: ' + a.pattern)
ims = [Image.open(f).convert('RGB') for f in files]
w = a.w; h = round(ims[0].height * w / ims[0].width); pad, top = 8, (40 if a.title else 8)
rows = (len(ims) + a.cols - 1) // a.cols
sheet = Image.new('RGB', (a.cols * (w + pad) + pad, top + rows * (h + pad)), '#0A0618')
d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 15); big = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 22)
except OSError: font = big = ImageFont.load_default()
if a.title: d.text((pad, 9), a.title, fill='#F1E9D2', font=big)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = pad + (i % a.cols) * (w + pad), top + (i // a.cols) * (h + pad)
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x, y))
    d.rectangle([x, y + h - 24, x + 54, y + h], fill='#0A0618'); d.text((x + 6, y + h - 21), f'#{num(f)}', fill='#F6E27A', font=font)
sheet.save(a.out); print(a.out, sheet.size)
