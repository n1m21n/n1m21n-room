# Town hall                                   kind: building (exterior, foyer, auditorium, school wing)

One line: the core square's town hall: a 600-seat auditorium built 1966–71, home of the town's music and dance
school, where the town meets for shows, prize days, protest meetings and the monsoon festival. The first civic
building the player sees: it stands 60 m north of spawn, facing the square.

Plan record: `town hall`, culture, `at: 'square'`, area 2500 m², footprint 60 × 42 m, centre (0, 60) town-local,
front to the square (south). 15-spiral-town-plan.md: "town hall / auditorium, music and dance school", 1 per 100,000.

## 1 · Dimensions
- Footprint 60 × 42 m on the plan's lot. Built mass 46 × 42 m (school wing x −23..−11, hall x −12..12, z −21..21):
  4 m of steps and landing inside the lot, plus a 16 m open apron in front of it (townplan `apron: 16`, kept clear of
  lots; costs 8 lots / 82 people of 48,405).
- **Auditorium**: 600 seats. Floor at 0.7 m² a seat = 420 m² (source range 0.6–0.9). 20 rows at 0.9 m pitch on a
  rake of 0.15 m a row (3 m total), 30 seats of 0.5 m a row, split by two 1.2 m aisles. House 22 m wide × 20 m deep.
- **Stage**: proscenium 12 m wide × 7 m high; stage 12 m deep (source: depth about the proscenium width), apron 2 m,
  stage floor 1.0 m above the front row.
- **Fly tower** 16 m to the roof; house roof 11 m; foyer 5 m; school wing 2 floors × 3.6 m.
- **Foyer** 22 × 6 m = 132 m² (≈ 30 % of the seating floor; source: at least 20 %). Ticket window 1.2 m wide.
- Doors 2.1 m (the hero is 1.75 m); main doors 3 pairs × 1.8 m. Steps 0.15 m rise × 0.30 m going; forecourt
  plinth 0.75 m = 5 steps. Seat height 0.45 m (the hero's sit pose).
- **School wing** (west): 3 practice rooms 6 × 8 m (tabla, vocal, dance with a sprung wooden floor), 1 office.

## 2 · Location
- Core square, north side, at (0, 60). Front faces the square and spawn; the forecourt opens onto the square's
  south edge, so the steps are the town's sitting place.
- Neighbours (plan today): post office at (46, 52) to the east; primary school (65, −36) across the radial;
  library (0, −72) on the square's far side; hill temple (45, −78). Never next to: the dump, the slaughterhouse,
  the bus depot (noise and smell).
- Approach: the front steps from the square (public); a stage door and scenery dock at the back (north) on the
  local street; the school wing's own side door (west).
- Inside order: forecourt → foyer (ticket window, notice board, trophy case) → two side doors into the house →
  aisles down to the front row. Stage reached only from the stage door.

## 3 · Look
- 1966–71 Indian regional modernism, in the town's toon style:
  - Board-marked concrete for the fly tower and the folded side walls: triangular folds give light and shade
    (Tagore Memorial Hall).
  - Local wire-cut brick for the foyer and the school, with a brick jali screen across the whole foyer front
    (Baker), so the foyer glows through it at night.
- Materials and wear:
  - Concrete streaked black under each drip and moss at the plinth.
  - Brick in two tones; the jali, plinth and steps worn at the centre.
  - Painted signboard; a faded mural of the 1966 founding on the school wall.
- Day and night:
  - By day the folds cast hard stripes of shadow.
  - At night jali light pours out, a tube light sits in each practice room, two posters by the door are lit, and
    the fly tower stays dark against the sky.
- Silhouette: a stepped mass (forecourt → foyer → house roof rising → fly tower) unlike any house or block. It
  reads from the far side of the square (60–120 m).
- LOD:
  - As built: the chunk's 'full' and 'far' both build the whole exterior (it is the spawn square's landmark, and from
    spawn its chunk is 'far'). 'far' leaves out the step seats, door handles and moss. Sign, posters, mural and night
    glow show in both. Textures are drawn once a seed (no leak on chunk reload).
  - Planned, not built: a cheaper far level (> 250 m) if the frame budget asks for it.
  - All LODs cast shadows; they are baked.

