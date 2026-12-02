# Character creator — pedestrians built from his parts

Status 2026-12-02: built and working in the lane. Nothing deployed, nothing committed.

## What it is

Every pedestrian in the lane is made the way a game's character creator works:

**part → preset → sliders**

- A **seed** picks one preset per part, weighted by sex and age, then nudges that preset's sliders a little.
- Any part, preset or slider can be **pinned** by hand.
- **"his" is always a preset**, so the defaults rebuild him. That is the A/B anchor.
- Each part has its **own sub-seed**, so pinning one part never reshuffles the others.

The old version gave everyone the same head mesh, the same eyes texture and the same hair mesh. That's why they all looked alike.

## Files

| File | What it holds |
|---|---|
| `site/src/creator.js` (new, ~450 lines) | The creator: menus, weights, jitter, head morph, hair builder, face painter, expressions |
| `site/src/crowd.js` | `genPerson(seed, pins)` builds the recipe; `makePerson(base, P)` builds the 3D person from it |
| `site/src/city.js` | Spawns pedestrians in the lane (unchanged; its pins still work) |
| Backup of the old crowd | scratchpad `crowd.js.bak` (temporary) |

## The parts

| Part | Presets | Sliders |
|---|---|---|
| Face shape | his, round, oval, square, heart, long, diamond, pear | width, length, skull, forehead, cheek, jaw, point (chin taper), chin, depth |
| Eyes | his, almond, round, narrow, droopy, upturned, hooded, big, dots | w, h, box (boxy↔round), bot (lower curve), tilt, pupil, patch (lid block), gap, y, iris colour |
| Brows | his, thick, arched, angled, soft, bushy, uni | w (stroke), len, arch, tilt, lift |
| Nose | his, button, straight, wide, pointy, roman, snub | len, w, hook, tip |
| Mouth | spiral (his), line, lips, small, wide | w, y, col |
| Ears | — | size, stick (how far they stick out) |
| Hair | his, crop, buzz, sidepart, spiky, slick, curly, afro, receding, horseshoe, bob, long, wavy, bun, ponytail, braid, bald, cap, turban, topi | front / side / back (hairline height), lock, spike, vol, curl, curlF, hang, wave, sweep, tufts, tuftLen, quiff, temples, crown, add (bun / ponytail / braid), cover (cap / turban / topi) |
| Body | slim, average, broad, stocky, heavy, lanky | build, belly, shoulders, h |
| Marks | — | tache, beard (stubble / full), bindi, glasses, blush, mole, freckles, wrinkles |
| Skin, hair colour | from palettes | — |

### Who tends to get what (weights)

- **Kids**: big or round eyes, button or snub nose, bigger head (1.12×), ponytail / bob / crop.
- **Women**: almond / upturned eyes, arched / soft brows, lips; long, wavy, bun, ponytail, braid, bob.
- **Old**: hooded eyes, bushy brows, roman nose, wrinkles, glasses more often; horseshoe, receding, bald, topi, turban; grey / white / henna hair; slight stoop.
- **Men**: his, crop, sidepart, buzz, spiky, curly, slick, cap, turban; tache and beard.
- No tache when the mouth is the spiral.

### Jitter (how far a seed moves each slider off its preset)

Set in `JITTER` in `creator.js`. Examples: eye width ±10 px, nose length ±18 px, jaw ±0.04. The "his" preset is never jittered (except body), so it stays exact.

## How each part is made

### Face shape: real geometry

`headMorph(F)` is a deformation field over his head in model space. It is applied to the **face, the ears and the hair** together, so everything stays attached.

