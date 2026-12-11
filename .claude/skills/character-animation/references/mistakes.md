# Character animation mistakes

Symptom -> root cause -> fix -> which check catches it. Two-character / layering mistakes (body through a limb,
wrong z swaps, wraps) are in `scene-animation/references/mistakes.md`.

| # | Symptom | Root cause | Fix | Caught by |
|---|---|---|---|---|
| 1 | Stiff, robotic | every part starts and stops on the same frame | eyes > head > body offsets (acting.md §1); overlap 2-5 f | contact strip of one move, every frame |
| 2 | Floaty, no weight | smoothstep on everything, no contact frames, falls not accelerating | ease-out into landings, ease-in for falls, 1-2 f squash at contact, hold 4-8 f | clip at full speed |
| 3 | Mushy action | no anticipation, or anticipation as big as the action | 10-30% opposite, frames by size (principles.md §2) | key strip |
| 4 | Snappy but unreadable | action on ones with no hold before or after | hold the extreme 2-6 f; anticipation 6-12 f | clip at speed |
| 5 | Jitter / judder | one part mixes ones and twos; camera tracks a stepped pose | one rate per part; camera targets the unstepped state | frame-by-frame scrub |
| 6 | Dead hold | holds with no breath, blink or drift | moving hold (acting.md §2) | any shot with a 2 s hold |
| 7 | Twinning | both arms / legs / hands / eyes mirror each other | offset 1-3 f and 10-20% in pose; one hand leads | key strip, silhouette |
| 8 | Off-model in-betweens | raw point lerp between two drawings | interpolate rig parameters (angles, lengths, curve params) | contact strip at the middle in-between |
| 9 | Hands look different from pose to pose | each hand pose drawn separately | ONE parametric hand (spread, curl per finger, thumb, view); every pose uses it | parts sheet: all hand kinds side by side |
| 10 | Shading flips between poses | per-part shade mirrored with the part instead of following the key light | shade side from the light direction in screen space | pose sheet, both sides |
| 11 | Wave kinks / folds the body on turns | serpentine amplitude constant through a tight path turn | damp amplitude by path curvature | room / track sheet |
| 12 | Snake slides sideways / skates | body interpolated as a shape instead of following the head's path | follow-the-leader `travel` | key strip, overlay of 6 frames |
| 13 | Snake "swims in place" | wave phase moves with the head | wave fixed to the path (ground), body slides through it | clip at speed |
| 14 | V or hairpin where the snake enters | lead-in tangent does not continue the path's first segment | spline the lead into the path with matching tangent | key strip at u = 0.3-0.5 |
| 15 | Outline blobs / hooks at tight body bends | inner offset curve loops back when bend radius < half width | clamp inner offset to the bend radius; taper the inner ink line at folds tighter than ~10 px | snake sheet at the tightest pose |
| 16 | Menace reads as cute | round eyes, smile, bouncy squash, blinking on the threat | slit eyes, no blink, no squash, slow and still | expression sheet |
| 17 | Dances on every kick | several parts beat-locked | 1 part max; others off-grid | clip with track |
| 18 | Action lands late on the hit | key placed exactly on the beat, eye perceives later; or accumulated frame drift | key 1-2 f early; compute every time from the bar grid | clip with track, frame of the hit |
| 19 | Searching looks fake | eyes pan smoothly across the room | darts of 2-3 f with 6-24 f holds; wrong-way looks first | eyes-only shot |
| 20 | Breath reads as bobbing | breath on the beat or > 3% amplitude | 1 cycle per 2.5-4 s, 1.5-3% chest, off-grid | 4-bar hold |
| 21 | Character size changes between shots | per-shot scale tweaks | one SIZE constant set against the co-star; the scene scales both together | scale QC sheet (both characters, every shot) |
| 22 | Face covered at the key moment | creature head path crosses the face | route head paths beside the face, clear by >= 1 head width | key strip |

## Pose, face and locomotion

| # | Symptom | Root cause | Fix | Caught by |
|---|---|---|---|---|
| 23 | Pose looks stiff even when still | straight vertical spine, no line of action | one C or S curve head -> support (poses.md §1) | pose sheet with line-of-action overlay |
| 24 | Character looks like it will tip over | centre of mass outside the support | plumb line from the neck pit inside the support foot / seat | pose sheet |
| 25 | Weight looks evenly split, lifeless | no contrapposto | hips tilt 5-10 over the weight leg, shoulders opposite 3-8 | pose sheet |
| 26 | Face sends mixed signals | parts set independently (smiling mouth, worried brows) | set all parts from one row of the combo table (body-parts.md §8) | expression sheet |
| 27 | Smile looks fake | mouth corners up, lower lid not raised | lower lid +10-25% with every real smile | expression sheet |
| 28 | Eyes look dead | pupils never change size, no darts | pupil 0.8-1.4x by emotion; darts 2-3 f with holds | eyes close-up |
| 29 | Eye jump on a head turn | eyes snap mid-turn | blink across the turn, or eyes lead the turn 2-6 f | scrub the turn |
| 30 | Lip-sync late | visemes keyed on the sound frame | key 1-2 f before the sound; hold each >= 2 f | clip with dialogue |
| 31 | Mouth chatters | a new viseme every frame | drop unstressed syllables, twos, hold MBP 2 f | clip with dialogue |
| 32 | Feet skate | cycle step length does not match body travel | lock the contact foot in world space; travel = stride per step | 12-frame overlay of the feet |
| 33 | Walk has no weight | no down position after contact | lowest point 2-4 f after contact, -2..4% height | walk overlay |
| 34 | Stand-up looks pulled by a string | head rises before it is over the feet | lean forward 20-35 until the head is over the feet, then push | key strip |
| 35 | Jump floats | symmetric up / down timing, no hang choice | ease-out up, ease-in down, cut 10-20% of the fall | 12-frame overlay |
| 36 | Personality walk reads as caricature | timing, bounce, stride, lean, arms and head all changed | change one or two traits (locomotion.md §1) | clip at speed |

## Review order for a character shot

1. Key strip (silhouette at 64 px; rule: one line of action per key).
2. Overlay 6-12 frames of the head and the hands: arcs smooth, spacing as planned.
3. Clip at full speed with the music, twice: once watching the eyes, once watching the body.
4. Frame scrub around every hit: the readable pose is on or 1-2 f before the beat.
