# Colour script

A colour script is the film's colour arc on one sheet: one small frame per beat/shot, in order, so the
progression is judged as a whole before any shot is finished. Pixar-style practice, applies to a 15 s ad as
much as a 3 min music video.

## 1. What each cell holds

| Field | Example |
|---|---|
| Shot / bars | `III-1  b41-45` |
| Dominant ground | indigo #2A1A9E |
| Accent + share | coral skin, 8% |
| Value key | low key (mean L 0.30), high contrast at the face |
| Temperature | cool ground, warm focal |
| Light | key screen-left, lamp pool on |
| Emotion word | pressure |

Cells are thumbnails 160-320 px wide, painted as flat masses (no detail): ground, subject silhouette, light
shape, accent spot. A greyscale row under the colour row shows the value arc.

## 2. Temperature, saturation, value as emotion

| Variable | Low | High | Typical meaning |
|---|---|---|---|
| Temperature | cool (blue/violet/teal) | warm (orange/red/yellow) | cool = calm, distance, night, sadness, unease; warm = energy, intimacy, danger, payoff |
| Saturation | muted | saturated | muted = memory, realism, exhaustion; saturated = dream, intensity, joy |
| Value key | low key (dark mean) | high key (light mean) | low = mystery, night, threat; high = openness, comedy, product clarity |
| Contrast | low | high | low = fog, calm, dream; high = drama, peak |

- The arc usually moves on one or two variables, not all four. Example: tension -> payoff = cool to warm,
  saturation held; nightmare = saturation up, value down.
- Peaks take the extreme of the arc; rests return toward the base. A film that sits at maximum everywhere has no peak.
- A warm accent on a cool ground is the strongest focal device; keep it for the focal point.

## 3. Arc patterns

| Pattern | Use |
|---|---|
| Cool -> warm | problem -> solution (ads), tension -> release |
| Warm -> cool | loss, ending, nostalgia |
| Dark -> light (lamp up) | awakening, establishing a room, the drop |
| Neutral -> saturated -> neutral | dream sequence bracketed by reality |
| Base -> accent flood -> base | product reveal: the brand colour takes over for 1-2 beats |
| Same palette, value shifts per act | consistent world, emotional change |

## 4. Per act / beat table (template for the shot list)

| Act | Bars/time | Ground | Accent | Key | Temp | Change into next act |
|---|---|---|---|---|---|---|
| I | 1-24 | dark ground, dim 0.85 -> 0 in steps | small | low | cool | lamp up in 4-bar steps to the drop |
| II | 25-40 | full palette | warm skin | mid | balanced | |
| III | 41-56 | same, ground darker | accent hotter (flush) | low | warm focal | |
| ... | | | | | | |

Rules:
- Every act change in colour lands on a music section boundary.
- Changes inside an act are gradual (>= 1.5 s) or on a downbeat as a hard cut.
- Change one variable at a time between neighbouring acts.

## 5. Building the strip sheet

1. Render one still per shot at its key beat at 320 px (or paint masses).
2. Lay them out in story order, 8-12 per row, with the bar/time label under each.
3. Add a second row: greyscale of each cell. Add a third row: a 40 px swatch bar per cell
   (dominant 60%, secondary 30%, accent 10% widths, measured from the frame).
4. Read it at arm's length: the arc should be visible as a gradient of temperature/value, with clear peaks.
5. Owner reviews the strip before shading shots; log decisions in BRIEF §8.

Measured swatch bar: cluster each still (k = 3-5 in OKLab), widths by pixel share; it exposes accidental
accent overuse immediately.

## 6. Checks

- Arc reads at a glance; peaks are the extremes; rests return.
- Accent share <= 10% except on payoff frames.
- No act introduces a palette from outside the family.
- Greyscale row has its own arc (value storytelling), not a flat grey band.
