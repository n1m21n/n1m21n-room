# Character V4: studio-grade rebuild (started 2026-12-18)

One hero character for two outputs: `man_master.blend` (Blender renders for @naman.spins) and `man.glb`
(n1m21n-room, three.js). Six phases; each ends with an inspection sheet (`tools/char_sheet.py`) shown to
Naman before the next starts. Work files: `build-cache/char-v4/`.

## Baseline: what V3 is today (sheet: `build-cache/char-v4/baseline/sheet.png`)

| Measure | V3 | Problem |
|---|---|---|
| Height | 1.90 m | fine, the whole world (props, IK targets, physics tests) is built to it |
| Heads tall | 4.4 | head + hair 0.43 m reads chibi next to an adult body |
| Mesh | 35 objects, 46 loose parts, 9.7k verts | arms, 5 fingers per hand, ears, boots all separate pieces; gaps at wrist/neck/cuff |
| Topology | quads, but uniform tube rings | no shoulder/hip radial loops, no 3-loop joints, no face loops |
| Face | blank head + 27 swapped textures | cannot do eyelids, lip sync or 3/4 face in renders |
| Rig | 70 hand-built bones, euler deltas from JS | no IK/FK, no poles, no foot roll, no correctives |

## Phase 1: locked targets

**Rule (Naman, 2026-12-18): this is HIS character, enhanced, not replaced.** Same proportions, same big
round head, same face design, hair, tee, denim, high-tops and colours. "Pixar level" means smoothness,
sculpted form, texture, materials and believable deformation, never a new design. Every phase sheet is
rendered next to V3 (`tools/char_compare.py`) and must read as the same guy.

**Proportions = V3's** (measured from `build-cache/man.blend`):

| Item | Target (V3) | Note |
|---|---|---|
| Height | crown 1.83 m, hair to 1.91 m | world is built to it |
| Head | near-sphere: 0.34 w x 0.31 d x 0.35 h, chin 1.49, widest at z 1.65 | ~4.4 heads with hair, as now |
| Shoulders | joints x +-0.168, z 1.395 | slim, relaxed |
| Arms | elbow 1.155, wrist 0.925, fingertips ~0.72 | hang straight in rest pose |
| Legs | hips x +-0.092 z 0.935, knee 0.525, ankle 0.115, crotch ~0.85 | |
| Feet / shoes | shoe 0.30 m long, chunky sole with red rim | |
| Ears | small, just past the skull (x 0.14-0.18, z 1.59-1.68) | |
| Face | his drawn design, sculpted: heavy-lidded wide-set eyes, big rounded nose, the yellow spiral | from `site/public/media/man/face-*.webp` |

**Signature silhouette (unchanged):** messy dark indigo hair with blue highlights, oversized tee
(liquid print), straight/baggy indigo denim, black high-tops with red sole and red laces.
Colours stay V3's (`site/src/man.js` LOOK table) until the Palettes pass in Phase 4.

**Face architecture:**
- Reels (`man_master.blend`): sculpted eyelids, brows, lips, teeth, tongue, separate iris + cornea,
  30+ shape keys (ARKit-style names so phone face capture can drive them later).
- Game (`man.glb`): same head mesh; ships the shape keys the game needs (blink, 5 visemes, 8 moods)
  as morph targets, so the 27-texture swap can be retired. The creator's `headMorph` keeps working
  because it deforms the head in model space.

**Game compatibility contract** (checked before Phase 4 export): Rigify DEF bones are exported with
aliases to today's names (`hips pelvis spine spine_mid chest neck neck_upper head jaw`,
`shoulder/upperarm/forearm/hand/thigh/shin/foot/toe` + `L/R`, fingers `idx|mid|rng|pky|thb` `1..3` + `L/R`,
`hair*`, `hem*`), same rest pose orientation (+x swings a limb forward), same 1.88-1.90 m scale,
material names (`skin face ear tee collar pants boot sole lace hair hair_hi`) kept so `outfits.js` finds them.
Backups kept: `build-cache/man.before-v3.glb`, `man.before-bones-v2.glb`, `man.before-v3.blend`.

## Phase 2: base mesh (in progress)

Done 2026-12-18:
- Downloaded Blender Studio Human Base Meshes v1.4.1 (CC0, 51 MB) to `assets/base-mesh/human-base-meshes/`,
  and the MPFB 2.0.18 add-on (GPL, sha256 checked) to `assets/base-mesh/mpfb/`. MPFB's CC0 MakeHuman
  system assets pack is not downloaded (stopped).
- Topology source = `GEO-body_male_stylized`: 12,500 quads, 1 part, 0 boundary / non-manifold edges, own eyes.
  Extracted with `tools/char_extract_base.py` -> `build-cache/char-v4/hero_base.blend`.
- `tools/char_fit.py` fits it to V3: limbs and crotch to V3 joints, chest slimmed, then the skull matched to
  V3's head slice by slice (width and back of skull at 7 heights, within 3 mm). Ears kept tucked.
  -> `hero_fit.blend` (still 12,500 quads, 1 part, 0 non-manifold). Compare: `cmp_fit6/`.
