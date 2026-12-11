# Procedural and layered materials

Node-based materials that need no painted textures, and stacking several materials with masks.
Shader node names / types vary by version *(check your Blender version)*: Musgrave merged into Noise
(4.1), MixRGB -> Mix node (3.4), Principled v2 (4.0). Always find nodes by `n.type`, create by
`bl_idname`, and print `n.type` once after creating. PBR values: pbr-shading.md. Toon / cel materials:
`../../anim-3d/references/toon-npr.md`.

## Contents

- Procedural textures
- Coordinates and mapping
- Masks for wear and dirt
- Layered materials
- Decals
- Vertex colours (color attributes)
- Stylised / hand-painted materials
- Performance (8 GB Mac, Eevee)
- Checks

## Procedural textures
| Node (bl_idname) | Gives | Typical settings | Use |
|---|---|---|---|
| Noise (`ShaderNodeTexNoise`) | smooth fractal noise | scale 2-10, detail 2-8, roughness 0.5, distortion 0-1 | breakup, dirt, clouds; 4.1+ fractal types (fBM, multifractal, ridged, hetero terrain) replace Musgrave |
| Voronoi (`ShaderNodeTexVoronoi`) | cells | F1 distance for spots, F2-F1 / Distance to Edge for cracks, scale 5-30 | stone, scales, cells, crackle |
| Wave (`ShaderNodeTexWave`) | bands / rings | bands or rings, distortion 2-10 via detail | wood, stripes, sand ripples |
| Gradient (`ShaderNodeTexGradient`) | linear / radial / spherical ramps | with Mapping | fades, height tints |
| Brick / Checker | regular patterns | mortar size, scale | tiles, debug |
| Magic | psychedelic interference | depth 2-4 | stylised FX |
| White Noise | per-cell random | with Voronoi colour / object Random | random per-tile / per-object variation |
| Gabor (4.3+) | directional noise | *(check your Blender version)* | brushed metal, fabric |
| Object Info Random | 0-1 per object | -> Color Ramp / Map Range | vary instances (sim-3d geometry-nodes.md) |
Shaping chain: texture -> Map Range (or Color Ramp) -> mix factor. Color Ramp CONSTANT = hard toon bands;
LINEAR with close stops = controlled soft edges.

## Coordinates and mapping
| Coordinates | Behaviour | Use |
|---|---|---|
| UV | follows the unwrap | painted / baked maps, decals |
| Generated | object bounding box 0-1 (stretches with non-uniform dims) | quick, un-UV'd objects |
| Object | object space in metres (with applied scale) | procedural scale consistent across objects; use this by default for procedurals |
| World / Position (Geometry) | world space | materials that stay fixed when the object moves (rare: avoid on animated objects, texture swims) |
| Normal | direction | top-facing masks (snow, dust) |
| Window / Camera | screen space | toon halftone / hatching fixed to screen |
| box / triplanar | Image Texture projection Box with blend 0.1-0.3 | tiling images on un-UV'd rocks, terrain, kitbash |
- Mapping node (Point type) scales in metres: scale 1 = pattern repeats per metre on Object coords.
- Moving objects: use Object or UV coords, never World / Generated if the object deforms or scales, or the
  texture slides.

## Masks for wear and dirt
| Mask | Source | Gives |
|---|---|---|
| edge wear (convex) | Cycles: Geometry Pointiness -> ramp; any: baked curvature; Bevel node: 1 - dot(bevel normal, true normal) -> ramp | chipped paint on edges, polished highlights |
| cavity dirt (concave) | AO node (Cycles / Eevee raytrace) inverted -> ramp, or baked AO | grime in crevices |
| top dust / snow | Geometry Normal Z (Separate XYZ) -> ramp 0.6-0.9 | dust on tops, snow caps |
| height / ground grime | Object / Position Z -> Map Range (0 to 0.3 m) | dirt near the floor, water line |
| breakup | multiply any mask by Noise (scale 5-20) ramped | stops masks looking uniform |
| vertex paint | Color Attribute node | hand-placed wear, art-directed |
| ID map | Separate Color of an ID texture | region selection |
Rule: every mask = shape (geometry-based) x breakup (noise); a geometry mask alone looks CG.