## 4 · Interaction
Every use has its control and its pose.

| Use | Key / mouse | Touch | Pose |
|---|---|---|---|
| Walk up the steps | — | — | existing step IK |
| Enter / leave | E at the door | tap the door button | existing door open |
| Read the notice board | E | tap | stand, head tilt |
| Buy a ticket at the window | E | tap | stand, hand to counter; coins foley |
| Sit in a seat | E on a seat | tap | rig sit, hips on the seat, feet on the row floor |
| Watch a show | — | — | seated idle, applause clap on cue |
| Sit on the front steps by day | E | tap | rig sit, on the step edge |

- **NPCs**:
  - The audience fills seats from the back of the house to the front.
  - Students carry instrument cases into the school wing.
  - A chowkidar sits at the gate.
  - Performers stand on stage in a simple loop (dancer turns, tabla player seated).
- **Contact**: hips on the seat, hands on the knees, feet flat on the raked floor (no float, no clipping into the
  seat in front).

## 5 · Sound
- **Ambient bed**:
  - Outside: the square's crowd murmur.
  - Inside, on a show night: a house murmur that falls to a hush when the lights dim.
- **The show**: one of the music library's instrumental tracks plays from the stage as a positional source.
- **The school wing**: a faint tabla or harmonium practice loop through its windows by day.
- **Foley**: door, footsteps on terrazzo inside, the seat's tip-up creak, applause, the ticket coins.
- **Falloff**: the stage is audible outside only through the open doors. Everything uses the existing positional
  audio path (`audio.fx`).
- **Acoustics** (pillar 5, `18-room-acoustics.md`): every room is declared in `src/world/spaces.js`, solved there
  from its size and surfaces, and checked by `node tests/acoustics.mjs`. The kit lists their boxes in
  `solid.userData.rooms`. The materials were chosen for the look and the sound together: the bare rooms came out
  2–5 s, so the school rooms got soft-board ceilings and the house a perforated panel back wall.

  | Space | W × D × H m | Surfaces | RT60 mid | Reference range |
  |---|---|---|---|---|
  | house, empty | 21.7 × 20 × 10 | carpet, red upholstered seats, teak dado 3.2 m, plaster above, plaster ceiling, perforated back wall 21.7 × 6, the stage opening | 1.26 s | 1.0–1.5 s (NRC CBD-92: chamber and solo music) |
  | house, full | same | the seats full | 1.20 s | 1.0–1.4 s |
  | stage house | 23.4 × 11.4 × 16 | planks, legs and borders, cyclorama, fly grid | 1.36 s | 0.8–1.6 s |
  | foyer | 21.7 × 5.4 × 5 | terrazzo, concrete slab, glass front, three open doors | 2.16 s | 1.5–3.0 s (a hard lobby) |
  | tabla and vocal rooms | 9.3 × 7 × 3.475 | red oxide cement, brick with windows, plaster, soft-board ceiling, durrie 18 m² | 0.77 s | 0.6–0.9 s (ANSI S12.60: classrooms ≤ 0.6 s; music practice a touch livelier) |
  | dance room | 9.3 × 5.6 × 3.475 | sprung teak, mirror wall, soft-board ceiling | 0.72 s | 0.6–0.9 s |
  | office | 5.4 × 2.5 × 3.475 | cement, plaster, soft-board ceiling, desk, almirah | 0.65 s | 0.4–0.8 s |
  | school lobby | 5.4 × 3.7 × 3.475 | cement, plaster, bare slab, door open | 1.56 s | 0.8–2.0 s |
  | corridor | 21.2 × 1.8 × 3.475 | cement, plaster, bare slab, four doors | 1.55 s | 0.8–2.2 s |

  Portals: the three foyer doors (to the square), the two house doors (foyer ↔ house), the stage opening
  (house ↔ stage), the school door, and the music-room doors onto the corridor.

## 6 · Society
- **Needs**: fun and social (+, strong on show nights), belief/belonging (+ at festivals), education (school).
- **Price**: ₹20–50 a ticket for shows; free for meetings and prize days.
- **Staff**: a manager, a ticket clerk, a chowkidar, 3 teachers, cleaners.
- **Ownership and money**: owned by the municipal council, which pays the staff; ticket money goes to the council
  ledger.
