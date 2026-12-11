---
name: camera-language
description: "Camera grammar for any film, animation or motion-design piece: shot sizes and framing, angle and camera height as power, dutch roll, focal length and FOV, camera moves (push, pull, pan, tilt, truck, crane, orbit, handheld, whip, crash zoom, dolly zoom) timed in frames and beats, composition (thirds, centre framing, headroom, lead room, leading lines, fg/mg/bg depth), safe areas for 16:9, 9:16, 1:1 and 4:5, editing grammar (180 rule, 30-degree rule, eyelines, match cuts, POV, reveals) and how the camera works per medium (2D plate, 2.5D projection, Blender, motion design). Use when planning a shot list or camera plan, choosing a shot for a story beat, when a shot \"feels flat / static / confusing / seasick / amateur\", when a cut jumps or screen direction flips, or before locking any camera move."
---

# Camera language

Choose what the viewer sees, from where, and for how long. Part of the film library; hub = `film-studio`.
The camera is a storyteller: every shot size, height and move must answer "what does this beat mean?".

## Core rules

1. **One idea per shot, one camera idea per moment.** A shot carries one story point; a moment gets one
   camera trick (cut, push, roll, dolly zoom), never two stacked. Test: describe the shot in one sentence.
2. **Size by information.** Wide (WS/EWS) = where and with whom; medium (MS/MCU) = what they do; close
   (CU/ECU) = what they feel or what matters. Establish geography before a sequence of closes
   (at least 1 wide or master in the first 3 shots of a scene).
3. **Height = power.** Camera below the subject's eyes = subject dominant; above = subject small/trapped;
   eye level = equal. Change height only when power changes, and say why in the shot list.
4. **Moves need motivation and an ease.** A move follows a subject, reveals, or adds pressure. Camera eases
   in-out (`ease_io`); minimum move 1 bar or 1.5 s, typical 2-6 s; crash/whip moves 3-8 frames.
5. **Zoom and scale interpolate geometrically**: `z = z0 * (z1/z0) ** u`, never linear, or the move
   decelerates visibly as it gets closer.
6. **Avoid the strobe band.** At 24 fps without motion blur, background motion of 1-8% of frame width
   per frame judders. Go slower (under 0.6%/frame: a full-width pan takes 7 s+) or go whip
   (over one frame width in 6-10 frames, then cut or land).
7. **180 rule and screen direction hold across cuts** unless breaking them is the point (panic, disorientation)
   and it is written in the shot list. Cuts between two angles of one subject change angle by 30 deg+ or
   size by 2 steps+, otherwise it is a jump cut.
8. **Cut on an event.** Cuts land on the music grid (downbeat or a note value) or on an action
   (match on action, cut 2-4 frames after the action starts). Hold the focal point within 15% of screen
   position across a cut unless the cut is a deliberate jolt.
9. **Composition: one focal point per frame**, on a thirds line (0.333/0.667), a golden line (0.382/0.618) or
   dead centre (direct address, symmetry, menace). Never "almost centred": centre exactly or move 8%+ off.
10. **Headroom and lead room.** Headroom 5-12% of frame height on MS-CU (ECU crops the forehead on purpose);
    lead room = 55-65% of frame width ahead of a looking/moving subject.
11. **Safe areas on every held frame**: 16:9 title-safe 90%, action-safe 93%; 9:16 nothing that matters above 14%
    or below 78-80% height, right 14% clear from 40-85%; 1:1 6% margins; 4:5 5% margins + centre 3:4 crop.
12. **Never through geometry.** No camera passes through a prop or body; cull near-plane props on riding cameras;
    check the shot as stills at every beat, not as video.
13. **Character on twos, camera on ones** (2D/2.5D at 24 fps): camera and FX move every frame so moves stay smooth.
14. **Hide bad angles with the camera.** If a pose, wrap or turn breaks in one angle, cut away or cheat the angle
    (cheat cut, insert) rather than fix it on screen.

## Adapt to the project

Read first: project `BRIEF.md` §7 (owner preferences: lens, blur, POV, shake bans), the brand/adapter skill
(e.g. `motion-film` for Infinite), the medium (2D / 2.5D / 3D / motion design), aspect and delivery formats.

