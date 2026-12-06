# S5 people in buildings: status (branch claude/s5-people-184386)

## Done (committed)
- world/occupancy.js:
  - Staff rosters from citizens (464 facilities, 2651 posts, 0 vacant).
  - Visitors from need.
  - Tier 2 counts: 0.7 ms a pass.
  - Live tier 0/1 sim.
  - House sat[] per seat.
  - S4 stub `stubStateAt` with `setHours()`.
- world/occupancy_view.js:
  - Seated crowd: 570 seats in 9 merged meshes plus shared-index ink hulls. Build 25 ms, update under 1 ms.
  - Walker bodies: one built per frame; tier 0 is the nearest 12, the rest animate every 3rd frame.
- open/occupancy_mount.js: mountOccupancy wraps world.onFrame; `world.occupancy`; `?occ=0` turns it off.
- main.js: one import and one call. kits/townhall.js: userData.facility and house.
- Grey box (world/occupancy_greybox.js), lab (occupancy.html, src/lab_occupancy.js).

## Test results (node tests/occupancy.mjs: all passed)
- Grey box:
  - Staff only in hours.
  - On duty 15 of a 14 roster (the watchman overlaps).
  - Visitors 24 in, 24 out.
  - Longest still 0.75 sim-min.
  - 0 inside after closing.
- Hall, Thursday:
  - Fills 190 by 18:30, 480 by 19:00, peak 500/570.
  - Empty by 22:00.
  - Longest still 0.5.
- Tier 2: staff 2309 at 10:00, 212 at 03:00; seated 500 at 19:30 Thursday.

## In progress / next
- tests/occupancy-browser.mjs:
  - Lab stills to build-cache/review/stills/occ-*.png.
  - Low-tier frame time with and without the crowd, at the hall at 19:30 Thursday.
  - Not run yet: waiting for the one-Chrome slot. Dev server on :5196 (cd site; npx vite --port 5196).
- Then: report pillars 6, 9 and 15. heroCore is not S5's: it belongs to the hero life sim, and it is never stepped.

## Hand-over note
side-session-notes/.../s5-people.md
