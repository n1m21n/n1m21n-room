# Style bible (template)

One file per project: `<project>/STYLE.md` (or a BRIEF section). One sheet image beside it:
`<project>/out/design/style_bible.png`. Copy the template, fill every row with numbers, link every ref.
Update it in the same turn the owner picks anything.

```markdown
# <Project> style bible            version vN   date   signed off: yes/no (round)

## 1. Family
| Item | Value |
|---|---|
| Primary family | e.g. ink line |
| Modifier | e.g. riso finish |
| One sentence | "tapered black brush ink on 3-ink riso, paper grain, on twos" |
| Refs | assets/refs/<topic>/<file> (what each ref is FOR: line? palette? shape?) |
| Not this | 2-3 named looks we reject (e.g. "no glossy gradients, no 3D shading") |

## 2. Palette (budget: N + 1 accent)
| Role | Name | Hex | Where |
|---|---|---|---|
| Paper / bg | | | |
| Shadow plane | | | |
| Light plane | | | |
| Lead A main | | | |
| Lead B main | | | |
| Accent (one) | | | only on: ... |
| Line | | | |
(full palette rules in colour-and-light)

## 3. Line
| Class | Silhouette | Internal | Detail | Colour |
|---|---|---|---|---|
| A focus (characters, product) | px | px | px | |
| B props | px | px | px | |
| C background | px | px | px | |
Taper: end x%, swell y%. Shadow-side weight +z%. Overshoot n px.
Boil: on twos, amplitude 0.xx x width, none under 40 px. Zoom: line stays brush-sized / scales.

## 4. Shapes
| Rule | Value |
|---|---|
| Dominant shape language | circle / square / triangle / S per character and set |
| Corner treatment | radius tokens or sharp |
| Shading planes | count (0/1/2), light direction (e.g. key from screen left, fixed for the film) |
| Highlights | shape type, side |
| Detail density | most detail on: ...; least on: ... |

## 5. Texture
| Layer | Type | Amplitude | Anchor | Cadence |
|---|---|---|---|---|
| Grain | | | screen | twos |
| Paper | | | screen static | - |
| Plates / misregistration | | px | per shot | - |
| Surface | | | object | - |

## 6. Motion feel (look-relevant only)
Characters on twos / ones; camera on ones; FX allowed: yes/no; blur: yes/no; lens distortion: yes/no.

## 7. Do / don't stills
| Do | Don't | Why |
|---|---|---|
| out/design/do_01.png | out/design/dont_01.png | e.g. outline too thick on small hands |

## 8. A/B record
| Round | Variable | Options (A/B/C) | Sheet | Pick | Owner words |
|---|---|---|---|---|---|
```

## Rules for filling it

1. Every number is measured on a sheet, not guessed. Measure outline width on a 100% crop.
2. Every ref link says what the ref is *for* (line, palette, shape, texture). A ref used for everything
   gets copied wholesale.
3. The "Not this" row is mandatory; owners often know what they reject before what they want.
4. Do/don't stills come from the project's own mistakes (from the rounds log), at least 3 pairs by the
   first full cut.
5. The bible sheet image shows: palette chips with names, line weight swatches per class, one character
   head + hand + prop + background patch at final size, and a 25% thumbnail of a full frame.
6. When a change is picked, update the bible first, then the code constants, then re-render the sheets.
7. Keep the bible project-local. General rules belong in this skill; taste belongs in the bible.

## Bible checks (before each review)

| Check | Pass |
|---|---|
| Every palette role used in the last sheets is in the table | yes |
| Measured line widths within +/-15% of the table | yes |
| Accent appears only where listed | yes |
| Texture anchors match the swim/crawl tests | yes |
| Latest A/B pick is in section 8 and in the code constants | yes |
