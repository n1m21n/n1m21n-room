---
name: model-3d
description: "3D modelling, sculpting and surfacing, Blender-first (bpy, Blender MCP, headless blender -b) but valid in any 3D app. Covers meshes (normals, n-gons, tris, quads, apply scale, bmesh), modelling tools and the modifier stack, topology (quad flow, edge loops, poles, support edges, retopology, cleanup), sculpting (Dyntopo, Multires, remesh), UV unwrapping, texture painting, baking, PBR shading (Principled BSDF, real-world values), texture maps (sRGB vs Non-Color, packing, texel density, UDIMs) and procedural, layered and toon materials. Use when asked to \"model this\", \"low poly\", \"hard surface\", \"sculpt\", \"fix topology\", \"retopo\", \"UV unwrap\", \"bake normals\", \"PBR\", \"material\", \"normal map\", or when a mesh deforms badly, shades black, has seams or stretched textures, or looks plastic."
---

# model-3d: meshes, sculpt, surface

Part of the film library; hub = film-studio (owner rules: per-part sheets, A/B stills, no downloads
without asking). Blender setup, safe bpy (version check, lookups by type, context, depsgraph) lives in
`../anim-3d/references/setup.md` - read it first; this skill assumes those helpers (`activate`, `get_obj`,
`get_mat`, `node`, `enum_ids`). What a thing should look like comes from character-design /
environment-design / design-style; this skill is how to build it so it renders, deforms and textures well.

## Core rules
1. **Scale and units first.** 1 unit = 1 m; a human is 1.6-1.9 m, a door 2.0-2.1 m x 0.8-0.9 m, a table
   0.72-0.76 m. Model to real size, then **apply scale** (Ctrl+A / `transform_apply(scale=True)`) before
   bevel, solidify, rigid body, cloth, UVs or rigging. Object scale must read (1, 1, 1).
2. **Quads where it bends or subdivides.** Deforming meshes and subdivision cages: 100% quads in the
   deforming areas; tris / n-gons only on flat, rigid, non-subdivided faces (hard-surface caps, props).
3. **Normals out, always.** Recalculate outside (`normals_make_consistent(inside=False)`) after
   booleans, mirrors, imports and negative scale; check with Face Orientation overlay (blue out, red in).
4. **Topology follows deformation.** Concentric loops around eyes and mouth (3-5 loops each), 3 loops
   at every bending joint (elbow, knee, finger knuckle), poles away from bend zones.
5. **Non-destructive first.** Mirror, Subdivision, Bevel, Solidify, Array, Boolean as modifiers; apply
   only when a later step needs real geometry (sculpt, UV of final, export). Keep an unapplied copy.
6. **Modifier order is maths.** Mirror -> Boolean -> Bevel -> Subdivision -> Solidify -> Weighted
   Normal / Smooth by Angle last; Armature before Subdivision for characters (modelling.md table).
7. **Silhouette before detail.** Block the shape at the lowest density that reads at final shot size;
   check the 32 px silhouette (character-design) before adding loops.
8. **Density matches screen size.** Hero character close-ups 10k-50k quads (cage), mid props 500-5k,
   background props 50-500. Do not model detail the camera never sees closer than ~200 px tall.
9. **Clean before handoff.** 0 non-manifold edges (unless intentional open edges), 0 loose verts,
   0 doubles (merge distance 0.0001 m), 0 zero-area faces, applied scale, origin placed (topology.md).
10. **UVs before textures; texel density constant.** One texel density per shot tier (e.g. 1024 px/m
    for hero, 256 px/m for bg); 2-4 px island margin at 1K, 8-16 px at 4K.
11. **PBR ranges are hard limits.** Albedo 30-240 sRGB (~0.012-0.87 linear; never pure 0 / 255),
    metallic 0 or 1, dielectric IOR 1.45-1.5 (F0 ~0.04), roughness driven by a map (std > 0.03 on
    heroes), Emission Strength set explicitly (0 by default in 4.0+). Principled BSDF by `n.type`.
11b. **Colour space per map.** sRGB only for base colour and emission; roughness, metallic, normal,
    height, AO, masks, ORM are Non-Color. Normal maps OpenGL (Blender); DirectX = flip green.
11c. **Shading before materials.** Fix normals / smooth-by-angle on a grey matcap first; bad normals
    cannot be fixed by material values.
12. **Automate with modifiers / geometry nodes, not sculpt strokes.** Sculpt is a hand tool; code
    drives meshes through bmesh, modifiers, displace textures and geometry nodes.

## Adapt to the project
Read: BRIEF §7 (style: realistic, stylised, low-poly, toon), design-style bible, the shot list (closest
shot size per asset), anim-3d defaults (engine, view transform), machine (8 GB Mac).

