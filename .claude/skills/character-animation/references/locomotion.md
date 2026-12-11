# Locomotion (bipeds)

Walks, runs, jumps, turns, sit / stand at 24 fps. Creatures (snakes, quadrupeds, birds): `creatures.md`.
f = frames. H = head height; body height about 7-8 H (realistic) or 3-5 H (cartoon).

## Contents

- 1. Walk cycle
- 2. Run
- 3. Jump
- 4. Turns
- 5. Sit and stand
- 6. Weight checklist (any locomotion)
- Case study (example)

## 1. Walk cycle

```
f0   CONTACT   heel strikes, legs widest, arms opposite and widest, body mid height
f3   DOWN      weight lands, front knee bends, lowest point (-2..4% height), arms pass their extreme
f6   PASSING   support leg straight under the body, free leg passes it, body rising
f9   UP        push off the toe, highest point (+2..4% height)
f12  CONTACT   other foot (half cycle)
```

| Walk | Frames per step | Cycle | Bounce | Stride |
|---|---|---|---|---|
| Sneak | 18-24 | 36-48 | big down, slow, on toes | short, high knees |
| Slow / sad | 16 | 32 | small, low | short |
| Normal | 12 | 24 (1 s) | 2-4% | 1 shoe-length x 2.5 |
| Brisk | 8-10 | 16-20 | 3-5% | long |
| Power walk / march | 8 | 16 | small, arms big | long |
| Run (see §2) | 6-8 | 12-16 | big | airborne |
| Sprint | 4-5 | 8-10 | flat, very long | airborne |

Mechanics:
- Arms swing opposite the legs, lag 1-2 f; elbow bends more on the back swing.
- Hips tilt 3-6 down toward the free leg at passing; shoulders counter-rotate 5-15 vs hips.
- Head bobs with the body, lags 1 f; eyes stay on the target (head stabilises).
- Feet: heel contact -> flat (2 f) -> roll -> toe off. Foot on the ground slides 0 px (lock it in world space).
- Cycle in place + body translation must match stride / step exactly, or the feet skate.
- Music: steps on the beat for a walk to music (120 BPM = 12 f per step exactly; others: adjust step frames, not slide).

### Personality and weight in a walk

| Character | Change |
|---|---|
| Heavy | longer down, bigger bend at contact (squash 3-5%), slower up, arms out |
| Light / happy | more up, bounce on the toes, shorter contact, head bobs late |
| Sad / tired | head down 15-25, small bounce, short stride, toes drag (1-2 f), arms hang |
| Proud | chest up, chin up, slow rhythm, arms swing from the shoulder |
| Sneaky | on toes, long holds at the up, arms tucked, head leads |
| Afraid | short quick steps, body leaning back, head turned toward the threat |
| Angry | heavy heel strikes, fists, lean forward 10-15 |
| Old | stiff knees, short steps, shuffle, slight forward lean, pause at passing |

Rule: change ONE or TWO of (timing, bounce, stride, lean, arm swing, head) per personality; more = caricature.

## 2. Run

```
f0  CONTACT   foot lands under / slightly ahead of the body
f1  DOWN      lowest point, knee bends deep, body leans forward 10-20
f3  PUSH      support leg extends, toe pushes
f4  AIRBORNE  both feet off the ground (1-2 f), highest point
f6  CONTACT   other foot
```
- Arms bent ~90, pump forward / back, fists loose.
- Airborne frames: jog 1, run 1-2, sprint 2-3.
- Lean: run 10-20, sprint 20-30. Starting a run: lean first (anticipation 4-6 f), then the first step.
- Stopping: 2-3 skid steps, body leans back 10-20, arms forward; overshoot 3-5%, settle 6-10 f.

## 3. Jump

| Phase | Frames | Notes |
|---|---|---|
| Anticipation (crouch) | 6-12 | knees 60-90, arms back, line of action C down; hold 2-4 f for a big jump |
| Takeoff | 2-3 on ones | full extension, stretch 5-15% (cartoon), arms swing up, toes last to leave |
| Airborne up | by height: `24 * sqrt(2h / 9.81)` f to the top (0.5 m = 8 f, 1 m = 11 f) | ease-out to the apex |
| Apex | 2-4 hold (hang) | tuck or open pose = the readable key |
| Airborne down | same as up (cut 10-20% for weight) | ease-in, legs reach for the ground 4-6 f before contact |
| Landing | 1-2 f squash 5-20% | knees bend 45-90, arms forward for balance |
| Recovery | 6-12 | rise with overshoot 2-5%, settle |

Arc: the centre of mass travels a parabola; check it with a 12-frame overlay. Limbs overlap 1-3 f behind the body.

## 4. Turns

| Turn | Frames | Order |
|---|---|---|
| Head only | 6-12 | eyes -> head; blink during the turn |
| Upper body (look back) | 10-16 | eyes -> head -> shoulders (2-4 f) -> hips stay |
| Full turn standing | 12-24 | eyes -> head -> shoulders -> hips -> feet (2-3 steps, pivot on the ball of the foot) |
| Turn while walking | over 2-3 steps | head leads by a full step; body banks 5-10 into the turn |
| Snap turn (alarm) | 4-6 on ones | anticipation 2 f away, all parts close together |

In 2D the head / body flip from one view to another is the hardest frame: hide it in a blink, a smear (2 f),
a cut, or behind an occluder (scene-animation movement-tricks.md, film-direction cheats).

## 5. Sit and stand

| Action | Frames | Keys |
|---|---|---|
| Sit down | 16-24 | look at / feel for the seat (eyes, 4-6 f) -> bend knees, hips back, torso forward 20-30 -> lower (ease-in) -> contact squash 2-4 f -> settle back upright 6-8 f |
| Stand up | 18-30 | anticipation: lean forward 20-35 over 6-8 f until the head is over the feet -> push (hips lead up) -> torso straightens last -> overshoot 2% |
| Seated rest | moving hold | breath, weight shifts every 2-4 bars (hips 1-2%), hands re-settle |
| Struggle to rise (constrained) | per attempt 8-16 | rise 3-5% H, fail, drop back; each attempt smaller and later |

Rule: the head never rises before it is over the feet; if it does, the character looks pulled up by a string.

## 6. Weight checklist (any locomotion)

| Check | Pass |
|---|---|
| Down position | after every contact (walk, run, landing) |
| Foot lock | contact foot has 0 px slide in world space |
| Momentum | starts lean in, stops overshoot and settle 6-12 f |
| Arcs | head and hips trace smooth waves; check with a frame overlay |
| Rhythm | step timing even (cycle) or deliberately varied (limp, stagger) |
| Music | steps on beats only when the film wants dance / march energy |

## Case study (example)

`~/music videos/ek-pinjare-mai/`: the man never walks (seated the whole film); his locomotion is the struggle
(`man2d.POSES["struggle"]`: rise -70 px off the stool, lean -9) keyed per bar, each attempt weaker, then `limp`.
The snake carries all travel (`creatures.md`).
