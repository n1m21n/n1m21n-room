# Texture maps: types, colour spaces, packing, resolution, formats

What each map means and how to wire it. Applies to any engine. UVs, painting and baking are in
uv-and-texturing.md; procedural recipes in procedural-and-layered.md; 2D screen grain / paper texture is
not a material map (`../../design-style/references/texture.md`, `../../compositing/references/texture-and-grain.md`).

## Contents

- The top mistake
- Map types
- Channel packing (ORM)
- Resolution, texel density, mipmaps
- Tiling, trim sheets, UDIMs, decals
- File formats
- Wiring a texture set from files
- Checks

## The top mistake
**Only colour maps are sRGB. Every other map is Non-Color (linear data).** A roughness or normal map
left on sRGB is gamma-curved: roughness reads too rough, normals bend wrong, metallic gets mid-greys.
```python
COLOUR = {"basecolor", "albedo", "diffuse", "emission", "subsurface_color"}
def set_cs(img, kind):
    want = "sRGB" if kind in COLOUR else "Non-Color"
    names = [i.identifier for i in img.colorspace_settings.bl_rna.properties["name"].enum_items]
    img.colorspace_settings.name = want if want in names else names[0]   # OCIO config names vary
    print(img.name, kind, "->", img.colorspace_settings.name)
```
In 4.x the default OCIO config names are "sRGB" and "Non-Color" *(check your Blender version /
custom OCIO configs)*.

## Map types
| Map | Holds | Colour space | Wire to | Notes |
|---|---|---|---|---|
| base colour / albedo | surface colour, no light | sRGB | Base Color | 30-240 sRGB (pbr-shading.md); no AO / shadow baked in for PBR |
| roughness | 0 smooth - 1 rough | Non-Color | Roughness | the map that sells realism; invert glossiness maps |
| metallic | 0 / 1 mask | Non-Color | Metallic | mostly black or white |
| normal (tangent) | per-pixel normal offsets (RGB = XYZ) | Non-Color | Image -> Normal Map node -> Normal | blue-ish purple; strength 0.5-1 |
| bump | greyscale height for small detail | Non-Color | Image -> Bump (Height) -> Normal | strength 0.1-0.5, distance in metres 0.001-0.05 |
| height / displacement | true geometry offset | Non-Color, 16-bit or 32-bit float | Displacement node -> Material Output Displacement | needs dense mesh or adaptive subdiv (below) |
| AO | cavity occlusion 0-1 | Non-Color | multiply albedo lightly (factor 0.2-0.5) or mask | renderers compute AO; baked AO mostly for masks / game engines |
| cavity / curvature | convex (white) / concave (dark) | Non-Color | masks for wear, dirt, edge highlights | via bake (uv-and-texturing.md) |
| emission | glowing areas colour | sRGB | Emission Color (+ Strength) | strength separate scalar |
| opacity / alpha | 0 hole - 1 solid | Non-Color | Alpha | clip / hashed modes (pbr-shading.md) |
| SSS / thickness | how much light passes | Non-Color (colour version sRGB) | Subsurface Weight / radius scale | ears, fingers bright; core dark |
| specular / gloss (spec workflow) | F0 colour / smoothness | spec colour sRGB, gloss Non-Color | convert (pbr-shading.md) | |
| ID / mask | flat colours per region | Non-Color | Separate Color -> masks | for layered materials |

### Normal maps: OpenGL vs DirectX
| Convention | Green channel | Used by |
|---|---|---|
| OpenGL (Y+) | up = green bright at top of bumps | Blender, Maya, Substance default "OpenGL", glTF |
| DirectX (Y-) | inverted | Unreal, 3ds Max, many game asset sites |
- Wrong convention = bumps look lit from below (dents read as bumps). Fix in Blender: Image ->
  Separate Color -> (1 - G) -> Combine Color -> Normal Map node. Or flip G once in the file.
- Tangent space normal maps need the same UV map and smoothing as the mesh they were baked for; mark
  hard edges sharp and split UVs there.
- Never chain Normal Map into Bump without connecting Bump's Normal input; combine as
  Normal Map -> Bump.Normal, Bump -> BSDF.Normal.

### Displacement and adaptive subdivision
- Eevee: no true displacement (bump only) *(check your Blender version)*. Cycles: material setting
  Displacement = "Displacement and Bump"; for adaptive subdivision enable Cycles experimental feature
  set and object adaptive subdivision (dicing rate 1-2 px) *(check your Blender version: location and
  experimental status changed in 4.x / 5.x)*.
- Displacement node: midlevel 0.5 for maps centered on grey, 0 for maps where black = no change; scale
  in metres.
- Alternative everywhere: Subdivision + Displace modifier (model-3d modelling.md), costs memory.

