# Wave 1 · S2 (use and queue) + S3 (items and money) — status

Branch: claude/s2-use-items-dfa7a7 (worktree .claude/worktrees/s2-use-items-dfa7a7)

## Done
- S2 `site/src/open/queue.js`: line of slots, join/leave/done/step, clerk "next" lines (seeded), full/already.
- S2 `site/src/open/use.js`: 12 verbs, collectUse/pickUse, checkUse refusals (staff, closed, full, item), promptFor (key/mouse/touch), makeUser (R.grip contacts), mountUse, describeUse (gate evidence).
- `site/src/open/hours_stub.js`: S4 stand-in, same signatures as world/hours.js (stateAt, hoursFor).
- S3 `site/src/open/items.js`: 9 DOCS (ticket, stamp, letter, receipt, book, prescription, ration_card, token, certificate).
- S3 `site/src/open/satchel.js`: docs in satchel, remove(), own storage key option, no kbd hints on touch.
- S3 `site/src/open/till.js`: FEES per facility type, seeded prices, ledger pay() (T.pool, T.flow), describeTill.
- `site/src/open/ui.js`: prompt spans clickable (data-code), F key.
- Node test `site/tests/use-queue.mjs`: 58/58 pass.
- Grey-box lab: `site/use-lab.html` + `site/src/open/uselab.js` (dev only).
- Browser proof `site/tests/use-lab.mjs` written (laptop + phone; refusals; stills to build-cache/review/use-lab/).

## In progress
- Running tests/use-lab.mjs: waiting for a free gap (one headless Chrome at a time; siblings are testing).

## Next
1. Run `node tests/use-lab.mjs` from site/ when `pgrep -f "Chrome.*headless"` is empty; fix failures; look at stills.
2. Hand-over note in the shared notes folder; final report.

## Integrator notes
- main.js not touched: add `import { mountUse } from './use.js'` + `mountUse()`, wire collectUse/checkUse/promptFor into the E prompt.
- Swap the hours import in use.js from './hours_stub.js' to '../world/hours.js' once S4 merges.
- Pillars: 4 via describeUse (verb, pose, contact, forms); 6 via describeTill + T.flow rows; 17 via prompt forms (48 px touch buttons, no kbd on touch).

## Test results
- use-queue.mjs: 58/58 (node).
- use-lab.mjs: not yet run.
