# Composition

Fractions of the frame, so the rules work at any resolution. x from left, y from top.

## 1. Grids and placement

| Tool | Numbers | Use for |
|---|---|---|
| Rule of thirds | lines at 0.333 / 0.667, power points at their crossings | action, horizons, eyes in MS-CU |
| Golden section | 0.382 / 0.618 (phi 1.618) | the calmer third: hero centre, headline baseline |
| Golden spiral eye | focal at (0.618, 0.382) or a mirror | thumbnails, payoff frames, product hero |
| Dead centre | 0.5 / 0.5 | direct address, symmetry, logo, menace from calm, tunnels |
| Optical centre | y = 0.45-0.47 | anything "centred" vertically (end card, logo) |
| Horizon | 0.333 (sky story) or 0.667 (ground story); never 0.5 unless symmetric on purpose | landscapes, rooms |

- One focal point per frame. Two competing points: shrink, dim, or delay one.
- Off-centre placements are clearly off (8%+ from centre). A subject at 0.45-0.48 reads as an error.
- Moving subjects: place them so motion goes toward the larger space (lead room).
- Symmetric frames: equal margins within 1% of width; any asymmetric element is the point of the frame.

## 2. Headroom, lead room, look room

| Rule | Number |
|---|---|
| Headroom MS-MCU | 5-12% of frame height above the head |
| Headroom CU | 0-5%; ECU crops the forehead |
| Eyes | on or near the upper third line (y 0.30-0.38) MS to CU |
| Look room | 55-65% of width on the side the subject faces |
| Lead room (moving) | 60-70% ahead in the direction of travel |
| Tension variant | no look room (subject faces the near edge) = trapped, something behind |
| Floor below feet (FS/WS) | 3-8% of height |

## 3. Leading lines, shapes and balance

- Leading lines (walls, floor seams, cables, arms, roads, a snake body) converge on the focal point or point at it.
  One dominant direction per scene; in left-to-right reading cultures down-right reads as forward.
- Frames within frames (window, door, portal, screen) isolate the subject; the frame shape should be darker or
  lower contrast than the subject inside it.
- Diagonals = energy; horizontals = rest; verticals = stature/stability; curves/S = flow.
- Balance asymmetric frames by weight: a large dark mass on one 0.382 line balances a small high-contrast element
  on the opposite 0.618 line, or balances with space.
- Calm ground (empty space) 35-50% of a held frame; hero frames to 60%.
- Busy-frame test: shrink the still to 64 px wide (or squint). The focal point must be the single dominant blob.

## 4. Depth layers

| Layer | Content | Value/contrast | Job |
|---|---|---|---|
| Foreground (fg) | frame-edge objects, OTS shoulders, plants, props crossing | darkest or most saturated, often cropped | depth, frame the subject, wipes during moves |
| Midground (mg) | the subject | highest local contrast | the story |
| Background (bg) | walls, sky, set | 30-50% lower contrast, shifted toward the ambient colour | context |

- At least 2 of the 3 layers in most shots; WS establishing shots use all 3.
- Overlap is the strongest depth cue in 2D: let fg overlap mg overlap bg at least once per frame.
- Fg objects never cover the focal point or its eyes; they may cross it for under 6 frames during a move.
- Depth cue recipes (atmosphere, parallax ratios, focus without blur) are in `compositing/references/depth-cues.md`.

## 5. Safe areas per aspect

| Aspect / size | Safe rule |
|---|---|
| 16:9 (1920x1080, 2560x1440, 3840x2160) | title-safe = inner 90% (5% margin), action-safe = inner 93%; YouTube end screen needs a calm area in the last 5-20 s |
| 9:16 (1080x1920) universal | nothing important above 14% or below 78-80% of height; right 14% clear from 40% to 85% height; 6% side margins for text |
| 9:16 practical content box | x 150-930, y 270-1250 px for must-read items at 1080x1920 |
| 9:16 grid/cover crop | hero and title inside the centre 3:4 band (y 12.5%-87.5%) |
| 1:1 (1080x1080) | 6% margins; feeds may overlay a mute icon bottom-left/right |
| 4:5 (1080x1350) | 5% margins; profile grid shows centre 3:4 (crop-test) |
| YouTube thumbnail (1280x720) | timestamp badge covers bottom-right ~18% x 12%; headline readable at 160 px wide |
| X / LinkedIn feed | may crop 16:9 to ~1.9:1; text in the centre 80% |

Platform UI moves: treat these as conservative and re-check one real screenshot when a platform redesigns.

### Text-safe

- Must-read text: inside title-safe AND the aspect's platform box, on a held frame, with contrast 4.5:1 (body)
  or 3:1 (large) against the actual moving background.
- Text block padding >= cap height; never on a dutch or during a whip.
- Camera moves may carry text across a zone for under 0.3 s; a held frame never may.

### Multi-aspect framing

- Design the master with a protected centre: for 16:9 -> 9:16 reframes, keep the focal action inside the centre
  0.316 of width (9/16 of the height-matched width) or plan a per-shot reframe track (x offset keyed per shot).
- For 16:9 + 1:1 + 9:16 from one render, compose the subject in the centre 56% width band and keep
  bg detail continuous to the edges (it will be seen in 16:9 only).
- Reframe tracks ease like camera moves; never snap the crop mid-shot.

## 6. Checklist (stills sheet per shot)

| Check | Pass |
|---|---|
| Focal point | one, on a thirds/golden line or exact centre |
| Headroom / look room | inside the table ranges |
| Layers | at least 2 of fg/mg/bg; overlap present |
| Calm ground | 35-50% on held frames |
| Safe areas | overlay for every delivery aspect; nothing must-read under a zone |
| Horizon / verticals | level (0 deg) unless dutch 8 deg+ is intended |
| Squint | focal point is the dominant blob at 64 px wide |