- **Roles in town life**:
  - Political: the town's public meetings and election results are read here.
  - Cultural: the annual music festival and the school's prize day.
  - Social: the steps are where the town sits in the evening.
- **If it closed**: the town loses its one big indoor gathering, its shows and the school's 60 students.

## 7 · Seeds
- One per town; its position comes from the plan.
- **Seeded**: brick tones, wear, the poster titles, the mural's colours, which practice room plays, and the night's
  programme.
- **Parity**: same seed → the same hall. A parity entry is added for the hall's chunk.

## 8 · Time and state
- **Hours**: the school runs 9:00–13:00 and 16:00–20:00. Shows run 19:00–21:30 on 2 seeded nights a week;
  festival week runs nightly.
- **States**: closed (gate shut) / open (foyer only) / show night (house full, lights down).
- **Weather**: in monsoon, wet streaks and a puddle at the forecourt.
- **Era**: built 1971, so concrete ageing reads 50 years.

## 9 · Life
- **Who comes**: students and teachers by day; an audience of 200–600 on show nights, arriving 18:30–19:00 and
  queueing at the window; the chowkidar always.
- **Sim hooks**:
  - A visit spends the fun and social motives.
  - A show is a chain: queue → ticket → seat → watch → applause → leave.
- **Today**: crowd density is driven by the existing visitor system (`spawnVisitors`) per hour.

## 10 · Systems
- **Ticket**: the first item on the shared item system. It is held in the inventory, shown at the door and goes
  when you leave.
- **Money**: the hero's wallet pays; the council ledger receives.
- **Save**: whether the hero is seated and the ticket held.
- **Map and minimap**: a theatre-mask icon.
- **Signage**: "नगर भवन · TOWN HALL" in Devanagari and Latin.
- **Programme**: the notice board lists this week's programme, from the seeded schedule.

## 11 · Collision
- S3 boxes for the walls, the folds, the steps, each seat row as a stepped floor, the stage edge (1.0 m: not
  climbable, so the hero cannot walk on stage) and the jali.
- Steps 0.15 m. The doors open.
- Walk test points: the forecourt, each step, the foyer, both aisles to the front row, the back row.

## 12 · Performance
- **Near LOD**: ≤ 20k triangles, ≤ 12 draw calls after baking.
- **Seats**: 600 seats as one instanced mesh.
- **Interior**: built only when entered, as lots are today.
- **Textures**: the existing toon materials and a shared texture atlas; no new texture over 512².
- **Tablet tier**: mid LOD from 50 m, half the seats instanced when seen from the back.

## 13 · Readability
- A bilingual sign over the entrance.
- The posters and the lit jali say "a show, tonight".
- The stepped mass with the fly tower is unlike any home.
- The front steps read as the way in.
- The prompt shows only within 2 m of the door or a seat.

## 14 · Meaning
The spiral town grew out from the 1966 village. The panchayat under the banyan became this hall: the place where
the village first met as a town. It was built in the town's own brick and new concrete, by a local architect who
had seen Chandigarh and Ahmedabad. It says the town values music and meeting as much as trade, so it faces the
square, not a road. Its steps are where the old men sit, the students practise and the town hears its news.

## 15 · Edge cases

| Case | What happens |
|---|---|
| No money for a ticket | the clerk says "next time"; the hero can still stand at the back by the doors |
| Closed (night, no show) | the gate is shut; the steps can still be sat on |
| House full | no ticket |
| Seat taken | prompt only on free seats |
| Two people head for one seat | first come; the NPC re-routes |
| Hero arrives in a vehicle | must park in the forecourt bay, can't drive up the steps |
| Rain | people shelter under the foyer canopy |
| Save while seated | reload stands him in the aisle |
| Show ends | the house lights rise, the crowd leaves by the front doors |
| Hero walks onto the stage | blocked by the 1.0 m stage edge |

## 16 · References

**Text sources:**
- Tagore Memorial Hall, Ahmedabad (Doshi, 1966–71): about 700 seats; "a series of rigid triangular folds along
  the foyer and auditorium" (Wikipedia). Concrete, inspired by Le Corbusier's "Box of Miracles".
