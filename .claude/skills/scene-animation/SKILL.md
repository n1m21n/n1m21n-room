---
name: scene-animation
description: "Animating a whole scene in 2D and 2.5D: staging and blocking (clear silhouettes, one action read at a time, screen positions across shots), layering and z-order in flat 2D (per-character LAYERS with draw hooks, the crossing rule, arc-length z for long bodies, clipping a wrap to a limb outline, front vs back wrap), depth in 2D (foot-line y-sort, scale with depth, contact shadows, multiplane parallax, atmospheric fade), keys, breakdowns and safe in-betweens that never pass through bodies, two-character interaction (contact points pinned in the other body's space, grabs, wraps, push / pull, weight transfer) and movement tricks (smears, multiples, speed lines, impact frames, hold-then-snap). Use whenever two characters, or a character and props, share a frame, when one body wraps or grabs another, or when a frame shows \"the body goes through him\", \"floating over the set\", \"wrong thing in front\", \"pops between layers\" or \"the action doesn't read\"."
---

# Scene animation

Part of the film library; hub = `film-studio`. This skill = how several bodies share ONE frame and move
together: who is in front, where they touch, how they get from key to key without passing through each other,
and how the action reads. One character's acting = `character-animation`. Engine code = `anim-2d` / `anim-25d`.

## Core rules

| # | Rule | Number / test |
|---|---|---|
| 1 | Flat 2D has no depth buffer: depth = draw order | every character exposes an ordered LAYERS list with named hooks between its parts |
| 2 | A second body is SPLIT across the first body's hooks by depth | each section of the second body draws in exactly one hook, chosen by its z band |
| 3 | Crossing rule: change layer only where the two outlines do not overlap | the z swap sits outside the occluder's silhouette (at a limb's outer edge), never mid-overlap |
| 4 | One layer per limb segment crossed | a body never goes under the hand and over the same forearm |
| 5 | z belongs to arc length, not to point index | z mapped by the spine's arc length, so swaps land where they were designed after resampling |
| 6 | A depth jump is always a chunk edge; equal-depth runs are one shape | merge neighbouring chunks while their z spread < ~0.35; split only at real crossings |
| 7 | Back sections of a wrap are clipped to OUTSIDE the limb outline | `clip(difference, limb_path)` instead of a z cut, so they vanish exactly at the outline (no cut ends) |
| 8 | Contact lives in the host body's space | a wrap / grip on a torso is drawn inside the torso transform (lean, rise), so it moves with it |
| 9 | In-betweens are generated, not lerped | interpolate the parameters of a legal construction (path position, wrap radii) so every frame is legal |
| 10 | Depth on the ground = foot line | sort by the y where each thing meets the floor; scale by depth from the horizon |
| 11 | One action read at a time | one moving focus per beat; the other body in a moving hold |
| 12 | Silhouettes stay readable where bodies meet | combined shape at 64 px still shows who does what; no merged blobs, no tangents |
| 13 | Never through a body | no section inside a boot, cuff, wrist, face or torso unless it is behind it by design |
| 14 | Hide the impossible frame | a turn or swap that cannot be drawn legally happens inside a cut, a blink or behind an occluder |
| 15 | FX tricks are opt-in per project | smears / impact frames / shake only if the brief allows them; otherwise the camera carries the hit |

## Adapt to the project

Read: `BRIEF.md` §7 (FX allowed or not, lens / blur allowed, camera style), the character rigs' LAYERS and
hook names, the environment's ground plane and occluder list, and the SIZE relation between characters.

| Default | Value | Override when |
|---|---|---|
| z bands (rel. to host) | behind < -1.5 <= back < 0 <= mid < 1 <= over < 2 <= front | the host rig has different hooks |
| Merge threshold | z spread < 0.35 per run | very long bodies with many crossings |
| Swap margin | swap point >= 1/2 the crossing body's width outside the occluder outline | thick bodies: use a full width |
| Lift clearance | a section lifts to a higher layer only when >= 1 body width clear of the pass it would cover | |
| Contact shadow | 1 soft ellipse, 15-30% darker, 1.0-1.3x footprint width | no-shadow styles |
| Parallax factors | bg 0.2-0.5, mg 1.0, fg 1.3-2.0 | locked-off or flat-graphic films |
| Movement FX | allowed, 1-2 f each | owner says "no FX" (camera only) |

