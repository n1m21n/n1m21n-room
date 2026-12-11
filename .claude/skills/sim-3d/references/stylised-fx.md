# Stylised FX: 2D-looking effects in 3D

Toon / graphic films need effects that look drawn: flat colour bands, clear silhouettes, stepped
timing, few shapes. A raw physical sim reads as "CG" in a flat world. Look decisions follow
design-style (style bible) and colour-and-light (palette, shadow colours); test as A/B stills before
building a shot. Items marked *(check your Blender version)*.

## Principles
| Rule | Number |
|---|---|
| shapes, not voxels | 3-12 distinct masses per smoke puff / splash, each with a clear silhouette |
| 2-3 colour bands | base, shadow, optional highlight (CONSTANT ramp), palette colours only |
| stepped timing | effects on twos (12 fps) or threes for heavy, camera stays on ones (anim-3d toon-npr.md) |
| lines match the world | same outline method and weight as characters (Line Art / Freestyle / hull), or deliberately no line for soft FX |
| anticipation and dissipation | puff grows fast (4-6 frames), lingers, breaks into 2-4 pieces, shrinks out (12-24 frames) |
| design to the beat | FX peaks on hits (film-direction) |

## Toon smoke / clouds / dust
| Method | How | Pros / cons |
|---|---|---|
| sphere clusters (GN) | points from sim zone or particles -> instance ico spheres, scale over age -> Realize -> toon shader; optional Mesh Boolean union / remesh for one blob | full control, deterministic, cheap |
| metaballs | particle instances as metaballs (resolution 0.05-0.1) merge into blobs | organic merge; slow at high counts; no motion blur |
| volume -> mesh | Mantaflow gas cache -> GN Volume to Mesh (threshold 0.1-0.3, adaptivity 0.2) -> Smooth -> toon | real motion, stylised look; bake heavy |
| shaped meshes + shape keys | hand-modelled puff with 3-5 shape keys keyed on twos | most graphic, most work |
| Grease Pencil | drawn smoke frames on twos in 3D space | true 2D look; needs drawing per frame |
Toon smoke shading: Diffuse -> Shader to RGB -> CONSTANT ramp (Eevee only) with base = palette smoke
colour, shadow hue-shifted (not grey-black); or Emission flat + painted gradient on Object Z.
Edge breakup: Voronoi-displaced silhouette (displace 2-5% of puff size) for a hand-cut edge.

## Toon fire
- Layered teardrop meshes (3 layers: outer red-orange, mid orange, core yellow), Emission flat, each
  layer noise-displaced along Z with different speeds, on twos.
- Or GN: points rising with noise -> instances of teardrops scaled down over life, colour by age with a
  CONSTANT ramp.
- No bloom by default (owner preference in ek-pinjare-mai: no blur / glow); glow only if the style allows.

## Toon water
| Element | Method |
|---|---|
| surface | flat plane + 2-3 band toon shader, white foam lines from a Voronoi / wave CONSTANT ramp at the shore (Object coords) |
| splash | liquid sim mesh at low res (48-64) smoothed, toon shaded, on twos; or hand-shaped crown mesh + droplets (GN instances) |
| droplets | instanced teardrops / spheres stretched along velocity, flat colour + 1 highlight dot |
| ripples | concentric rings (GN circles scaled over time, line-only) |
| waterfall | scrolling texture on a mesh sheet (Mapping Location keyed) with CONSTANT ramp stripes |

## Sims on twos
| Sim source | How to step |
|---|---|
| keyframed / GN with frame input | feed GN `frame` as `floor(frame/2)*2` via a driver on a modifier input |
| point-cache sims (cloth, particles, rigid) | bake normally, then hold frames: render all frames and in the edit keep every 2nd frame twice (ffmpeg `select` + duplicate), or render only even frames and hold |
| baked to Alembic | Mesh Sequence Cache: override frame with driver `floor(frame/2)*2` *(check your Blender version: property names)* |
| fluid cache | render even frames only (`-j 2` frame step) and hold each frame twice in the mux |
| GN simulation zone | sim at full rate (stable), sample its output stepped via a Bake node + driven frame *(check your Blender version)* or hold at edit |
```bash
# render on twos: every 2nd frame, then hold each for 2 frames in ffmpeg
$B -b shot.blend -s 1 -e 240 -j 2 -a                       # frames 1,3,5,...
ffmpeg -framerate 12 -start_number 1 -i out/f_%04d.png -vf "fps=24" -c:v ... # hold doubles each frame
```
(Frame numbering with `-j 2` keeps the original numbers: build a list file or rename to a contiguous
sequence before the image2 input; or use the concat demuxer with `duration 0.0833333` per frame.)
- Camera on ones while FX on twos needs FX on its own view layer / render pass, stepped, composited over
  the smooth camera render (compositing blender-compositor.md). Simpler: lock-off camera for FX shots.

## Grease Pencil FX
- Draw effects (smears, impact stars, speed lines, smoke curls, sparkles) as GP strokes in 3D space, a
  new drawing every 2 frames; they sit in depth with the 3D scene.
- GP v3 (4.3+) changed the data model and removed / changed some Visual Effects (shader FX like glow,
  blur, rim) *(check your Blender version)*; prefer GP modifiers (Noise, Thickness, Time Offset with loop)
  and materials.
- Time Offset modifier (loop / ping-pong a drawn cycle) for repeating fire / water cycles of 4-8 drawings.
- Build-in / build-out modifier (Build) for strokes drawing on: speed lines, magic writing.
- Line weight matches the world hierarchy (design-style): FX lines thinner than character lines (2 vs 3 px).

## Impact and accent frames
- 1-2 frame flat-colour impact frame (white or palette inversion) on the hit: a full-screen plane or a
  compositor colour swap at that frame (scene-animation movement tricks).
- Smear frames: stretched duplicate mesh / GP smear for 1-2 frames on fast moves.
- Speed lines: GP or instanced thin cylinders aligned to motion, on twos.

## Checks
- A/B still: realistic sim vs stylised version, same frame, owner picks.
- Silhouette of each FX element readable at shot size (squint test); band count <= 3.
- Stepped timing visible in a 24-frame strip (pairs of identical frames for FX, smooth camera).
- FX colours sampled from the palette (colour-and-light), no unplanned glow.
