# 17. Eat, drink and the satchel (block `world/eat`, 2026-12-06)

Owner: "We never had an inventory. Even if I buy them, how do I eat them? Is there a pose or animation for that? Have you
designed the sandwiches or whatever is in the cafe? If we introduce something, we have to introduce the character posing
and the things needed to do that action, otherwise there's no point."

## 1. Audit: what was there

| Thing | Where | State before this block |
|---|---|---|
| Cafe goods | `site/src/world/kits/shopgoods.js` `GOODS.cafe` | coffee 4, tea 3, pastry 4, sandwich 7, juice 5 thas, each with an `eat` table of need deltas |
| Cafe kit | `site/src/world/assets/cafe.js` | counter, machine, menu board, terrace table + chairs; the pastry case is a tiny table prop, **no held item** |
| Buying | `main.js` `buy(k)` | pay the keeper, add the `eat` deltas to `life.m` **at once**, say "Enjoy". Nothing in hand, no pose |
| Other shops | same `buy` | only a `H.bag` id is pushed (a count on the wallet pill, `bag N`); no item, no use |
| Money | `H.money = 150`, "thas" | **not saved**; resets each visit |
| Needs | `life.js`: energy, hunger, fun, social, hygiene, stress ... | decay per sim-minute; shown in the needs card |
| Save state | none in the open world | only `audio.js` keeps a mute flag in localStorage |
| Poses | `rig.js`: walk, dance, box, kick, crawl, wave, swim, ride, grip / plant IK, seated | **none holds anything**; no hand-to-mouth, no prop in a hand |
| Seats | `solids3d` seat spots, `sitDown` / `sitStep` | a seated body blends `R.seated`; arms rest on the thighs |
| Face | `man.face(name)` textures | no open-mouth face; `content`, `delighted`, `sleep` (closed eyes) exist |
| Pose sheet | `tests/parity/poses.mjs` (12 poses) | measures soles, hands, penetration per pose |

Gap: a purchase is an instant stat bump. No item exists, nothing is carried, nothing is eaten.

## 2. References (text sources only, quotes under 15 words)

### 2a. Inventory UI in AA open-world games
- **GTA V / GTA Online snacks.** The path is menu, then Inventory, then Snacks tab ("Interaction Menu", fictionhorizon guide).
  Snacks "provide energy boosts and replenish health" (same guide). Since an update they are also on the weapon wheel
  (sportskeeda). Lesson: food is a small tab in a menu **and** a quick-use slot; use is one press, the effect is small.
- **RDR2 satchel.** "Provisions and Tonics" can be consumed "from the Satchel Menu" (attackofthefanboy.com guide). The satchel
  groups items: recent, provisions, tonics, ingredients, valuables, documents (gamepressure / powerpyx guides). The item wheel
  is a quick path in combat (powerpyx). Lesson: a short tab list, a recent row, count badges, use from the list itself.
- **RDR2 food as a mechanic.** Eating refuels cores; food "was introduced to be less of a token addition" (a guide, via search
  snippet). Lesson: food has to change a need that the player sees.
- **Applied to us:** one small satchel card (recent first, a count badge, a short description with the need it moves),
  `I` opens it, `1-9` or click or tap uses an item, `F` quick-uses the newest food or drink, and the same card works on touch.
  A "bag" pill on the wallet shows the count and opens it. No weight, no grid: five goods.

### 2b. Eat and drink animation
- **Phases.** Animation Mentor's eating tutorial: the head "also leans in to meet the hand", the mouth does not just wait.
  It asks for "a brief pause before the first bite" and a "lip smack or exhale" after (animationmentor.com blog).
  Lesson: pick up, a beat, hand rises while the head comes to meet it, bite, hand drops, chew, swallow, exhale.
- **Chew.** The same tutorial moves "the head and upper body in rhythm with the chew" instead of freezing. Lesson: a chew bob on
  head and chest while the hand rests low, cheeks / jaw read from the head nod.
- **Layering.** A game dev note says you can "activate bite at any time and move while animating" (itch.io post). Lesson: the
  eat pose is an upper-body layer over locomotion, so he can eat standing, walking, or seated.
- **Satisfaction.** Fandom's eating-animations piece closes by asking readers to notice "how satisfied they look" (fandom.com).
  Lesson: end on a relaxed beat (the `content` face), not a snap back to idle.

Not found by text search (so not claimed): RDR2's exact eat clip timings, GTA V's snack clip. We use the phases above.

## 3. Design

**Items (5, all the cafe sells):** a sandwich (wrapped in paper), a pastry (croissant on a napkin), a coffee (paper cup, lid,
sleeve), a tea (a handled cup of chai) and a juice (glass with a straw). Toon parts with ink, held in the right hand, sized to a
0.19 m hand (a sandwich ~13 cm, a cup ~9 cm). Each model has `eaten(f)` for the bites left and `empty()` for the leftover
(paper wrapper, empty cup).

**Use (right hand, with the left helping on cups):**
1. reach: hand to the chest, item turned toward him (0.6 s);
2. beat (0.25 s), head looks at the item;
3. raise: forearm folds, head leans in to meet the hand (0.6 s);
4. bite / sip: item at the mouth, head tips (drinks tilt the cup), item shrinks, need delta applied for this bite;
5. lower and chew / swallow: hand drops to the chest, head bobs, face `content` (1.2 s);
6. repeat 3-4 times (sandwich 4, pastry 3, coffee 4, tea 4, juice 3);
7. exhale beat, then the empty wrapper or cup goes to the jacket pocket (hand to the hip, item scaled away, no litter).

Seated: the same layer on top of `R.seated`; the raise is shorter (elbow already bent).
Standing at the cafe counter: use the item right after buying ("have it here"); walking keeps going, running or a jump drops the
item back into the satchel unspent.

**Needs:** the item's `eat` table is split evenly over its bites, so a half-eaten sandwich gives half. Nothing is lost if it is
interrupted: the item goes back with its bites left.

**Save:** `localStorage` key `n1m21n.world.v1` holds `{ money, items: {id: n}, half: {id: bitesLeft} }`. Needs are not saved (the sim
starts him fresh each visit, as before).

## 4. Proof pictures (build-cache/review/fundamentals/)
`eat-items.jpg` (all five models), `eat-poses.jpg` (reach, raise, bite, chew, put away; standing and seated), beside the
reference list above.

## 5. Result (2026-12-06)
`node tests/parity/eat.mjs`: 10/10 (5 goods x standing and seated): mouth point within 4 cm of the lips at the bite, needs rise,
item leaves the satchel, save keeps items. `poses.mjs` 12/12 and `furniture.mjs` pass. Pictures: `build-cache/review/fundamentals/`
`eat-items.jpg`, `eat-poses.jpg`, `eat-satchel-mobile.png`. Hand pose is solved directly (item pitch chosen, grip = target minus
item mouth offset) after a correction-loop version diverged. Not done: other shops' goods still use the old bag count.
