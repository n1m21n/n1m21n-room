# Two-character interaction

Contact is where animation most often breaks: hands float off the shoulder, coils slide off the neck, the grabbed
body does not react. Rules below work for any pair (two people, person + creature, character + prop).
Layering at the contact: `layering-2d.md`. Getting there between keys: `keys-and-inbetweens.md`.

## Contents

- 1. Who leads
- 2. Contact points live in the host's space
- 3. Hands on bodies
- 4. Wraps and grabs by a long body
- 5. Push / pull and weight transfer
- 6. Struggle pattern (constrained host)
- 7. Faces during contact
- 8. Interaction sheet
- 9. Checklist
- Case study (example)

## 1. Who leads

Every interaction beat has a LEADER (acts) and a FOLLOWER (reacts). Write it in the acting table.

| Beat | Leader | Follower offset |
|---|---|---|
| Approach | mover | follower's eyes 2-6 f after the mover starts (if aware); none if unaware |
| Contact | toucher | follower reacts 2-6 f after contact (surprise), 0-2 f (expected) |
| Squeeze / pull | applier | follower's body 1-3 f after; face first (eyes, brows) |
| Struggle | follower becomes leader for each attempt | applier answers 2-4 f later (tightens) |
| Release | the one letting go | other's follow-through 4-12 f (falls, exhales) |

Two leaders at once = no read. Swap leadership only on a beat / bar boundary.

## 2. Contact points live in the host's space

```
contact_local = point on the host in its rest / local coordinates (e.g. neck centre, shoulder top)
contact_world(t) = host_transform(pose(t)) * contact_local
guest end effector (hand, coil, jaw) = IK / path to contact_world(t)
```
- Pin the contact in the host's part space (torso, head, forearm), never in screen space.
- When the host moves, the contact moves with it on the same frame (same clock: both on twos).
- If the guest is drawn in host hooks, draw it inside the host part's transform (torso-space hooks).
- Check with the host's biggest move (rise, lean, struggle): contact error 0 px.

## 3. Hands on bodies

| Contact | Rule |
|---|---|
| Hand on a shoulder / back | fingers follow the surface curve; palm 0-5 px off the surface; fingers over the edge if near it |
| Grab | open 4 f -> contact -> fingers close 2-4 f after contact; the grabbed part gets pushed 2-5% |
| Grip on a cylinder (neck, rope, a coil) | fingers wrap the cylinder's radius, knuckles show; the gripped thing is UNDER the hand (hook before hands) |
| Pushing | palm flat, wrist bent back 30-60, elbow locked at the push; pusher leans in 20-45 |
| Pulling | fingers curled, elbow bends, puller leans away 10-30, weight on the back foot |
| Hands on own body (choked, scared) | hands go to the threat area; they press (fingers flatten 10%) |

Weight on contact: the receiving surface gives 2-5% (soft) or 0% (rigid) on the contact frame, recovers 4-6 f.

## 4. Wraps and grabs by a long body

| Phase | Frames / beats | Rules |
|---|---|---|
| Approach | 1-4 bars | follow-the-leader travel along the final path; lead-in from behind / off-frame |
| First contact | 2-4 f | host reacts 2-6 f later (eyes first) |
| Drape (loose loop) | 1 bar | loop larger than the part (rx +20%), host may still smile / not notice |
| Close the loop | 1-2 bars | wrap params lerp loose -> snug (`wrap_between`) |
| Tighten (squeeze) | 2-4 f snap on a downbeat, settle 6-12 f | radii -10-18% per squeeze; host face reacts first, hands rise to grip |
| Hold (constrict) | bars | coils slide slowly along the body; each squeeze on the host's exhale |
| Exit / rise | 1-2 bars | head leaves on the side away from the host's face; body lifts to the front layer only once clear |

Host clearance: the wrap needs room on the far side of the part (knees apart for a leg loop, chin up for a neck
loop). Pose the host for the wrap; do not shrink the wrap into the neighbouring part.

## 5. Push / pull and weight transfer

```
push:  pusher anticipation back 4-8 f -> lean in -> contact -> pushed body: 1-2 f still (inertia) -> moves,
       its feet / seat take the weight, overshoot 3-5%, settle 8-12 f
pull:  puller leans away -> tension hold 4-8 f (both still, shaking 1-2% on ones) -> give -> follow-through
```
| Rule | Number |
|---|---|
| Lighter body moves more | displacement ratio about inverse mass ratio |
| Weight shift before visible motion | hips move 2-4 f before the shoulders |
| Inertia | the receiver starts 1-2 f after contact, overshoots 3-5% |
| Tension hold | both bodies still except a 1-2% tremor on ones |

## 6. Struggle pattern (constrained host)

| Attempt | Size | Timing |
|---|---|---|
| 1 | 100% (rise 4-5% H, pull at the constraint) | on a downbeat |
| 2 | 70% | 1 bar later, 2 f later in the bar |
| 3 | 40% | 1-2 bars later |
| Give up | release pose (limp), long ease-out 24-48 f | on a phrase downbeat |
The constraint answers each attempt 2-4 f later by tightening 5-10%. Never let the host's attempt pull the guest
out of its legal path: the guest's params, not its points, respond.

## 7. Faces during contact

- Keep the receiving face visible at the key moment; route the guest head beside the face, clear by >= 1 head
  width, never on the face edge.
- The face reads the contact before the body: eyes widen / brows up 2-4 f before the shoulders rise.
- Choked / squeezed: flush colour, chin up, eyes squeeze then open, mouth stretched (body-parts.md combo table).

## 8. Interaction sheet

One sheet with every contact pose in story order, same scale for both characters, plus a rules panel
(SIZE, LAYERS, crossing rule, never-through, tail placement, who leads). Signed off before key strips.

## 9. Checklist

1. Leader / follower named per beat, follower offsets in frames.
2. Contact points pinned in host space; 0 px error through the host's biggest move.
3. Grips: gripped thing under the hand; fingers wrap its radius.
4. Wrap clearance on the far side of the part.
5. Face visible and reacting first.
6. Every frame legal (layering-2d.md, keys-and-inbetweens.md).

## Case study (example)

`~/music videos/ek-pinjare-mai/`: snake drapes (II-8 b40.4), closes loop 1 (III-1), wraps 1.5 turns and squeezes
on downbeats (III-2/3, `squeeze` 0 -> 1 = rx -18%, ry -20%), his hands grip OVER the coil (hook `neck_front`
before hands), struggle rises 70 px off the stool then `limp`. Wraps drawn in torso space after round 11c
("snake coming out of his arm" when he rose).
