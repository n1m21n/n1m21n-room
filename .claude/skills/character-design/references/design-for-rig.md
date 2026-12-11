# Design for the rig

A design is only good if it survives animation. Pick the medium from the design and the camera plan,
then design joints, overlaps and parts so the rig cannot break them.

## 1. Which medium holds which design

| Medium | Holds well | Breaks on | Camera freedom | Design rule |
|---|---|---|---|---|
| 2D puppet (anim-2d) | drawn shapes, concave forms (waist, jaw, knuckles), flat colour planes, stylised line | views not drawn (profile, back, top) unless each is drawn; big 3D rotations of the head | front + the views you draw; camera = 2D zoom / roll / pan | design every used view as its own drawing on the same construction; plan cheats for the rest |
| 2.5D (anim-25d: 3D joints, 2D silhouettes) | simple convex volumes, mascots made of blobs, any camera angle including top-down | concave shapes (convex hull fills every waist, jaw, finger gap), sharp stylised features, decals near silhouette edges (pop) | full orbit | design from convex primitives only; features as decals on front-facing surfaces with fade |
| 3D (anim-3d) | anything modelled; orbiting cameras; consistent volume | 2D-only stylisation (cheated perspective, drawn line quality) unless NPR is tuned | full | design turnaround first; specify line + shade bands for toon |
| Motion design (motion-film) | geometric mascots, icons, products | acting, complex anatomy | 2D | shapes from the brand token set |

Decision order: (1) list the camera views the shot list needs; (2) if mostly front / 3/4 with acting, go
2D; (3) if many orbits / top-downs with simple shapes, 2.5D or 3D; (4) if both, 3D or 2D with camera cheats.

## 2. Joints and pivots (all media)

| Joint | Design rule |
|---|---|
| Neck | the head pivots at the neck base, inside the collar; the neck is drawn *under* the costume edge so rotation never shows a gap |
| Shoulder | sleeve covers the shoulder pivot; arm silhouette is one tapered shape (deltoid > bicep > elbow > forearm > wrist) |
| Elbow / knee | pivot at the inner crease; draw a slight overlap shape (the forearm over the upper arm) so bends never show a notch |
| Wrist | cuff or sleeve edge hides the wrist pivot; hand is one shape with finger gaps, not separate tubes |
| Hip | torso pivots at the hips; belt / hem line hides the seam |
| Ankle | pant hem over the boot top; sole is a flat line on the floor |
| Tail / spine | sample along arc length, not by point index; width profile is a function of arc length |

Rule: **every pivot is hidden under an overlap** (collar, sleeve, cuff, hem). If a pivot shows, the rig shows.

## 3. Overlaps and layers

- Decide the draw order of parts per pose family (arm in front of torso vs behind) and write it in the rig
  (a LAYERS list with named hooks between parts: behind, before_legs, after_legs, neck_back, neck_front,
  over_hands, front).
- A second character or object that wraps the first is split by depth across those hooks.
- Crossing rule: a wrapping body changes layer only at a limb's *outer edge*, and keeps one layer along every
  limb segment it crosses. Details in `scene-animation`.

## 4. Parametric parts

| Part | Parameters | Constraint |
|---|---|---|
| Hand | kind (open, fist, grip, point...), finger curl[4], spread, thumb | one construction; finger width constant; shade side from the film light |
| Eye | gaze (x, y), open 0..1, pupil size | pupil moves on an ellipse inside the white; lids clip |
| Mouth | open, width, shape (phoneme), spin (if stylised) | stays inside the jaw |
| Hair | sway, lift | tips move, roots fixed; mass constant |
| Torso | lean, rise, twist, breath | costume graphic deforms with it |

All shot code calls parts with parameters; no shot contains its own outline points.

## 5. What a 2D-first design gains (and costs)

| Gain | Cost |
|---|---|
| Shapes exactly as designed (concave jaw, waist, knuckles) | each extra view is extra drawing work |
| Style line quality (taper, overshoot) | head turns > ~30 deg need a new drawing or a cut |
| Flat colour planes that break the face like the refs | top-down and profile need dedicated drawings |
| Faster iteration on the sheet | depth between characters must be authored (hooks), not computed |

Camera cheats for missing views: cut on the turn, hide the turn behind an object or the other character,
use an insert (eyes ECU, prop), move the camera instead of the character (camera-language, film-direction).

## 6. Case: why ek-pinjare-mai's 2.5D rig looked wrong, and the 2D remake

| Round | What | Result |
|---|---|---|
| r1-r8 | 2.5D puppet: 3D joints, each part an ellipsoid / capsule, silhouette = convex hull of projected points, face features as surface decals | holds on model from any angle including top-down; shipped a 1440p master in r8 |
| r9 | owner: "why aren't the characters as good as <a 2D reference character>?" | diagnosis: the reference was designed in 2D first (one pose, drawn shapes) and rigged after; this film started from the rig, so every shape was a hull of an ellipsoid - generic. Nose and ears were never picked because the rig made them optional |
| r9 | r9 cast on the same joint chain (sharper jaw, spade head) | better, but hulls still rounded every concave form |
| r10 | decision: full 2D remake, illustrative; 2.5D retired for characters | `lib/man2d.py` on a 1200 x 1600 canvas: flat light/shadow colour planes, tapered arm silhouette, one hand silhouette with knuckles and finger gaps, neck inside the collar, boots under the hem |
| r11 | parts and poses: one parametric hand for 9 kinds, LAYERS hooks + crossing rule, snake depth by arc length, leg coils clipped to the pants outline | interaction holds; the rig is front + top only, so the profile / side angle stayed open and was cheated with cuts and inserts |

Lessons (general):
1. Convex hulls cannot make a waist, a jaw line, a knuckle or a finger gap. If the design needs concave
   shapes, a hull rig will flatten them; use 2D drawings or real 3D meshes.
2. Decals (eyes, mouth, logos on a body) pop near the silhouette edge; fade them over 0.05-0.25 of the
   facing value, or keep the camera where they face it.
3. A rig that can show every angle tempts a camera plan full of angles the design was never checked from.
   Check every planned view on a sheet.
4. Switching medium mid-project is cheaper than polishing the wrong one: keep the joint chain / paths so
   the old shot data still drives the new rig.