| Default | Value | Project may override |
|---|---|---|
| Lens look | normal (35-50 mm equivalent, vertical FOV 27-38 deg) | wide for energy, long for menace/compression |
| Lens distortion | none in 2D/motion design; physical only in 3D | e.g. ek-pinjare-mai bans it entirely |
| Depth of field / focus blur | off in 2D and motion design; f/2.8-f/5.6 in 3D when used | owner may ban blur (focus by contrast instead) |
| Handheld shake | off; 0.5-1.5% amplitude when used | brand films usually ban |
| Dutch | 0 deg; 8-15 deg when used | |
| Move ease | ease-in-out (cubic or sine) | expo for crash zooms |
| Cut rate | 1 shot per 2-4 bars calm, 1 per bar build, 1 per 2 beats peak | genre and BPM |
| Aspect | 16:9 master + cut-downs | 9:16 first for reels |
| POV shots | allowed with a look -> POV -> reaction triplet | owner may ban |

Record the overrides in the project's BRIEF §7 and the camera column of the shot list.

## Workflow

1. From the act table (film-direction) list each beat's meaning: establish / inform / feel / pressure / release / reveal.
2. Pick size, height, angle per beat (`references/shots-and-angles.md`); pick a move only if motivated (`moves.md`).
3. Write the camera column: `shot | bars | size | height | angle | lens/zoom | move (from->to, ease, frames) | cut in/out type`.
4. Check grammar across cuts: 180 line, eyelines, size steps, focal-point travel (`editing-grammar.md`).
5. Frame each shot on a stills sheet with thirds/golden lines + safe-area overlay for each delivery aspect
   (`composition.md`); 3-5 stills per shot (start, each beat, end).
6. Implement in the engine (`per-medium.md`): 2D transform order, multiplane ratios, 3D focal lengths.
7. Review as stills at every beat; then a low-res motion test of moves only; only then full render.
8. Run the mistakes table (`mistakes.md`) on the camera sheet before owner review.

## Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Viewer lost in space | no establishing wide; closes first | add a master/wide in the first 3 shots | camera sheet, shot list check |
| Zoom slows near the end | linear zoom interpolation | geometric `z0*(z1/z0)**u` | stills at u = 0, .25, .5, .75, 1 (equal ratio steps) |
| Pan judders | 1-8%/frame speed, no blur | slower (<0.6%/frame) or whip + cut | motion test, per-frame offset print |
| Jump cut | same angle, size change of 1 step | change angle 30 deg+ or size 2 steps+ | cut pairs sheet |
| Direction flips | crossed the 180 line | stay one side; re-cross only on screen with a move or a neutral shot | overhead line diagram |
| Shot feels static | locked camera + static pose in a long hold | slow push 1.00->1.08 over 2-4 bars, or cut | stills strip |
| Seasick | moves stacked (push + roll + shake) | one camera idea per moment | shot list "camera idea" column |
| Text under platform UI | no safe-area pass | move into the safe box | safe-area overlay sheet |
| Camera inside a prop | riding camera near geometry | near-plane cull, move path, or cut | orbit/stills sheet |
| Shot looks centred-but-off | subject at 0.45-0.48 | centre exactly or put on a 0.382/0.618 line | grid overlay |

Full table: `references/mistakes.md`.

## Related skills

Pairs with film-direction (story, pacing, shot list), motion-animation (easing), compositing (depth cues), anim-2d / anim-25d / anim-3d (engines), film-studio (hub).

## References

| File | Read when |
|---|---|
| `references/shots-and-angles.md` | choosing size, height, angle, dutch, lens for a beat |
| `references/moves.md` | any camera move: meaning, duration in frames/beats, ease, speed limits |
| `references/composition.md` | framing a still: grids, headroom/lead room, leading lines, depth layers, safe areas per aspect |
| `references/editing-grammar.md` | sequencing shots: 180/30-degree rules, eyelines, match cuts, POV, reveals, cut vs move |
| `references/per-medium.md` | implementing the camera in 2D, 2.5D, Blender 3D, or motion design |
| `references/mistakes.md` | reviewing a camera plan or cut |

## Case studies (examples, not rules)

- **ek-pinjare-mai** (`~/music videos/ek-pinjare-mai/film2d.py`, `SHOTS`, `cam()`): 39 shots at 153 BPM;
  2D camera = zoom / roll / translate of a flat plate; dolly zoom faked with `man_k` (b53-56, once);
  dutch flips -8/+8/-11/+11 per bar for panic; per-bar cut-ins replaced the wide-lens close.
  Owner banned lens distortion, focus blur and POV shots (BRIEF §7 r11e) - a project preference, not a rule.
- **Infinite launch films** (`motion-film` skill): motion-design camera, 9:16 safe-box rules, one angle family per film.
