
**Catalogue artifact** — every clip / pose / act with looping previews, tags, source, licence and clip_check result: https://claude.ai/artifact/WqxQ5mnZNSXT4NCdGSoRpG (slug f1aedcc0-793c-4306-b88b-9d92dd5923b5). Rebuild: `clip_check.mjs --all --sheet --out=D`, `catalog_shots.mjs --out=S`, `catalog.py --sheets D --shots S --out P`, copy `tools/catalog_page.html` to `P/index.html`, republish the same slug.

## Body polish (soft knees, finger timing, toe bone) and catalogue coverage
- **Soft knees** (`acts.js` `SOFT_KNEE`): standing acts bend the knee 0.09 rad and drop the hips so the ankle stays at 0.115 m.
- **Finger timing** (`acts.js` `handShape`): each finger eases to its grip with its own time constant (index first, little finger last); only when the caller passes `dt` and `tick` (the seated path does).
- **Toe bone** (`anim/toes.js`): added at load (the shipped rig has none); forefoot verts move from the foot to the toe, `toePass` keeps the forefoot flat while the heel lifts (player only; the crowd gets the bone, not the pass).
- `tests/polish.mjs` (`npm run test:polish`) checks all three.
- **Catalogue**: acts are played at their real station (his seat, desk, props), the door act through the real door, acts with no station get a stand-in seat or mattress. The runtime acts all keep their bespoke IK: `holdPatch`/`seatPatch` have no station act to replace (every station act is hand-written), so they stay the tool for clip-driven interactions.
