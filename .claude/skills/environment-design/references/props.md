# Props

## 1. Classes

| Class | Definition | Detail | Ink / contrast | Sheet |
|---|---|---|---|---|
| Hero prop | touched, used, or plot-relevant (the product, the instrument, the cage) | full: designed like a character, states, close-up ready | B (0.65-0.75 x character ink), can carry the accent | own sheet with states + insert crop |
| Interactive dressing | reacts but is not plot (plants sway, lamp flickers) | medium | B-C | shared prop sheet, 1 row each |
| Set dressing | fills the space (shelf items, frames, rugs) | low: shapes + 1-2 details | C | one dressing sheet |
| Foreground | cropped by the frame edge, depth cue | silhouette, darker | C, low value | in the master only |

Rule: the number of hero props in a set is small (1-3). If everything is hero, nothing is.

## 2. Defining traits

For each prop list the **3 traits** that make it that object; exaggerate them 20-40%; drop the rest.

| Object | Defining traits |
|---|---|
| Acoustic guitar | neck longer than the body, round soundhole, headstock with 3+3 pegs (a short neck reads violin / ukulele) |
| Keyboard | white/black key rhythm (2-3 groups), long thin body, stand |
| Floor lamp | thin stand, shade wider than the base, light pool on the floor |
| Monstera | split leaves with holes, pot |
| Snake plant | upright sword leaves, banded |
| Turntable | square plinth, round platter, tone arm |
| Phone (product) | aspect ratio exact, camera bump, screen glow |
| Door | frame thicker than the wall line, handle at 0.45 H |

Test: silhouette at 64 px tall - name the object. If not, the traits are wrong or not pushed.

## 3. Scale

- Every prop has a ratio to the character's standing (or seated) height (rooms.md §5) written on the sheet.
- Props sit on the floor plane at depth k: draw at scale k and with ink scaled accordingly.
- Check on the size lineup (character-design) and in the assembled master with the character placed.
- Products: keep real proportions exactly (aspect ratio, logo placement); scale the world around them instead.

## 4. Prop sheet layout

| Row | Content |
|---|---|
| Title | prop name + class + round; one line: "judge shape + scale" |
| Hero view | the prop at the master angle, large |
| Views | the angles used (front, 3/4, insert crop as it appears in the film) |
| States | every state the film uses (lamp on / dim / off; window day / night / dream; painting gaze L / R) |
| Scale | the prop beside the character silhouette at the room ratio |
| Notes | the parameter it exposes and what drives it (beat, story state) |

## 5. Props that react (the set is a character)

| Prop | Parameter | Driver | Rule |
|---|---|---|---|
| Plant | sway (-1..1) | groove / wind, slow sine on the bar | amplitude small (2-4 deg), phase offset per plant |
| Lamp | on 0..1, flicker | story (threat near), strike hits | flicker only on story moments, never random noise |
| Painting with eyes | gaze (x, y) | target position (the threat) | lag 3-6 frames; never steals focus from the subject |
| Window sky | mode (day / night / dream) | act / story state | change on a cut or a slow cross over >= 1 bar |
| Record / fan | spin | constant (33 rpm) | always moving = life in still shots |
| Keys / instrument | pressed set | music notes | only when the music actually plays that part |

Rules
- One parameter per prop, in a state dict (`st`), computed from `t` - never random per frame.
- Reactions are B or C focus: amplitude low enough that the subject still wins the squint test.
- Hit wobble: spring with 2-3 visible oscillations, damping so it settles in <= 1 beat.

## 6. Placing props

| Rule | Value |
|---|---|
| Foot line | each floor prop has a foot y (where it touches the floor) - used for occlusion |
| Contact shadow | ellipse under the foot, 1.1-1.3 x footprint width, 25-40% darker than the floor, no blur in flat styles |
| Spacing | leave lanes for character travel (from the plan); a creature path never straddles a prop's foot line next to it |
| Overlap | props overlap each other by depth (lower foot line = in front) |
| Wall props | on the wall quad, at the wall's scale; hang height from the ratio table |

## 7. Inserts

Every hero prop gets an insert framing (2D camera crop) checked as a still: the prop must hold up at
3-5x zoom (line weight scaled, detail sufficient). Inserts are cheap cutaways for editorial cheats
(film-direction).

## Case: ek-pinjare-mai props

Room props as functions with one exposed parameter each (`lib/room2d.py`): `window(sky=day/night/dream)`,
`eye_painting(eye_gaze)`, `spiral_painting(spiral_spin)`, plants (`sway`), `lamp(on)`, `shelf(disc)`;
r11 notes: guitar rebuilt as a guitar (neck longer than the body, frets, soundhole, 3+3 headstock) at ~0.75 x
his seated height; prop inserts (guitar, keyboard, window) on the room sheet replaced the top view.
