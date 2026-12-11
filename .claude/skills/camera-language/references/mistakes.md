# Camera mistakes

Run this table against the camera sheet and the cut-pairs sheet before any owner review.

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Viewer does not know where things are | scene opens on closes; no master | wide/master within the first 3 shots of a scene | shot list review |
| Every shot is medium | size chosen by habit, not by information | assign size by beat meaning (establish/inform/feel) | shot list size column |
| Too much headroom | subject centred vertically | eyes on the upper third line; headroom 5-12% | grid overlay on stills |
| Subject cut at a joint | crop at neck/elbow/knee/ankle | crop between joints | stills sheet |
| Subject looks into the near edge by accident | no look room | 55-65% space on the look side (or intend the tension) | stills sheet |
| "Almost centred" | subject at 0.45-0.48 | exact centre or 8%+ off | grid overlay |
| Two focal points fight | equal contrast on two subjects | dim/shrink/delay one | squint test at 64 px |
| Zoom decelerates near the target | linear zoom interpolation | geometric interpolation | zoom stills at equal u |
| Pan or track judders | background speed 1-8% of width per frame, no blur | slower or whip; simplify bg detail | per-frame speed print, motion test |
| Camera jitters with the character | camera follows a target that steps on twos | follow a smoothed target (lag tau 0.08-0.25 s) | motion test |
| Move looks robotic | linear move, no ease | ease-in-out; hold 0.5-1 beat after landing | motion test |
| Move too short, looks like a mistake | move under 1 bar / 36 frames (not a crash) | lengthen or cut instead | shot list frames column |
| Seasick / busy | push + roll + shake + zoom in one moment | one camera idea per moment | shot list "camera idea" column |
| Dutch reads as a mistake | 3-6 deg roll | 0 or 8 deg+ | shot list |
| Jump cut | angle change under 30 deg and size change under 2 steps | change angle or size more, or insert | cut-pairs sheet |
| Screen direction flips | camera crossed the 180 line | stay on one side; cross on screen or via a neutral shot | overhead line diagram |
| Eyelines disagree | reverse shot from the wrong side or height | camera on the looker's side, matched heights | cut-pairs sheet |
| Cut feels bumpy | focal point jumps > 15% of screen | align focal points or make the jump deliberate | cut-pairs sheet |
| Match cut does not match | element moved > 5% or scaled > 10% across the cut | align position/scale | alternating-frame check |
| Action skips at the cut | frames of action dropped | overlap 1-3 frames; cut 2-4 frames after action start | frame-by-frame scrub |
| POV is confusing | no look shot before it, wrong height | look -> POV -> reaction; POV at eye height | shot list |
| Reveal is missed | hold under 1 bar | hold 1 bar / 1.5 s+; land on a music event | animatic |
| Camera passes through a prop | riding camera path ignores geometry | near-plane cull, reroute, or cut | orbit / stills sheet |
| Text under platform UI | no safe-area overlay for that aspect | move into the safe box | safe-area overlay sheet |
| 9:16 cut-down loses the action | 16:9 composed to the edges | protect the centre band or per-shot reframe track | reframe sheet |
| 2D push feels flat | single-plate zoom used for a dolly | multiplane parallax or per-layer scale | motion test |
| Dolly zoom subject breathes | scale pivot not at the subject anchor, or k not z0/z | pivot on the anchor; k = z0 / z | stills at u = 0, .5, 1 (subject size within 2%) |
| Line weight changes during zoom | strokes scale with the camera | decide: scale ink with camera (illustration) or keep constant; be consistent | stills |
| Framing differs at 1440p vs 1080p | per-resolution hand tuning | design units scaled by w / design_width | two-resolution stills |
| Blender camera flips | animated raw rotation through gimbal | constraints on empties | viewport scrub |
| Verticals converge on a product | camera tilted to frame | use shift X/Y | camera view |

## Review order

1. Shot list columns complete (size, height, angle, lens/zoom, move, cut type, reason).
2. Stills sheet per shot with grid + safe overlays.
3. Cut-pairs sheet for every cut.
4. Motion test of moves only, low resolution.
5. Owner review; log notes in the project rounds table.

## Diagnosis by complaint

| Owner / viewer says | Check first | Then |
|---|---|---|
| "static" / "boring" | shot length vs cut rate; locked holds without life | slow push 1.00-1.08, size variety |
| "confusing" | establishing shot; 180 line | eyelines, focal travel across cuts |
| "seasick" / "too much" | stacked camera ideas | shake amplitude; dutch on every shot |
| "amateur" | headroom, almost-centred, joint crops | linear zooms, unmotivated moves |
| "jerky" / "stutters" | pan speed band 1-8%/frame | camera following a twos-stepped target |
| "flat" | single-plate zoom used as dolly | parallax spread, depth layers |
| "can't see the text on my phone" | 9:16 safe overlay | text size and contrast |
| "the moment didn't land" | move lands on the music event? | hold after landing 0.5-1 beat |
