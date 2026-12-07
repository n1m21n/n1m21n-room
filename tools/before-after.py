"""Before / after sheet: one row per still, the plain one left, the changed one right (plan 20's detail pass).
  python3 tools/before-after.py OUT.png "stills/lab-office-plain-*.png" "stills/lab-office-[0-9]*.png" [--w 640] [--title office]
Rows pair by the number at the end of each name (lab-office-plain-3 with lab-office-3)."""
import glob, re, sys, argparse
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('before'); ap.add_argument('after'); ap.add_argument('--w', type=int, default=640)
ap.add_argument('--title', default=''); ap.add_argument('--labels', default='before,after')
a = ap.parse_args()
num = lambda p: int(re.findall(r'(\d+)\.png$', p)[0])
B = {num(f): f for f in glob.glob(a.before)}; A = {num(f): f for f in glob.glob(a.after)}
keys = sorted(set(B) & set(A))
if not keys: sys.exit('no pairs')
first = Image.open(B[keys[0]]); w = a.w; h = round(first.height * w / first.width); pad, top = 8, (44 if a.title else 30)
sheet = Image.new('RGB', (2 * w + 3 * pad, top + len(keys) * (h + pad)), '#0A0618'); d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 16); big = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 22)
except OSError: font = big = ImageFont.load_default()
if a.title: d.text((pad, 8), a.title, fill='#F1E9D2', font=big)
lb = a.labels.split(',')
for i, k in enumerate(keys):
    y = top + i * (h + pad)
    for j, f in enumerate((B[k], A[k])):
        x = pad + j * (w + pad); sheet.paste(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
        d.rectangle([x, y, x + 150, y + 24], fill='#0A0618'); d.text((x + 6, y + 3), f'#{k} {lb[j]}', fill='#F6E27A', font=font)
sheet.save(a.out); print(a.out, sheet.size)
