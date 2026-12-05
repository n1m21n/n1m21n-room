# Footage measurement sheet (R1)

Black-box only: watched public gameplay in the browser, frames read in the page, nothing downloaded. Measured 2026-12-05.

Source A: GTA V Enhanced (PC) walking and driving tour, DayDream Gaming, YouTube `PQskh7q-leE`, 1280×720. No HUD, no commentary, third person, default camera.

## Measured

| Rule | What | How | Result | Sheet |
| --- | --- | --- | --- | --- |
| D1.08 | Walk cadence | Width of his dark trousers over 6 s at 30 samples/s (t 166–172), autocorrelation | One stride (two steps) every 1.23 s, so about 1.6 steps/s: a relaxed walk. At a normal 0.75–0.8 m step that is about 1.2–1.3 m/s | `footage/walk-cadence-166.png` |
| D11.02 | Get into a car | Frames every 0.3 s, t 369.6–374.7 | Reaches the door 372.0, door open 372.6, seated and door closing ~373.5. **Door to seated ≈ 1.5 s.** Whole approach from 5 m ≈ 3.5 s | `footage/car-entry-369-375.png` |
| D5.11, D13.01 | Camera on entering a car | Same frames | The camera swings from behind him to behind the car over **≈ 1 s**, continuously: no cut, no snap | `footage/car-entry-369-375.png` |
| D5.01, D5.08 | On-foot framing (plan 12 step 1) | Stills at t 170, 700 (walking, default camera) | He fills **~40% of the frame height** (feet ~87% down, head ~47%); he sits **~5% left of centre** (lens over his right shoulder, ~0.4 m at this distance); horizon ~36% from the top, so the lens looks **~0.13 rad down** from just above his head. At our 55° lens that is **~4.3 m out** | seen in the browser, not saved |
| D9.01 | Day length | Published (game guides, mod pages) | 48 real minutes a day, 2 real s per game minute | — |

## Not measurable from this footage

| Rule | Why | What would measure it |
| --- | --- | --- |
| D1.08 walk, jog, sprint speed in m/s | No scale in the frame along his path; the camera follows behind him | A side-on shot past an object of known size (a car ~4.5–5 m), or the owner's own capture |
| D1.09 acceleration and stop time | Inputs aren't visible; the stops in this video are mixed with turns | A capture with the keys shown |
| D3.04 jump height | No jumps in source A | A jump beside a kerb or a car |
| D5.06, D13.02 camera auto-follow and recentre delay | Mouse input isn't visible | A capture with input shown |
| D11.02 bike mount | No bikes in source A | A bike clip |

The remaining "~" values stay as targets from engine defaults and published practice until a better clip is found. Each P-block fix tunes against them and the owner judges the result by eye (outputs, not scores).