## Channel packing (ORM)
| Pack | R | G | B | A |
|---|---|---|---|---|
| ORM (glTF, Unreal) | AO | Roughness | Metallic | - |
| mask pack (custom) | wear | dirt | edge | - |
- One Non-Color image, Separate Color node -> each input. Saves 2/3 memory and file count.
```python
import numpy as np
def pack_orm(ao, rough, metal, out_name, size):
    def ch(img): return np.array(img.pixels[:], np.float32).reshape(-1, 4)[:, 0]
    px = np.stack([ch(ao), ch(rough), ch(metal), np.ones(size*size, np.float32)], 1)
    out = bpy.data.images.new(out_name, size, size, alpha=False, float_buffer=False)
    out.pixels.foreach_set(px.ravel()); set_cs(out, "orm"); return out
```
(All three inputs must be the same size and loaded as Non-Color.)

## Resolution, texel density, mipmaps
| Tier | Size | Texel density |
|---|---|---|
| hero close-up | 2K (4K only if > 50% of frame and RAM allows) | 1024-2048 px/m |
| mid props | 1K | 512 px/m |
| background | 512 | 128-256 px/m |
| tiling materials (floors, walls) | 1-2K tile repeating every 1-2 m | matches neighbours |
- 8 GB Mac: total texture memory budget ~1.5-2 GB in a scene; a 4K RGBA 8-bit = 64 MB uncompressed,
  4K float = 256 MB. Prefer 8-bit PNG for colour, 16-bit only for normals / height.
- Powers of two (512, 1024, 2048) for mipmapping and game export.
- Mipmaps: GPUs filter distant textures with mip levels; noisy high-frequency detail aliases / shimmers
  in motion. Fix with lower-frequency detail on distant assets, not by sharpening.
- Texel density measurement: `texel_density()` in uv-and-texturing.md.

## Tiling, trim sheets, UDIMs, decals
| Technique | What | Use |
|---|---|---|
| tiling texture | seamless image repeated via Mapping scale | floors, walls, ground; break repetition with a noise mask mixing 2 variants or a rotated copy |
| trim sheet | one texture with horizontal strips (trims, panels, bolts); UV strips of geometry onto them | sets, architecture, hard-surface kits: many assets, one material |
| UDIM | UV tiles 1001, 1002... each with its own image | very high-res heroes; Blender supports tiled images *(check your Blender version)* |
| decals | small alpha images projected / on floating planes (offset 0.5-1 mm, Shrinkwrap) | logos, stains, labels; see procedural-and-layered.md |
| atlas | many small assets share one texture | low-poly sets, palette swatches |

## File formats
| Format | Bit depth | Use | Avoid |
|---|---|---|---|
| PNG | 8 / 16-bit, lossless, alpha | colour (8-bit), normal / height / masks (16-bit) | huge for 4K 16-bit; no float |
| EXR (OpenEXR) | 16 half / 32 float, lossless (ZIP / PIZ / DWAA lossy) | displacement, baked lighting, HDR, render passes | colour textures (big for nothing) |
| JPG | 8-bit lossy, no alpha | photo albedo previews, references | normal / roughness / masks (block artifacts become bumps); re-saving degrades |
| TIFF | 8/16/32 | interchange with painting apps | - |
| HDR (Radiance) | float | HDRI environment maps | - |
| WebP / KTX2 / DDS | compressed GPU / web | export to engines / web (glTF) | as working source |
- Name maps `<asset>_<map>.<ext>`: `chair_basecolor.png`, `chair_roughness.png`, `chair_normal_gl.png`,
  `chair_orm.png`; the suffix decides colour space in scripts (`set_cs`).
- Store in `<project>/textures/`; paths relative (`//textures/...`); `bpy.ops.file.make_paths_relative()`.

## Wiring a texture set from files
```python
def tex_set(mat, folder, asset):
    nt = mat.node_tree; bsdf = node(nt, "BSDF_PRINCIPLED")
    def img(kind, path):
        i = bpy.data.images.load(path, check_existing=True); set_cs(i, kind)
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = i; return n
    import os
    p = lambda k: os.path.join(folder, f"{asset}_{k}.png")
    if os.path.exists(p("basecolor")):
        nt.links.new(img("basecolor", p("basecolor")).outputs["Color"], bsdf.inputs["Base Color"])
    if os.path.exists(p("roughness")):
        nt.links.new(img("roughness", p("roughness")).outputs["Color"], bsdf.inputs["Roughness"])
    if os.path.exists(p("normal_gl")):
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(img("normal", p("normal_gl")).outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
```

## Checks
- Every image printed with its colour space; only colour / emission maps sRGB.
- Normal convention known (file suffix `_gl` / `_dx`); sphere test still shows bumps as bumps.
- Texture memory estimated (w x h x channels x bytes) under budget; no 4K on bg props.
- No JPG on data maps; tiling repetition not visible at the widest shot.
