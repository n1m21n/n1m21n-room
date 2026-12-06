# S6 + S7 (sound and signs) — status

Branch `claude/s6-sound-signs-0c3cae`. Doc 19 §S6/S7.

## Done (code, not yet browser-tested)
- 14 room-tone beds made with Infinite (`site/tools/roomtone/*.field`, `build.py`) -> `public/media/amb/room_*.mp3`, index.json rows
- 9 foley sets made with Infinite (`tools/roomtone/foley/`, `build_foley.py`) -> `public/media/foley/*.mp3`, `foley.json`
- `places.json`: `space_<kind>` beds + walls for 53 kinds (`tools/roomtone/places.mjs`, idempotent)
- `src/world/roomtone.js`: KINDS, foley per verb (12 verbs), crowd murmur by count (stub: `?crowd=N` / `setCrowdSource`)
- `src/world/signs.js`: boards en/hi/mr by owner+era, door labels, exits, counter numbers, token board, floor plan drawing
- `src/world/roomsense.js`: mount; signs on buildings with `userData.rooms`, tone tick, map floor plan + 44 px flip button, `world:use` events, `window.__roomsense`
- `src/open/audio.js` (space_<kind> fallback, `hooks()`), `src/open/rooms.js` (kind passthrough), `main.js` (1 import + 1 mount)
- `node --check` passes on all modules

## In progress
- grey-box test `site/tests/roomsense.mjs` (+ page `tests/roomsense-grey.html`): tone, foley per verb, crowd rise, stills, audio-thread cost

## Next
1. run grey-box test (check `pgrep -f "Chrome.*headless"` first; another session's Chrome was running)
2. town hall stills -> `build-cache/review/s7/` (signs, door labels, floor-plan map)
3. `research/open-world/sound-list.md` (beds, foley, Infinite credit)
4. final commit, hand-over note, report pillars 5 / 13 / 17

## Test results
- none yet in browser

## Hooks for others
- S2 use points: `dispatchEvent(new CustomEvent('world:use', {detail:{verb,x,y,z}}))`
- S5 crowd: `__roomsense.setCrowdSource(room => count)`
- kits: `solid.userData.building = {name:{en,hi,mr}, owner, year}`, rooms `{space, kind, box}`, portals `{a,b,at,w}`
