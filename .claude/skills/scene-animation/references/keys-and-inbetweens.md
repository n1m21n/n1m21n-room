# Keys, breakdowns and safe in-betweens

The hard part of animating two bodies together is not the keys: it is every frame between them. A key can be
made legal by hand; an in-between made by lerping two legal keys can pass straight through an arm. This file is
how to build motion where every frame is legal by construction.

## Contents

- 1. Vocabulary
- 2. Pose-to-pose vs straight ahead
- 3. Key strips per shot
- 4. Safe in-betweens: generate, never lerp points
- 5. state(t): keys to frames
- 6. Spacing between keys
- 7. Breakdown recipes
- 8. Checks
- Case study (example)

## 1. Vocabulary

| Term | Meaning | Who decides |
|---|---|---|
| Key | the storytelling extremes (contact, grab, wrap closed) | director / owner sheet |
| Breakdown | the pose that decides HOW you get between keys (arc, lead part, overlap) | animator |
| In-between | everything else, generated | code |
| Hold | a key repeated (with a moving-hold life layer) | animator |

## 2. Pose-to-pose vs straight ahead

| Method | Use | In code |
|---|---|---|
| Pose to pose | acting, interaction, anything on a beat, anything that must avoid another body | keys dict per shot -> state(t) |
| Straight ahead | simulation-like motion: fire, water, hair, tongue, slither wave | function of t (noise, waves, springs) |
| Hybrid (default) | keyed body + procedural layer | `pose = keyed(t); pose += life(t)` |

## 3. Key strips per shot

One strip per interaction shot, 3-5 keys side by side, each labelled `bar.beat`, key name and one-line note.
The owner signs off the strip before motion. Required content:

| Column | Content |
|---|---|
| Shot | id + bars |
| Line | what happens, one sentence |
| Key n | drawing at shot scale + bar.beat + name + note |

Plus render the in-betweens at u = 0.25, 0.5, 0.75 between every pair once and inspect them (not shown to the
owner unless asked): this is where illegal frames hide.

## 4. Safe in-betweens: generate, never lerp points

| Motion | Generator | Why it is safe |
|---|---|---|
| Long body arriving at a pose | follow-the-leader `travel(path, z, u, lead)`: head at u along the final path, body trails ON the path | the body only occupies positions the final pose already proved legal |
| Wrap tightening / loosening / moving | `wrap_between(a, b, t)`: lerp the wrap's parameters, rebuild the wrap | every in-between is itself a wrap with the same layer rules |
| Character pose change | lerp rig parameters (angles, offsets, IK targets) per clock (eyes / head / body) | the rig only draws valid anatomy |
| Discrete switch (hand shape, prop held, layer of a part) | switch at a chosen t (e.g. body clock 0.5), inside a hold or a fast frame | no half-shapes |
| Head angle | shortest-angle lerp | no 340-degree spins |
| Path B from path A (different routes) | do not morph; travel along A, cut, or route through a shared waypoint | morphing routes crosses bodies |

```
def travel(path, z, u, lead): ...         # character-animation creatures.md
def wrap_between(a, b, t, **kw):
    p = {k: lerp(a[k], b[k], t) for k in WRAP_PARAMS}
    p["exit"] = [lerp(fa(end), fb(end), t) for fa, fb in zip(a.exit, b.exit)]   # exit points relative to the coil end
    return build_wrap(**p)
```

Lead-ins: a travelling body needs a route BEFORE the final path (from off-frame, from behind the host). Make the
lead's depth explicit (e.g. z_lead = -2 behind the host) and give it its own hook (behind), and make its last
tangent continue the path's first segment (no V).

## 5. state(t): keys to frames

```
SHOT_KEYS = {
  "shot_id": (build, [                     # build(**params) returns legal guest hooks
      ("35.1", pose_a, dict(u=0.58, tongue=0.4)),
      ("35.3", act(pose_a, pose_b, 1, 0.2, 0), dict(u=0.75)),     # breakdown: eyes arrived, head 20%
      ("36.1", act(pose_a, pose_b, 1, 1, 0.4), dict(u=1.0, head_ang=-55)),
      ("36.3", pose_b, dict(u=1.0, head_ang=-50)),
  ]),
}

def keyed(keys, build, t):
    ts = [time_of(label) for label, *_ in keys]          # from the bar grid
    i, u = segment and fraction of t in ts (clamp at the ends)
    te, th, tb = smooth(u/0.55), smooth((u-0.1)/0.6), smooth((u-0.25)/0.75)
    pose = act(keys[i].pose, keys[i+1].pose, te, th, tb)
    params = {k: lerp(a[k], b[k], smooth(u)) for numeric k; else b[k]}
    pose["hooks"] = build(**params)                       # guest generated legally from params
    return pose

frame(t):
    tc   = stepped(t, 12)                    # characters on twos
    pose = keyed(keys, build, tc) + life(tc) # breath, blink, drift
    cam  = camera(t)                         # ones; may track face_at(unstepped t)
```
- Keys carry rig parameters + generator parameters, never drawings.
- The guest's params are lerped with ONE smooth clock; the host's pose with three (eyes / head / body).
- Everything is a pure function of t: any frame renders alone; chunked renders join exactly.

## 6. Spacing between keys

| Want | Spacing |
|---|---|
| Calm arrival | smoothstep |
| Hit / grab lands on the beat | ease-out (fast in, soft settle) with the key 1-2 f early |
| Squeeze on a downbeat | hold, then 2-4 f snap, then 6-12 f settle |
| Creep | linear u for the guest's travel (constant speed), host eyes on ones |
| Two keys on consecutive beats | add a breakdown at 40-60% or the motion mushes |

## 7. Breakdown recipes

| Between | Breakdown |
|---|---|
| Look away -> look at | eyes arrived, head 0-20%, body 0 |
| Seated -> hands rise | eyes 100%, head 100%, body 40-50%, hands still the old shape |
| Guest far -> guest wrapped | guest u = 0.5-0.75 along its final path (the lead still visible) |
| Loose wrap -> tight wrap | wrap params at t 0.5, host already reacting (eyes, brows) |
| Grip -> struggle | host rises 30%, hands same grip, head 70% |

## 8. Checks

| Check | Pass |
|---|---|
| Every key legal (crossing rule, no body through body) | interaction sheet |
| In-betweens at u .25 .5 .75 legal | strip render, z overlay |
| Discrete switches happen inside a hold or a fast frame | scrub |
| Key times from the bar grid, never accumulated | code review: `time_of(label)` |
| Contact pinned in host space through the whole move | strip with the host's biggest move |

## Case study (example)

`~/music videos/ek-pinjare-mai/film2d.py` `SHOT_KEYS` + `keyed()` (13 interaction shots, 3-5 keys each),
`trav()` / `neck()` builders over `snake2d.travel` and `wrap_between`; key strips `tools/r11_sheets.py keys`
-> `out/design/r11_keys_a.png`, `r11_keys_b.png`. Round 11c fixed II-6 (first key past the cuff) and floor rings
entering from the right.