| Setting | Default | Change when |
|---|---|---|
| shading | Smooth + Smooth by Angle 30 deg (4.1+) / auto smooth (older) | low-poly faceted: Flat |
| subdivision | viewport 1, render 2 | close-ups 3; bg props 0 |
| hero char cage | 5k-15k quads before subdiv | stylised simple: 2k-5k |
| bevel | 2 segments, width 1-3% of object size, clamp overlap on | toon: 1 segment or none |
| texel density | hero 1024 px/m, mid 512, bg 256 | 4K delivery: double |
| texture size | 2K hero, 1K props, 512 bg | 8 GB RAM: never default to 4K |
| bake | normal + AO 2K, 16 samples AO | toon: skip normal bake, paint flat |
| merge distance | 0.0001 m | imported cm-scale: 0.001 after scaling |

## Workflow
1. Reference + size: real dimensions, ortho refs on image empties (front / side), saved to
   `<project>/assets/refs/`.
2. Block: primitives at true scale, silhouette check from the shot camera (modelling.md).
3. Model: pick the workflow (box / extrusion / curve / kitbash / boolean); modifiers non-destructive.
4. Topology pass: loops for deformation, poles placed, support edges (topology.md); subdiv test.
5. Sculpt (organic detail only) on a copy; retopo; bake to the low (sculpting.md).
6. UV: seams, unwrap, check texel density with a checker texture (uv-and-texturing.md).
7. Surface: shading check on grey matcap -> PBR values (pbr-shading.md) -> maps and colour spaces
   (texture-maps.md) -> procedural / layered wear (procedural-and-layered.md) or paint / bake
   (uv-and-texturing.md); A/B still per material under neutral light and the shot light.
8. Cleanup checks + per-asset sheet (turnaround 4 views + wireframe overlay) -> owner.

## Common mistakes
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| bevel / solidify uneven per axis | unapplied object scale | apply scale, re-check modifier widths | scale = (1,1,1) check |
| black / dark patches, shading stripes | flipped or inconsistent normals, n-gons on curves | recalc outside; triangulate or quad the n-gon | Face Orientation overlay |
| lumpy subdivision, pinching | poles / tris on curved surface, no support loops | move poles to flat areas, add holding edges | subdiv-2 matcap still |
| elbow / knee collapses when bent | too few loops at joint | 3 loops at the joint, slight rest bend | ROM sheet (anim-3d) |
| boolean leaves black artifacts | non-manifold cutter, coplanar faces | manifold cutter, offset 0.001 m, Exact solver | Face Orientation + 3D print checks |
| mirror seam visible / gap | clipping off, centre verts off x=0 | Mirror clipping + merge, snap centre x to 0 | wireframe front view |
| texture stretched or blurry in spots | bad seams, uneven texel density | re-seam, average island scale, pack | UV checker still |
| roughness / normal map looks wrong, metal greyish | data map on sRGB | Non-Color for every non-colour map | colour-space print |
| bumps look like dents | DirectX normal map in Blender | invert green | sphere test still |
| visible seam in normal-map bake | cage too tight, split normals mismatch | cage extrusion 1-3% size, same smoothing on low | bake preview still |
| material looks plastic / CG | albedo too saturated / bright, roughness uniform | albedo 30-240, roughness variation map | A/B still |
| scene crawls on 8 GB | multires level 6 everywhere, 4K textures | lower viewport levels, 1-2K textures | Activity Monitor |
Full table: `references/mistakes.md`.

## Related skills

Pairs with anim-3d, sim-3d, compositing, design-style, colour-and-light, character-design, environment-design, film-studio (hub).

## References
| File | Read when |
|---|---|
| `references/mesh-basics.md` | vertices / edges / faces, normals, object vs mesh data, transforms, origins, bmesh, from_pydata |
| `references/modelling.md` | picking a workflow, edit tools, modifier stack + order, stylised / low-poly |
| `references/topology.md` | edge loops, poles, deformation density, support edges, retopology, cleanup checks |
| `references/sculpting.md` | sculpt brushes, Dyntopo / Multires / Remesh, face sets, sculpt -> retopo -> bake |
| `references/uv-and-texturing.md` | seams, unwrap, texel density, packing, texture paint, baking maps, hand-painted |
| `references/pbr-shading.md` | PBR principles, workflows, every Principled BSDF input + ranges, real-world values, alpha, shading modes, validation |
| `references/texture-maps.md` | each map type, sRGB vs Non-Color, normal GL / DX, displacement, ORM packing, resolution, tiling, trim sheets, UDIMs, formats |
| `references/procedural-and-layered.md` | procedural nodes, coordinates / triplanar, wear and dirt masks, layered Mix Shader, decals, vertex colours, stylised / toon |
| `references/mistakes.md` | before any asset sheet or handoff to rigging / sim |

Related: `../anim-3d/references/toon-npr.md` (cel shading, outlines); `../design-style/references/texture.md` and
`../compositing/references/texture-and-grain.md` (2D screen grain / paper, not material maps); `../anim-3d/references/rigging-3d.md` (weights depend on topology);
sim-3d (cloth / rigid body need applied scale and clean manifold meshes).

## Case studies (examples)
- None yet: ek-pinjare-mai is 2D. When a 3D project lands, add: asset list with poly counts per tier,
  texel density used, which workflow per asset, owner notes from the asset sheets.
