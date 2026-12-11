# Toon / NPR looks in Blender

Pick ONE fill method and ONE line method per film, test them on a single object as A/B stills before
building the scene. Items marked *(check in your version)* moved between 4.x and 5.x.

## Contents

- Cel fill: Shader to RGB + Color Ramp (Eevee only)
- Colour management for flat palettes
- Lines option A: Grease Pencil Line Art
- Lines option B: Freestyle
- Lines option C: inverted hull (cheap, viewport-visible)
- Comparison
- Grease Pencil as a drawing layer
- On twos in 3D
- Look test sheet

## Cel fill: Shader to RGB + Color Ramp (Eevee only)
```python
def toon_mat(name, base, shadow, bands=2, soft=0.02):
    m = get_mat(name); nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N):
        if n.type != "OUTPUT_MATERIAL": N.remove(n)
    out = next(n for n in N if n.type == "OUTPUT_MATERIAL")
    dif = N.new("ShaderNodeBsdfDiffuse")
    s2r = N.new("ShaderNodeShaderToRGB")
    ramp = N.new("ShaderNodeValToRGB")                 # Color Ramp
    emi = N.new("ShaderNodeEmission")
    L.new(dif.outputs[0], s2r.inputs[0])
    L.new(s2r.outputs["Color"], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], emi.inputs["Color"])
    L.new(emi.outputs[0], out.inputs["Surface"])
    cr = ramp.color_ramp
    cr.interpolation = "CONSTANT"                      # hard bands; read enum_items if it fails
    cr.elements[0].position, cr.elements[0].color = 0.0, (*shadow, 1)
    cr.elements[1].position, cr.elements[1].color = 0.5, (*base, 1)
    return m
```
| Choice | Effect |
|---|---|
| Diffuse -> Shader to RGB | lighting-driven bands; light direction controls the shadow shape |
| Emission output | colours land exactly as picked (no extra shading on top) |
| `CONSTANT` ramp | hard cel edge; `LINEAR` with elements 0.02 apart = slightly soft edge |
| 3 bands | add an element at ~0.8 for a highlight band |
| shadow colour | a hue-shifted darker colour (colour-and-light), not black-mixed |
- Shader to RGB does not exist in Cycles: for Cycles toon, use a Diffuse with Light Path / Ray tricks or
  bake; usually just use Eevee.
- Cast shadows: on the light, enable shadows; in Eevee soft shadows off (or light radius small) for crisp
  cel shadows *(check property names in your version: Eevee Next changed shadow settings)*.
- Rim light band: Layer Weight (Facing / Fresnel) -> ramp CONSTANT -> mix over the cel colour.
- Flat (no light) fills: Emission with the palette colour only; shading comes from painted shadow
  shapes or none.

## Colour management for flat palettes
```python
vs = bpy.context.scene.view_settings
print(enum_ids(vs, "view_transform"))     # e.g. Standard, AgX, Filmic, Khronos PBR Neutral ... (version-dependent)
vs.view_transform = "Standard"; vs.look = "None"; vs.exposure = 0; vs.gamma = 1
```
AgX / Filmic compress and desaturate: a palette hex picked in 2D will not match. Standard maps emission
1:1 (sRGB). Enter hex colours as linear: `c_lin = ((c/255 + 0.055)/1.055) ** 2.4` (for c/255 > 0.04045).

## Lines option A: Grease Pencil Line Art
- Add a Grease Pencil object with a Line Art modifier sourcing the scene / a collection / one object.
- GP was rewritten (GP v3) in 4.3: object type, data block (`bpy.data.grease_pencils` vs
  `grease_pencils_v3`), and modifier type ids changed *(check in your version)*. Read
  `enum_ids(bpy.types.ObjectModifiers ...)` or add via operator and print `obj.modifiers[-1].type`.
- Settings to set: source type + collection, target layer and material, thickness (px), edge types
  (contour, crease with angle ~120-140 deg, material borders, intersections), occlusion on.
- Per-collection line weights: separate Line Art modifiers per collection (characters 3, props 2,
  background 1) = the line weight hierarchy (design-style).
- Line Art is computed per frame on CPU; heavy scenes: limit to a collection, bake strokes for static
  sets (`bake` operator) *(check in your version)*.

## Lines option B: Freestyle
```python
sc.render.use_freestyle = True
vl = bpy.context.view_layer; fs = vl.freestyle_settings
ls = fs.linesets[0] if fs.linesets else fs.linesets.new("Lines")
ls.select_by_visibility = True; ls.select_by_edge_types = True
ls.select_silhouette = ls.select_border = ls.select_crease = True
ls.linestyle.thickness = 2.0; ls.linestyle.color = (0.04, 0.04, 0.04)
sc.render.line_thickness_mode = "ABSOLUTE"
```
- Rendered as a post pass (not in viewport); works with Eevee and Cycles *(check in your version)*.
- Slow on dense meshes; use `select_by_collection` to limit.
- Thickness modifiers (along stroke, distance from camera) give hand-drawn taper.

## Lines option C: inverted hull (cheap, viewport-visible)
```python
sol = obj.modifiers.new("Outline", "SOLIDIFY")
sol.thickness = -0.01; sol.use_flip_normals = True; sol.material_offset = 1
obj.data.materials.append(outline_mat)          # Emission black, backface culling ON
outline_mat.use_backface_culling = True
```
Thickness in world units: far objects get thin lines; scale thickness by object size. No inner lines.

## Comparison
| Method | Inner lines | Cost | Shows in viewport | Control |
|---|---|---|---|---|
| Line Art | yes (crease, borders, intersections) | medium-high CPU | yes | per collection, GP materials, can bake |
| Freestyle | yes | high on dense meshes | no (render only) | line styles, modifiers |
| inverted hull | no (silhouette only) | cheap | yes | thickness per object |

## Grease Pencil as a drawing layer
- 2D drawn elements in 3D space (smears, effects, hand-drawn faces on 3D heads, backgrounds).
- Stroke materials: Line + Fill; set stroke thickness in px vs world *(check in your version)*.
- Keyframes per GP layer frame (drawings swap on twos for a hand-drawn rhythm).

## On twos in 3D
- Step the animation, not the camera: set character f-curves to `CONSTANT` interpolation after baking on
  twos, or add a Stepped F-Modifier (`fc.modifiers.new("STEPPED")`, `frame_step = 2`) on character
  actions only. Camera stays smooth (anim-2d rule: characters on twos, camera on ones).

## Look test sheet
Render one object (sphere + a character proxy) under the key light at 3 angles x each method, label the
cells, put them on one PNG with PIL; owner picks. Keep the test .blend and script.