## Layered materials
```
[Base material BSDF]   [Top material BSDF]
          \                 /
          Mix Shader (Fac = mask)  -> Material Output
```
- Mix Shader between two Principled BSDFs is simplest; cost doubles. Cheaper and cleaner: mix the
  inputs (colour, roughness, metallic, normal) with Mix nodes into one Principled BSDF.
- Order: base (metal) -> paint (mask = 1 - edge wear) -> dirt (cavity) -> dust (top) -> decals.
- Keep each layer as a node group (`MAT_layer_paint`), inputs exposed (colour, roughness); reuse.
```python
def mix_shaders(nt, a_bsdf, b_bsdf, fac_socket):
    out = node(nt, "OUTPUT_MATERIAL")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fac_socket, mx.inputs[0])                # Fac
    nt.links.new(a_bsdf.outputs[0], mx.inputs[1])
    nt.links.new(b_bsdf.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs["Surface"])
    return mx
```
Mix Shader inputs are both named "Shader": use indices 1 and 2.

## Decals
| Method | How | Notes |
|---|---|---|
| floating plane | small plane 0.5-1 mm off the surface (Shrinkwrap), alpha clip material | simplest; shadows OK |
| UV-layer decal | second UV map, image mixed by its alpha | no extra geometry |
| projected | Texture Coordinate Object from an empty -> image, clipped to 0-1 | movable label, logo |
| geometry-nodes decal | GN instance planes on surface | many decals (sim-3d geometry-nodes.md) |

## Vertex colours (color attributes)
- Paint per-vertex colour (Vertex Paint) or write from code: `me.color_attributes.new("Col", "BYTE_COLOR",
  "CORNER")` (read enums) then set data per corner.
- Use for: masks (wear, wetness), AO bakes on low-poly, toon shadow tweaks, per-face low-poly colour.
- Read in material: Color Attribute node (`ShaderNodeVertexColor`) by name.

## Stylised / hand-painted materials
| Look | Recipe |
|---|---|
| hand-painted | painted albedo with light / shadow baked in -> Emission or Diffuse with low-contrast light; roughness ~0.8 flat (uv-and-texturing.md) |
| painterly procedural | Voronoi (scale 20-60) cells -> per-cell colour jitter of 3-6% value; Noise-distorted Coordinates for brush-like breakup |
| gradient stylised | Gradient on Object Z -> 2-3 colour ramp (darker base, lighter top), plus toon shadow |
| toon / cel | Shader to RGB -> CONSTANT ramp (Eevee) - anim-3d `toon-npr.md`; hue-shifted shadow colours (colour-and-light) |
| halftone / hatching | Window coords x scale 100-300 -> Voronoi / Wave -> compare with light value -> CONSTANT ramp |
| riso / print feel on 3D | flat Emission palette + screen grain in compositing (compositing texture-and-grain.md), not textures |
- Stylised still respects value structure: 3-5 values per material, local contrast lower on bg assets
  (depth cues: compositing depth-cues.md).
- Screen-space paper / grain belongs to compositing and `../../design-style/references/texture.md`; surface
  texture (wood grain, brush strokes on objects) belongs here.

## Performance (8 GB Mac, Eevee)
- Each procedural node evaluates per pixel per sample; 10+ noise nodes in a hero material slows Eevee.
  Bake to images for heavy materials (uv-and-texturing.md baking).
- Node groups do not cost extra; duplicate materials do (shader compile). Share materials.
- Eevee shader compile on first render can take seconds per material: warm up with one preview frame.

## Checks
- Procedural scale consistent across assets (Object coords, applied scale) - lineup still.
- No swimming textures on moving / deforming objects (frame 1 vs frame 24 still).
- Every mask has breakup; wear only where an object would really be touched.
- A/B still per layered material under the shot light; owner picks.