## Workflow (one interaction shot)

```
1 staging thumb     who is where in frame, eyelines, screen direction (staging.md)
2 final pose first  draw the hardest key (the wrap, the grab) and make it legal: LAYERS + crossing rule
3 z debug overlay   colour each body chunk by its layer; check every swap sits outside the occluder
4 key strip         3-5 keys labelled bar.beat, side by side (keys-and-inbetweens.md)
5 in-between gen    travel / wrap_between / parametric lerp; render the strip at u = .25 .5 .75
6 contact check     every touching point pinned in the host's space; host moves -> contact moves
7 depth check       foot lines, scale, contact shadows vs the set (depth-2d.md)
8 motion            clip with the track; then the movement tricks if the project allows them
```

Gate: owner reviews the interaction sheet (every contact pose, story order) and the key strips before motion.

## Common mistakes (top 8; full table in references/mistakes.md)

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Body passes through a limb | z swap inside the limb's silhouette | move the swap to the limb's outer edge | interaction sheet + z overlay |
| Swap in the wrong place after an edit | z indexed by point number, path resampled | z by arc length | z overlay |
| Cut ends where the body goes behind a leg | z chunk cut in the air | clip back sections to outside the limb outline | close-up of the wrap |
| Wrap slides off when the host leans / rises | hooks drawn in screen space | draw them in the host's torso space | key strip with the host's biggest move |
| In-between goes through the arm | point lerp between two legal keys | generate in-betweens (travel / wrap_between) | strip at u = .25 .5 .75 |
| Character floats over the set | no foot-line occlusion, wrong depth scale | y-sort by foot line, scale by depth | room sheet |
| Head covers the face at the key moment | path not checked vs the face | route beside, clear by >= 1 head width | key strip |
| Action unreadable | two things move at once, merged silhouettes | one action per beat, separate silhouettes | silhouette check at 64 px |

## Related skills

Pairs with character-animation, character-design, environment-design, camera-language, anim-2d, anim-25d, compositing.

## References

| File | Read when |
|---|---|
| `references/staging.md` | blocking a shot, silhouettes of two bodies, one read at a time, positions across cuts |
| `references/layering-2d.md` | ANY overlap of two bodies in flat 2D: LAYERS + hooks, crossing rule, arc-length z, clipping, torso-space hooks, wraps |
| `references/depth-2d.md` | putting characters into a set: foot-line sort, depth scale, overlap, contact shadows, parallax, fade |
| `references/keys-and-inbetweens.md` | planning keys, breakdowns and in-betweens that stay legal; key strips; state(t) code |
| `references/interaction.md` | contact: hands on bodies, grabs, wraps, push / pull, weight transfer, who leads, reaction timing |
| `references/movement-tricks.md` | selling speed and impact in 2D: smears, multiples, speed lines, impact frames, snaps, shake |
| `references/mistakes.md` | reviewing any multi-body shot: symptom -> root cause -> fix -> which sheet catches it |

## Case studies (examples, not rules)

- `~/music videos/ek-pinjare-mai/` (2D riso music video, a snake wrapping a seated man): `lib/man2d.py`
  `LAYERS` + `draw_man` hooks (behind, before_legs, after_legs, neck_back, neck_front, over_hands, front,
  `torso_space`); `lib/snake2d.py` `body()` (arc-length z, chunk runs), `hooks_for`, `leg_hooks` (clip to
  `man2d.leg_path`), `neck_hooks`, `travel`, `wrap_between`. Lessons: BRIEF.md §8 rounds 11-11h.
- Same film: `room2d._occlude` = all-or-nothing foot-line occlusion per prop; `film2d.depth(y)` = floor scale.
- Same film: owner said NO movement FX (r11c) and NO lens / blur (r11e): big moments carried by cuts and
  camera zoom / roll / dolly-zoom only. Movement tricks in this skill are for projects that allow them.
