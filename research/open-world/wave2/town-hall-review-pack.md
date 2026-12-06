# Town hall: review pack (wave 2 step 5)

The gate (`node site/tests/gate.mjs "town hall"`) measures 13 pillars, and all 13 score 3. It cannot measure four:
3 Look, 13 Readability, 14 Meaning and 16 References. Doc 19 section 4 says a separate reviewer scores those four.
The reviewer is fresh, has no stake in the build, and works from this pack. The reviewer cannot raise a measured
score. The type passes with every pillar at 2 or more and an average of 2.5 or more, never rounded up. The measured
pillars give 39, so four 2s make 47 (avg 2.76, a pass), and any single 1 fails.

## What to look at

- **The sheet:** `build-cache/review/sheets/town-hall.jpg`. The real town, low tier, seed n1m21n, 8 shots in time
  order:
  - front by day (Wed 11:00)
  - the foyer's ticket window
  - the office door
  - the notice board
  - from across the square (16:30)
  - the auditorium and the stage on a show night (Fri 19:30, 484 of 570 seated)
  - the front at night (21:00)
- **Make it again:** `node site/tests/hall-sheet.mjs http://localhost:5181` (one Chrome, about 3 minutes). The single
  shots are `build-cache/review/stills/hall-*.jpg`.
- **More stills:**
  - `stills/use-world-*.jpg` (the ticket counter card, the staff-only desk)
  - `stills/use-dev-*.jpg` (laptop, iPad, phone)
  - `stills/occ-hall-*.png` (the lab page's house filling)
  - `interiors/interiors-hall-*.jpg`
- **The spec it is judged against:** `research/open-world/objects/town-hall.md`, sections 3 Look, 13 Readability,
  14 Meaning, 16 References (Tagore Memorial Hall, Laurie Baker's jali brick, the WBDG auditorium sizes, the RDR2
  theatre).

## Each pillar, 0 to 3

| Pillar | 3 means | Check against |
|---|---|---|
| 3 Look | it matches the card's materials (board-marked concrete with folds, wire-cut brick, the jali glowing at night), with wear and a silhouette unlike a house; it sits in the town's toon style | card section 3; the day / night / square shots |
| 13 Readability | from the square you know it is the hall and where the way in is; inside, every counter says what it is (ticket window board, office board, notices) and the prompt names the act | card section 13; the foyer / office / notices shots |
| 14 Meaning | it reads as the town's civic and music house of 1966, facing the square; the posters, the school wing and the show night say so | card section 14 |
| 16 References | what was built follows the named references and the sizes (seats about 0.6 to 0.9 m² each, rows 760 to 915 mm, foyer at least 20 % of the house) | card section 16; the gate's P1 evidence |

## Builder's own notes (flagged, not scored)

- The fly tower reads as one flat grey box by day; the card's triangular folds don't show at this distance.
- The mural of the 1966 founding and the moss at the plinth are not visible in the sheet.
- The audience is flat, saturated toy colours; up close it reads busier than the room.
- On the low tier the school's plaster walls look grey, not the card's cream.
- The office door is a plain grey panel; the new board over it (कार्यालय OFFICE, this step) is what says "office".
- The stills keep the game's HUD on purpose: this is what the player sees.

## The reviewer writes

`build-cache/review/buildings/town-hall.review.json`. The gate reads only these four keys:

```json
{ "3":  { "s": 2, "ev": "one line: what was seen, what is missing" },
  "13": { "s": 3, "ev": "..." },
  "14": { "s": 2, "ev": "..." },
  "16": { "s": 2, "ev": "..." },
  "by": "who reviewed", "at": "date" }
```

Then run `node site/tests/gate.mjs "town hall"` again. If a pillar fails twice, the type stops and is reported
(doc 19 section 4).
