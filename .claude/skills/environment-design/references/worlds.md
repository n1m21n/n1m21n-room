# World families

A film with several locations (dream worlds, levels of a product story, chapters of an explainer, scenes of
a music video) must feel like one film. Each world keeps its own subject; the *style* connects them.

## 1. The family axes

| Axis | Shared how | Example |
|---|---|---|
| Palette | one family palette; each world uses a subset + at most 1 world accent | 12-colour psychedelic set; one acid mint accent |
| Sky / background motif | one generator with per-world parameters | concentric wavy rings radiating from the portal |
| Ground motif | one generator | op-art stripes that follow the ground edge and widen toward camera |
| Frame / portal motif | identical rim on every portal | glow + cream ring + ink |
| Line | same weights per class across worlds | world ink 2.6, portal rim 4.5, characters 6 |
| Texture | same grain / plates everywhere | riso plates + pixel grain |
| Light direction | same key side | screen left |
| Scale cue | a recurring figure or object at known size | a tiny human figure, the lead creature |

Rule: share **at least 3 axes** (palette + one motif + texture is the minimum). Vary **only the subject**
(door, boat, eye, volcano, head) and the arrangement.

## 2. Designing a family

1. Write the family sentence: "every world = <palette>, <sky motif> radiating from <portal>, <ground motif>,
   <rim>; each world's subject = <list>".
2. Build the shared generators first (sky, ground, rim, palette dict). Worlds call them with parameters.
3. Per world: one subject, one composition (where the portal sits), one world accent (optional).
4. Family sheet: every world side by side at the same size, in film order. Check the family at 25%.
5. Then the transitions (portals.md).

## 3. Shared generator parameters

| Generator | Parameters per world | Constant across worlds |
|---|---|---|
| Ring sky | centre (= portal centre), squash (0.6-0.9), ring set (hot / dark), flow speed | ring count, wobble amount, colours from the palette |
| Ground | top edge shape (wavy amp, frequency), fill, stripe colour | stripe spacing growth (e.g. 1.2x per stripe), stripe alpha, ink |
| Night (portal fallback) | seed | star shape, moon shape |
| Rim | path | glow widths and colours (e.g. 34 / 18 / 9 px + ink) |

Hot vs dark ring sets: skies use the hot set (warm, saturated); walls, interiors and space use the dark set
(deep blues / plums) - the same generator, two palettes, so walls still belong.

## 4. Variety inside the family

| Vary | Keep |
|---|---|
| subject and its scale | palette family |
| portal shape (door, boat sail, eye, mouth) | rim treatment |
| portal position in frame (thirds, centre) | sky radiates from it |
| world accent (one colour) | ground generator |
| ground silhouette | line and texture |

## 5. Dream / surreal worlds

| Rule | Value |
|---|---|
| Logic | each world has one surreal idea (a man whose body is sky, a giant eye over poppies, melting eyes over a sea) |
| Refs | match the structure of each ref (what is where), then pull it into the family palette |
| Reality anchor | the lead character keeps its model (same design, same line) in every world |
| Motion | something flows toward the portal (rings flow inward, ground stripes scroll) so the eye is pulled to the next world |
| Brightest point | the portal is the brightest, most contrasted spot - it is where the eye goes next |
| Last world | can be "home" (the real room) to close the loop |

## 6. Checks

| Check | Pass |
|---|---|
| Family sheet at 25% | reads as one series |
| Palette count | each world uses only family colours + <= 1 accent |
| Portal brightest | max local contrast in each world is at the portal rim |
| Lead on model | the lead character in each world matches its sheet |
| Phone size | each world's subject reads at 375 px wide |

## Case: ek-pinjare-mai dream worlds (r8 rule, r11 2D port)

- r7 worlds had per-world colours (pastel, umber, teal, sand) and read as unrelated films. Owner r8: one
  psychedelic style.
- `lib/dream2d.py`: `PSY` palette (deep, ind, plum, vio, mag, ora, sun, cream, lav, pink, mint, teal ...),
  `RING_HOT` for skies / `RING_DARK` for walls and space, `ring_sky(cx, cy)` centred on each world's portal,
  `ground()` op-art stripes (gap x1.2 per stripe), shared `rim()` (sun 34 px @0.35, orange 18 @0.55, cream 9,
  ink 4.5). Worlds in film order R6 sky man -> R1 door -> R2 boat -> R3 eye -> R4 melt -> R7 sky head -> room.
  Focus: snake A, portal B (brightest), world C (ink 2.6, rings no ink).