- Width changes by height on the head: forehead (upper), cheek (middle), jaw (lower), point (chin taper).
- Length scales the head vertically. Chin and point extend the bottom; skull lifts the top.
- Depth follows width.
- `morphGeometry` moves the vertices and corrects the normals (inverse-transpose of the field's Jacobian), so toon shading stays clean.
- `morphEar` moves each ear with the field, scales it by `size` and swings it out by `stick`.

### Eyes, brows, nose, mouth: painted in his style

`paintFace(P, expr)` draws a 512² face texture (in 1024 coordinates), fully procedural, in his drawing style:

- **Eyes**: cream lid block, lavender inner half, black lens (bezier; `box` sets the corners), white catchlight, corner ticks, lower cut line when smiling, lashes for women, bags for the old.
- **Brows**: one stroke with arch, tilt and lift. Bushy is hatched; uni joins the two.
- **Nose**: pink shape with one ink edge (`hook` bows it out).
- **Mouth**: his spiral is an Archimedean coil (centre y 752, radius w × 1.15). Other mouths are lines or filled lips at y 768.
- **Layer order**: skin → blush → freckles → beard → wrinkles → nose → eyes → brows → mouth → tache → bindi → mole → glasses.

Face texture map (1024 canvas): eyes y ≈ 446, brows ≈ 382, nose 480–705, mouth ≈ 752–768, chin ≈ 893. The blink band is canvas y 401–512, so eyes must stay inside it.

### Expressions

All his face names work on every face: neutral, calm, content, relieved, bored, drowsy, curious, absorbed, amusement, joyful, delighted, proud, triumph, nostalgia, aesthetic_appreciation, sad, lonely, given_up, frustrated, anxious, uneasy, embarrassed, restless, alarm, awe, dazed, sleep.

Each is a small set of values (`EXPR` in `creator.js`): eye open, smile cut, smile, brow up, brow in, raise, look x / y, mouth open, mouth O, blush.

### Hair: procedural shell

`hairGeometry(H, seed, morph)` builds a shell around his skull (44 columns × 13 rows) from the crown down to the hairline:

- `front / side / back` set where the hairline sits (−1 chin … 1 crown).
- A row of pointed locks (`lock`, `spike`, `sweep`), then `hang` rows for long hair, with `wave`.
- Curl noise (`curl`, `curlF`), a `quiff`, `tufts` (spiky cones), receding `temples`, a bald `crown` (horseshoe).
- `add`: bun, ponytail or braid. `cover`: cap (dome + brim), turban (dome + two crossing wraps), topi.
- Everything is merged into one mesh, follows the head morph, and gets the ink outline.
- "his" keeps his real hair mesh and its highlight (morphed with the head).

## How to use it

```js
import { genPerson, makePerson, loadCrowdBase } from './crowd.js';
const base = await loadCrowdBase();

// fully random from a seed
const p = makePerson(base, genPerson(907));

// pin parts by preset name
genPerson(501, { fem: true, age: 'young', head: 'heart', eyes: 'almond', brows: 'arched', nose: 'button', mouth: 'lips', hair: 'long' });

// pin a preset AND override sliders
genPerson(502, { head: { shape: 'square', jaw: 0.2 }, eyes: { shape: 'hooded', tilt: -10 } });

// him (A/B anchor)
genPerson(500, { head: 'his', eyes: 'his', brows: 'his', nose: 'his', mouth: 'spiral', hair: 'his', skin: '#F7A39F',
  marks: { tache: null, beard: null, glasses: null, mole: null, freckles: false, blush: 0, wrinkles: false, bindi: null } });
```

Other pins: `fem`, `age` (kid / young / mid / old), `h`, `skin`, `hairCol`, `dress`, `top`, `pattern`, `carry`, `mood`, `speed`, `ears: {size, stick}`, `marks: {...}`, `build`, `belly`, `shoulders`.

**To add a new preset**: add one line to the menu in `creator.js` (e.g. `NOSE.hawk = { len: 250, w: 130, hook: 1.6, tip: 0.6 }`) and give it a weight in `W`. Nothing else changes.

## Review stills

In `build-cache/review/stills/`:

| Still | What it shows |
|---|---|
| `cc_faces_a.png`, `cc_faces_b.png` | 8 pinned people side by side: his, heart / almond / long hair, square / hooded / buzz, round / bob, long / narrow / sidepart, pear / droopy / horseshoe, diamond / upturned / bun, oval / dots / afro |
| `cc_crowd_back.png` | 10 random people from seeds only, **from the front** (file names are swapped) |
| `cc_crowd_front.png` | the same 10, **from behind** |
| `cc_his_ab.png` | his preset close up |

## Fixes made along the way

| Problem | Fix |
|---|---|
| Everyone looked the same | Built the creator; each part its own preset and seed |
| Eyes invisible | Presets were missing `gap` / `y`; defaults now filled for every preset |
| Hair looked like helmets | Lowered volumes on all short styles |
| Horseshoe band on the forehead | Bald crown now starts at the crown line and fades out at the front |
| Spiral mouth small and near the chin | Raised to y 752, radius × 1.15 |
| Line / lips mouths too low | Raised from y 785 to 768 |
| "faceTex is not defined" console error | Old texture preload removed |

## Still to do

- **Hair from behind**: short styles read as the same dark cap. They need different back shapes or highlights.
- **Real A/B against him**: the man wasn't in frame in the last still; needs a proper side-by-side.
- **Faces lineup lighting** is dim.
- Part differences read best up close; at walking distance they're subtle.
- Older: boxy kurta, saree pallu shape; crowd costs about 10–15 ms per frame (needs LOD).
- Optional: an in-page creator panel with sliders.

## Rules kept

- No deploy and no commit without the owner's OK.
- Stills reviewed at full size before calling something fixed.
