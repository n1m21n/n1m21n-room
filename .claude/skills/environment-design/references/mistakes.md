# Environment mistakes

| # | Symptom | Root cause | Fix | Caught by |
|---|---|---|---|---|
| 1 | Character floats | no contact shadow; feet off the floor line by a few px | contact ellipse 1.1-1.3 x footprint; snap soles to floor y | contact check |
| 2 | Creature / character slides over furniture | no occlusion rule | foot-line sort; long bodies all-or-nothing per prop or split by depth | occlusion overlay |
| 3 | Body cut by a seam at a prop | clip-based occlusion along the body | all-or-nothing redraw of the prop; path never straddles a foot line next to the prop | occlusion still at 100% |
| 4 | Creature floats over a window / shelf | it was drawn on the frame, not on the surface | rest on the surface line at that surface's scale | spatial check still |
| 5 | Side-wall art looks pasted on | flat rectangle, no perspective | map onto the wall quad with a perspective matrix | per-wall sheet |
| 6 | Room feels wrong but nobody can say why | mixed vanishing systems or two horizons | one horizon per shot; VP overlay | construction sheet |
| 7 | Props wrong size | judged by eye per shot | ratio table vs character height; lineup in the set | scale QC |
| 8 | Prop reads as another object | defining traits missing | 3 traits exaggerated; 64 px silhouette test | prop sheet |
| 9 | Set competes with the subject | set ink / contrast equal to the characters | set ink 0.4-0.5 x; 30-50% less contrast; the brightest set element leads to the subject | squint test |
| 10 | Too many hero props | everything detailed | 1-3 hero props, rest dressing | prop class list |
| 11 | Top / reverse view looks wrong | the 2D set was only designed from the front | design that view from the plan, or drop it (inserts) | plan + camera map |
| 12 | Cuts confuse the geography | cameras not placed on a plan | camera-position map with the 180 line | camera map |
| 13 | Worlds look like different films | per-world palettes and motifs | shared palette + sky + ground + rim; vary only subject | family sheet |
| 14 | Visible jump at a portal cut | linear zoom; contain fit; pivot not at centre at z = 1 | exponential zoom, cover fit, pivot drifts to centre | dive seam diff |
| 15 | Droste loop seam / pop | clocks (boil, grain, sway) running; non-integer loops; disc smaller than the portal art | freeze clocks, integer loops, disc 1.1-1.2 x the portal | loop diff |
| 16 | Nested worlds turn to hairlines or blobs | line widths scaled with the nest transform | screen-px line widths | dive strip |
| 17 | Props twitch randomly | random per frame | one parameter per prop driven by t / music | 2-frame diff |
| 18 | Path into a corner looks broken | hairpin turns into walls | wide U turns on open floor; damp the slither wave on tight turns | path overlay |
| 19 | Window / focal prop does not lead | too small or too dark | enlarge, add glow, highest local contrast on the back wall | squint test |
| 20 | Vertical delivery loses the set | designed only for 16:9 | design wider sets or a 9:16 master; key props inside the 9:16 safe area | safe-area overlay |

## Case notes (ek-pinjare-mai)

- r1: "more top / observer angles" -> 3D dollhouse culling (walls only drawn when the camera is inside).
- r3: "one sheet per part" for the room -> per-prop sheets r00-r07.
- r7: dream worlds read as unrelated films -> r8 family rule (one palette, ring sky, stripes, rim).
- r11: "room top view wrong" -> dropped, prop inserts instead; "guitar looked like a violin" -> rebuilt
  with its defining traits; side-wall paintings put into wall perspective.
- r11e: snake floated over the window and guitar -> r11f spatial snake (surfaces + foot-line occluders).
- r11g: snake "breaks at guitar / wall" -> depth-jump chunk cuts and a wide U turn at the lamp instead of a
  hairpin into the corner.

## Triage order when "the set feels off"

| Step | Question | Tool |
|---|---|---|
| 1 | Is there a plan view with dimensions, and do the shots agree with it? | plan + camera map |
| 2 | One horizon, one VP system per shot? | construction overlay |
| 3 | Scale per depth and per wall right? | scale QC (lineup at 3 depths) |
| 4 | Props read as their objects at 64 px? | prop sheet |
| 5 | Do characters sit in the set (contact, feet, occlusion)? | occlusion overlay, contact check |
| 6 | Is the set quieter than the subject? | squint test, ink ratio |
| 7 | Do the worlds belong to one family? | family sheet at 25% |
| 8 | Are transitions seamless? | dive strip, loop diff |

## QC stills to always render for a set

| Still | Why |
|---|---|
| Master with characters at every mark | scale, occlusion, contact |
| Each camera in the camera map at its first frame | geography, horizon, VP |
| Creature / character path overlay with foot lines | occlusion and turns |
| Each light state | lighting key |
| Each insert crop | close-up quality |
| Dive frames z 0.999 and next z 0 | seams |
