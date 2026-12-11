# Texture: grain, paper, halftone, riso, misregistration

Texture is the cheapest way to make code-drawn frames look made. It is also the fastest way to make them
look noisy. Every texture layer gets four numbers in the bible: **type, amplitude, anchor, cadence**.

## 1. The anchor decision (do this first)

| Anchor | Moves with | Looks like | Use for |
|---|---|---|---|
| Object | the object (translate / rotate / scale with it) | the thing is made of this material | fabric, wood, snake scales, collage scraps, painted backgrounds that pan |
| Screen, static | nothing (fixed to the frame) | the film is printed on this paper | paper tooth, print grain, vignette |
| Screen, boiling | nothing, re-seeded on twos | hand-made frames | pixel/film grain, riso coverage mottle |
| World (camera-locked) | the background plate under a 2D camera | texture on the set | floor ticks, wall grain under pans |

Rules:
- A texture that is *neither* (e.g. screen noise inside a moving object's clip mask) **swims**: the
  object slides over the texture. Only allowed if the bible says "printed look" and it applies to every object.
- Re-seed screen grain on twos (12 fps), never on ones. On a loop, the grain seed at the last frame must
  match frame 0 (or freeze grain for the loop frames).
- Static paper tooth: built once per resolution; optionally shift it by a few px on twos to boil without crawling.

## 2. Grain types

| Type | Recipe | Amplitude (on 0-1 RGB) | Character |
|---|---|---|---|
| Pixel (digital) | per-pixel normal noise, same on R G B | 0.025-0.04 | clean, crisp, "digital print" |
| Paper tooth | blurred pores (sigma ~1.2 px) + horizontal fibres (sigma 0.6 x 9 px), multiplicative | 0.03-0.05 | printed on paper; stays put |
| Film / silver | blurred noise sigma ~0.8 px, strongest in midtones: amp x (0.35 + 2.6 L(1-L)) | 0.04-0.06 | cinematic, analog |
| Ink stipple | blurred noise, thresholded: light drop-outs in darks, dark specks in lights | 0.15-0.22 on the tails | riso / screen print |

Scale every sigma with output width (`k = width / 1920`). Grain that is right at 1080 is mush at 4K
unless scaled. Check grain at 100% crop AND at phone size: at 375 px wide it must still be invisible as noise and visible as texture.

## 3. Paper

- Paper colour is a palette entry (e.g. #F1E6D6 warm, #F4EFE8 cool), not white.
- Dark films printed "on black paper": use a near-black (#07040F - #140B52) and let ink coverage mottle lift it.
- Paper fibre direction: horizontal (fibres ~9x longer than wide). One direction for the whole film.

## 4. Halftone

| Parameter | Default | Notes |
|---|---|---|
| Dot pitch | 6-10 px at 1080 (scale with output) | < 5 px aliases on phone; > 14 px becomes pattern art |
| Angle | 45 deg (single ink); C 15, M 75, Y 0, K 45 for CMYK | different angles per plate avoid moire |
| Where | shade planes only, or a whole plate | full-frame halftone kills readability of small parts |
| Anchor | object (on moving characters) or screen (print look); never mixed in one frame | |
| Shape | round dots default; line screen for engraving; square for retro tech | |

Dots must not boil faster than twos and must not alias at the delivery size (render at 2x and downsample).

## 5. Riso plates

| Element | Rule |
|---|---|
| Plates | 2-4 spot inks; each fill belongs to exactly one plate (or an overprint of two) |
| Ink plate | line art on its own plate (black or one dark ink) |
| Order | lightest ink first, darkest last; overprint = multiply |
| Knockout | a fill clears the ink plate under it, so back lines never show through front parts |
| Coverage | uneven: low-frequency mottle (cells ~24 px, blurred) removing 15-20% ink + 5-8% speckle holes |
| Misregistration | colour plate offset 2-4 px from the ink plate (e.g. dx 3, dy 2 at 1080); constant per shot, or re-rolled per cut; never per frame |
| Fringe | the offset exposes a thin paper/colour edge on one side of every shape: that is the look; do not "fix" it |

Misregistration must scale with output (3 px at 1080 = 4 px at 1440 = 6 px at 4K) and must be clamped at frame edges
(rolled pixels wrap from the opposite edge unless cleared).

## 6. Surface texture on objects

| Texture | Draw as | Anchor |
|---|---|---|
| Hatching | strokes clipped to the shade shape, one direction per surface | object |
| Floor ticks | short ink ticks on big flat areas, 1 per 80-150 px | world |
| Scales, fabric pattern | pattern in object UV / along the body arc length | object |
| Wood grain, marble | pattern in object space, animated only by explicit phase | object |
| Dry-brush highlight | ragged-end white streaks on the lit side | object |

## 7. Tests (every texture change)

| Test | Pass |
|---|---|
| Swim test | 2 stills 12 frames apart during a move: object textures moved with the object |
| Crawl test | diff frames n and n+1 (twos): identical; n and n+2: differ only by grain seed |
| Phone test | downscale to 375 px wide: no moire, no visible pixel noise |
| 100% crop | grain is not blotchy; halftone dots round |
| Loop test | last frame vs frame 0 differ only by codec noise |
| Logo/text | brand marks and text stay readable (texture amplitude on them <= 50% of elsewhere) |
