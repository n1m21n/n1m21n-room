# Style A/B tests

Every look decision is made on a still sheet with labelled variants. Never decide a look in motion, in
words, or by sending one option ("is this ok?" gets "ok" and no information).

## 1. Rules

| # | Rule |
|---|---|
| 1 | **Same frame.** Same pose, same camera, same crop, same seed, same palette (unless palette is the variable) |
| 2 | **2-4 variants.** 2 for a yes/no or this/that; 3 for a range (less / current / more); 4 max (A-D). 5+ = owner fatigue, nobody picks |
| 3 | **One variable at a time.** Line weight OR grain OR palette. Two variables changed = you learn nothing about either |
| 4 | **Label every cell**: letter + plain words ("A  FLAT (NOW)", "B  SKETCH"); the current/shipping option is always marked NOW |
| 5 | **Range around the current value**: e.g. line 0.75x / 1.0x / 1.33x; grain 0.5 / 1.0 / 1.5 |
| 6 | **Show the hard case**, not the easy one: the wide shot where lines get small, the darkest scene, the busiest frame |
| 7 | **Show at final size** plus one 100% crop of the critical area, plus a 25% thumbnail for readability |
| 8 | **Side by side, equal size**, same background, no extra decoration that differs |
| 9 | **Recommend one** in the message (one line why) but let the owner pick |
| 10 | **Log the pick** in the bible A/B record and the BRIEF rounds table the same turn; keep the losing code behind a switch until sign-off |

## 2. Sheet layout

```
TITLE: <VARIABLE> A/B  -  round N  -  what changes, what stays
+---------------+---------------+---------------+
|  A  NOW       |  B  <name>    |  C  <name>    |   row 1: hero frame at final size (e.g. 960x540 each)
+---------------+---------------+---------------+
|  crop A       |  crop B       |  crop C       |   row 2: 100% crop of the critical area (face, hand, grain)
+---------------+---------------+---------------+
|  thumb A      |  thumb B      |  thumb C      |   row 3 (optional): 25% thumbnails or a 2nd shot
+---------------+---------------+---------------+
notes: 1 line per variant (what exactly differs, in numbers)
```

Filename: `out/design/ab_<variable>_r<round>.png` (e.g. `ab_grain_r11.png`).

## 3. What to test, in order

| Order | Variable | Typical variants |
|---|---|---|
| 1 | Family | flat vs ink vs sketch (on the same character + prop + bg patch) |
| 2 | Palette | 2-3 palettes pulled from refs (colour-and-light) |
| 3 | Line weight | 0.75x / 1x / 1.33x of the bible |
| 4 | Shading | 0 / 1 / 2 shade planes |
| 5 | Texture | none / paper / pixel / film / ink stipple |
| 6 | Finish | misregistration 0 / 2 / 4 px; coverage 0 / 10 / 20% |
| 7 | Detail density | per character part (hands, hair) |

Do family and palette before any character sheets; do texture after the characters are drawn (texture
on placeholders tells you nothing).

## 4. Motion A/B (only when the variable is temporal)

Boil cadence, grain cadence, on ones vs twos: render 2-4 s loops of the same shot, play side by side
(hstack) at the same scale, label in the frame. Still sheets cannot show cadence.

## 5. Code pattern

```python
VARIANTS = [("A  NOW", dict(grain="pixel")), ("B  PAPER", dict(grain="paper")),
            ("C  FILM", dict(grain="film")), ("D  INK", dict(grain="ink"))]
cells = []
for label, kw in VARIANTS:
    with style_override(**kw):            # sets the switch, restores it after
        img = render_frame(SHOT, t=T_HARD_CASE, seed=FIXED_SEED)
    cells.append(labelled(img, label))
save_sheet(cells, "out/design/ab_grain_r11.png", title="GRAIN A/B  -  same frame, only grain changes")
```

- The style variable must be a switch in code (`STYLE["grain"]`), not a code edit per variant.
- Fixed seed for everything except the variable.
- Restore the default after each variant (context manager) so a crash does not leave the switch flipped.

## 6. Reading the answer

| Owner says | Do |
|---|---|
| Picks one | lock it; bible + code constant; delete nothing until the final |
| "Between B and C" | one more sheet with B, B+half, C |
| "None" | the variable is wrong; ask what is wrong with the closest one, or go back to refs |
| "All fine" | pick your recommendation, lock it, stop testing that variable |