- Laurie Baker, Kerala (Centre for Development Studies, 1972–74): jalis "diffusing the glare of direct sunlight";
  brick "never plastered and never painted".
- Auditorium sizing (WBDG; university auditorium design notes):
  - 0.6–0.9 m² a seat;
  - rows 760–915 mm;
  - foyer at least 20 % of the seating area;
  - stage depth about the proscenium width.

**Game references:**
- For how a theatre plays: the RDR2 Saint Denis theatre (buy a ticket, sit, watch a short show, applause).
- GTA V's civic buildings, for the exterior detail density.

**Proof files:** `build-cache/review/fundamentals/town-hall-*.jpg`

## 17 · UI/UX
- **Laptop**: E for every use; the mouse can click a seat.
- **iPad**: a tap button carries the same verb ("sit", "buy ticket"), 44 pt or larger, bottom right and clear of
  the joystick, with no key letters shown on touch.
- **During a show**: the HUD fades to the clock only; any move or tap stands the hero up.
- **Feedback**: every use has a sound and a one-line caption.
- **Dependency**: the touch controls live on branch `world/touch` and are not merged here. The hall's prompts go
  through the same prompt helper, so they get touch when that lands. Until it does, pillar 17 cannot score above 1.

## Score (plan), 0–3: is each pillar's plan complete and backed by a reference?

| # | Pillar | Plan | Evidence |
|---|---|---|---|
| 1 | Dimensions | 3 | every size from a cited source or the hero's body |
| 2 | Location | 3 | plan position, neighbours, three approaches, inside order |
| 3 | Look | 3 | two named references, materials, wear, night, LOD |
| 4 | Interaction | 3 | every use has a key, a tap and a pose; uses the existing sit and door |
| 5 | Sound | 2 | sources named, but the tabla/harmonium practice loop and applause need sourcing in sound-list.md |
| 6 | Society | 3 | needs, price, staff, owner, political and cultural roles, loss |
| 7 | Seeds | 3 | seeded parts, count rule, parity entry |
| 8 | Time/state | 3 | hours, show nights, states, weather, era |
| 9 | Life | 2 | visitor system covers crowd counts; seated audience and stage performers are new work |
| 10 | Systems | 2 | ticket is the first shared-item use; the shared item system is not built yet |
| 11 | Collision | 3 | boxes, steps, stage edge, walk points |
| 12 | Performance | 3 | tri/draw budget, instancing, tablet tier |
| 13 | Readability | 3 | sign, posters, silhouette, prompt range |
| 14 | Meaning | 3 | tied to the 1966 panchayat and the plan |
| 15 | Edge cases | 3 | 10 cases, each handled |
| 16 | References | 3 | text quotes plus a game reference |
| 17 | UI/UX | 2 | laptop and touch forms planned; touch depends on unmerged `world/touch` |

**Plan result**: no pillar is under 2 (average 2.76), so the card may be built once the owner says yes.

**Open before building:**
- Pillar 5: source the practice loop and the applause.
- Pillar 9: the seated audience and performers.
- Pillar 10: the shared item system's first version, for the ticket.
- Pillar 17: touch needs `world/touch` merged.

Each of these must reach 2 or more after building, or the hall does not pass.

## Score (built)
Exterior and inside are built; ticket, show sound, hours, life and touch UI are still to come, so the full built score
waits for them. Inside step (2026-12-06), pillars it touches: Dimensions 3, Look 2 (dim by day: lamps are night-only),
Interaction 2 (no ticket yet), Collision 3, Performance 3, Readability 3, References 3: average 2.71.
Proof: `build-cache/review/fundamentals/town-hall-inside-sheet.jpg`.

**Built against the plan:**
- House: 19 rows x 30 = 570 seats at 0.85 m pitch and 0.12 m rake (plan: 20 rows, 600, 0.9 m, 0.15 m). 20 rows at
  0.9 m did not fit the 20 m house in front of the 2 m apron; 0.85 m is inside the WBDG 760-915 mm range.
- Rows are not walkable (about 0.3 m legroom): sitting is offered on the whole front row and every aisle seat.
- Seats are baked, not instanced. The furnishings are drawn only while the camera is within 8 m of the hall (the
  plan's "interior built only when entered"). Night view: +35 calls / +14k tris over the plain box.