- The 6-vs-5-heads Taste question was withdrawn (proportions are V3's).

Next: sculpt his face design into the head (eyes, lids, nose, spiral), then the hair rebuilt in his
shape (same messy indigo cut and light-blue streaks, as clean cards/shells), tee, denim and high-tops as
sealed meshes over the body, all compared against V3 each step.

Start from a CC0 quad base mesh (Blender Studio Human Base Meshes, or MPFB2), not procedural tubes.
Then: refit to the Phase 1 proportions, one continuous body, garments as separate sealed meshes
(shrinkwrap + solidify + sculpted folds), hair cards, sculpted sneakers. Gate: char_sheet front / 3/4 /
side / back + wire, 0 loose parts per garment, 3 loops at every hinge.

## Production bible: how each part is made (studio method, on this Mac)

Why V3 looks the way it does: `tools/build_man_v3.py` builds him from code out of tubes and blocks.
Fingers are separate tubes stuck on a box palm, limbs are uniform rings, the face is a picture on a
ball, and the 70 bones have no IK and only plain weights. So hands look stiff, elbows and knees pinch or
collapse when bent, and nothing can change expression except by swapping textures. The fix is the studio
order below. Each step finishes before the next, because each one depends on the one before it.

1. **Final body form (sculpt).** One mesh, head to toe. Hands: proper palm with knuckle pads, 3 edge loops
   per knuckle, thumb growing out of the palm (not glued on), webbing, nails, slightly thick stylised
   fingers of different lengths, rest pose softly curled. Face: his drawn design in 3D: wide-set
   heavy-lidded eyes in sockets, the big rounded nose, the spiral. 3-5 loops round eyes and mouth.
2. **Topology and UVs.** Quads, 3 loops at every joint, a slight bend at elbows and knees in rest pose.
   UV seams hidden (inside arms and legs, behind the hairline), one texel density.
   Sculpt detail (pores, knuckle creases, nails) is baked to normal maps, not modelled.
3. **Clothes.** Studios cut patterns (Marvelous Designer); here: drape with Blender cloth sim on the body,
   then retopo to clean quads, sculpt folds (sleeve bunching, denim knee/ankle stacks, collar rib), give
   real thickness, hems and stitches. UVs laid out like sewing patterns, so the liquid print and the denim
   twill run continuously across seams. Body under the clothes is hidden or deleted, so it cannot poke through.
4. **Hair.** His cut is chunky stylised clumps, so it's sculpted clump shells (Pixar / Fortnite style),
   not realistic strands: same messy indigo shape and light-blue streaks, with a flow texture and an
   anisotropic sheen that slides along the clumps. Reel close-ups can add a thin layer of curve hair
   (Geometry Nodes) on top.
5. **Skeleton (Rigify).** DEF bones deform the mesh; ORG keep the original layout; MCH do the maths;
   CTRL are what animators grab. Spine 6, neck 2, head; clavicle + 2 upper-arm twist + 2 forearm twist
   per arm; 3 bones per finger plus palm bones; thigh/shin twist; foot, heel, toe with reverse-foot roll;
   IK/FK switch with elbow/knee poles; jaw, eyes, lids. Game export takes only DEF bones, renamed to
   today's names (`hips`, `upperarm.L`, `idx1.L`...).
6. **Weights and correctives.** Smooth weight gradients across the 3 joint loops; twist bones spread
   wrist twist along the forearm (no candy-wrapper). Where skinning alone loses volume (elbow, knee, back of
   knee, shoulder raise, hip flex, wrist bend, finger curl), corrective shape keys are triggered by the
   joint angle. The game drives the same keys from `man.js`. Checked by a 12-pose range-of-motion sheet
   with close-ups of every joint.
7. **Textures and materials.** Skin: base colour with warm zones (nose, cheeks, ears, knuckles), cooler
   jaw, roughness map (shinier T-zone), subsurface scattering in renders. Eyes: separate eyeball, iris
   texture, clear cornea bulge, wet line. Cloth: tee print + knit normal + fuzz sheen; denim twill normal,
   fades at knees and seams, orange stitching; high-tops canvas or leather, rubber sole, red rim.
   Master maps 2K; game 512-1024 KTX2/WebP. Optional ink outline (inverted hull) keeps his graphic look.
8. **Face expressions.** Shape keys replace the 27 face textures: blinks, lid tension, brows up/down/in,
   smile/frown, cheek raise, visemes (AA, EE, OH, OO, FV, MBP, L, CH). His 27 moods become saved
   combinations of those keys.
9. **Physics.** Game: spring bones for the hair clumps, tee hem and sleeves (cheap, stable in three.js).
   Reels: Blender cloth sim on a low-res proxy of the tee and hair clumps, which drives the good mesh, with
   the body as collider and the waist and collar pinned. Baked per shot through `ire`.
10. **Export and QA.** Game glb under 2 MB, about 20k triangles, DEF bones only, the same material names.
    Reel master subdivided at render time. Every step gets a side-by-side with V3 and a joint close-up sheet.

Tools: all of it can be done in Blender alone (sculpt, cloth, Geometry Nodes hair, Rigify, bake).
Optional paid speed-ups studios use: Marvelous Designer (clothes), Substance Painter (textures).
