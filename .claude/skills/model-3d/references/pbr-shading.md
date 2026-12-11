# PBR shading: principles, Principled BSDF, real-world values

Physically based rendering (PBR) describes a surface with a few measured-ish values and lets the
renderer do the light. Valid in any engine (Blender, Unreal, Substance, Marmoset). For toon / NPR
shading see `../../anim-3d/references/toon-npr.md`; for maps see texture-maps.md; for node recipes see
procedural-and-layered.md. Items marked *(check your Blender version)*: Principled BSDF v2 (4.0)
renamed many inputs.

## Contents

- Principles
- Workflows: metal / rough vs spec / gloss
- Principled BSDF inputs (4.0+ names; legacy in brackets)
- Real-world values (metal / rough, linear-ish targets; sRGB albedo in brackets)
- Building a material from code
- Shading modes and normals (how geometry affects shading)
- PBR validation checks

## Principles
| Principle | Meaning | Practical rule |
|---|---|---|
| energy conservation | a surface never reflects more light than it receives; diffuse + specular <= 1 | albedo <= ~240 sRGB; do not stack emission to fake brightness |
| Fresnel | every surface reflects more at grazing angles | dielectrics: F0 ~0.04 (4%) head-on, ~100% at grazing; never set specular to 0 |
| microfacets | roughness = how scattered the micro-surface normals are | rough = wide dim highlight, smooth = small bright one; same energy |
| metals vs dielectrics | metals: no diffuse, coloured reflection; dielectrics: diffuse colour + white ~4% reflection | metallic is a 0 / 1 switch |
| everything has specular | cloth, skin, rock all reflect | keep Specular IOR Level 0.5 default |
| light is linear | maths in linear space; sRGB only for display and colour textures | colour maps sRGB, data maps Non-Color |

## Workflows: metal / rough vs spec / gloss
| | Metal / Roughness | Specular / Glossiness |
|---|---|---|
| maps | base colour, metallic, roughness | diffuse, specular (RGB F0), glossiness |
| metal colour | in base colour (metallic = 1) | in specular map; diffuse black |
| dielectric F0 | implied 0.04 (IOR 1.5) | painted grey ~60 sRGB in specular |
| smoothness | roughness (0 = mirror) | glossiness = 1 - roughness |
| used by | Blender Principled, Unreal, Unity URP/HDRP default, glTF | older game pipelines, some scans |
| convert | gloss -> roughness: `1 - g`; spec/diffuse -> metallic: metal where spec is coloured and bright (> ~180 sRGB) | |
Default to metal / rough; convert spec / gloss assets on import.

## Principled BSDF inputs (4.0+ names; legacy in brackets)
| Input | Valid range | Meaning / notes |
|---|---|---|
| Base Color | albedo 30-240 sRGB = ~0.012-0.87 linear; most materials 50-220 | no lighting, no shadows, no AO baked in (for PBR); metals: reflectance colour 180-255 |
| Metallic | 0 or 1 | in-between only in transitions (dirt / rust over metal masks) |
| Roughness | 0-1; practical 0.05-1 | perceptual: 0.0 mirror, 0.2 polished, 0.4 satin, 0.6 matte-ish, 0.9 chalky; drive with a map |
| IOR | 1.0-3.0; dielectrics 1.45-1.5 (F0 ~0.034-0.04) | water 1.33, glass 1.5, plastic 1.46, diamond 2.42 |
| Specular IOR Level (Specular) | 0.5 default (= use IOR) | 0-1 scales F0; leave at 0.5 except artistic cavity spec reduction |
| Specular Tint | white | tints dielectric reflection; leave white for realism |
| Anisotropic + Rotation | 0-1 | brushed metal, hair; needs tangents / UVs |
| Subsurface Weight (Subsurface) | 0-1; skin 0.1-0.3 (with Random Walk) | Radius RGB per channel in metres x Scale: skin (1.0, 0.2, 0.1) x 0.01-0.05 for human scale |
| Subsurface Scale | object-size dependent | a 10 cm wax candle: 0.02-0.05; scale with object |
| Transmission Weight (Transmission) | 0 or 1 | glass, water, clear plastic; roughness 0-0.1 for clear, 0.2-0.4 frosted |
| Coat Weight (Clearcoat) | 0-1, Coat Roughness 0.0-0.1 | car paint, varnish, lacquer, wet surfaces |
| Sheen Weight (Sheen) | 0-1, Sheen Roughness ~0.5 | velvet, cloth fuzz, peach skin |
| Emission Color + Strength | strength 0 default in 4.0+; 1-10 for in-frame practicals | emitters light the scene in Cycles / Eevee raytrace; for toon flat colour use Emission only |
| Alpha | 0-1 | cutouts (leaves, decals); see alpha modes |
| Normal | from Normal Map / Bump node | never plug a colour texture directly into Normal |
| Thin Film (4.2+) | thickness nm, IOR | soap bubbles, oil sheen *(check your Blender version)* |

### Alpha modes
| Mode | Use | Blender |
|---|---|---|
| opaque | default | - |
| clip / hashed | cut-outs (leaves, chain-link, hair cards) | Eevee material settings render method / blend mode *(check your Blender version: 4.2 Eevee Next replaced Blend Mode with Render Method Dithered / Blended)* |
| blended | true transparency (smoke cards, glass in Eevee legacy) | sort problems: avoid overlapping blended surfaces |
| transmission | physically refractive glass | Transmission Weight 1, not Alpha |
Rule: glass = Transmission, holes = Alpha. Alpha 0 on glass makes it invisible, not glassy.

## Real-world values (metal / rough, linear-ish targets; sRGB albedo in brackets)
| Material | Base colour (sRGB) | Metallic | Roughness | Other |
|---|---|---|---|---|
| matte plastic | any hue, value 40-220 | 0 | 0.4-0.6 | IOR 1.46 |
| glossy plastic | any | 0 | 0.1-0.25 | coat optional |
| rubber (tyre) | 40-60 grey | 0 | 0.7-0.9 | |
| painted metal | paint colour 40-220 | 0 (the paint is dielectric) | 0.3-0.5 | coat 0.5-1 for car paint; metal shows only at chips (mask) |
| steel / iron | (140-170) neutral | 1 | 0.15-0.4; brushed 0.3 + anisotropic 0.5 | |
| aluminium | (230-235) | 1 | 0.2-0.4 | |
| gold | (255, 226, 155) | 1 | 0.1-0.3 | |
| copper | (250, 208, 192) | 1 | 0.15-0.35 | |
| chrome | (245-250) | 1 | 0.0-0.08 | |
| raw wood | (120-180, warm) | 0 | 0.5-0.8 | |
| varnished wood | (90-160, warm) | 0 | 0.5-0.7 | coat 0.6-1, coat rough 0.05 |
| fabric / cotton | 40-220 | 0 | 0.8-1.0 | sheen 0.3-1 |
| velvet | saturated 30-120 | 0 | 0.8-1 | sheen 1, sheen roughness 0.3-0.5 |
| skin | light (200, 160, 140), mid (160, 110, 85), deep (90, 60, 45) | 0 | 0.35-0.55 (oily T-zone 0.3) | SSS weight 0.1-0.3, radius (1, 0.2, 0.1) |
| wax / soap | 200-240 | 0 | 0.3-0.5 | SSS weight 0.5-1 |
| glass | white (Base Color = tint) | 0 | 0.0-0.05 | Transmission 1, IOR 1.5 |
| water | white | 0 | 0.0-0.05 | Transmission 1, IOR 1.33; depth tint via Volume Absorption |
| ceramic glazed | 180-240 | 0 | 0.05-0.2 | coat 1 optional |
| concrete | (110-160) | 0 | 0.7-0.95 | |
| charcoal / asphalt | (40-60) | 0 | 0.8-0.95 | |
| fresh snow | (230-240) | 0 | 0.6-0.8 | SSS 0.2-0.5 |
| leaf | (40-100 green) | 0 | 0.4-0.6 | Transmission / translucency small, alpha clip |

## Building a material from code
```python
def srgb_to_lin(c):                                   # c in 0-255
    c = c / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def pbr_mat(name, rgb, rough=0.5, metal=0.0, **extra):
    m = get_mat(name); nt = m.node_tree
    bsdf = node(nt, "BSDF_PRINCIPLED")                # by type, never nodes["Principled BSDF"]
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        out = node(nt, "OUTPUT_MATERIAL") or nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    def inp(*names):                                  # 4.0+ name first, then legacy
        for n in names:
            s = bsdf.inputs.get(n)
            if s is not None: return s
        raise KeyError(f"{names}: have {[s.name for s in bsdf.inputs]}")
    inp("Base Color").default_value = (*(srgb_to_lin(c) for c in rgb), 1)
    inp("Roughness").default_value = rough
    inp("Metallic").default_value = metal
    alias = {"coat": ("Coat Weight", "Clearcoat"), "sheen": ("Sheen Weight", "Sheen"),
             "sss": ("Subsurface Weight", "Subsurface"), "transmission": ("Transmission Weight", "Transmission"),
             "ior": ("IOR",), "emission_strength": ("Emission Strength",)}
    for k, v in extra.items(): inp(*alias[k]).default_value = v
    return m
steel = pbr_mat("MAT_steel", (160, 162, 165), rough=0.3, metal=1)
glass = pbr_mat("MAT_glass", (255, 255, 255), rough=0.02, transmission=1.0, ior=1.5)
```
- Print `[s.identifier for s in bsdf.inputs]` once per Blender version.
- `material.diffuse_color` is viewport only; render colour comes from the node.

## Shading modes and normals (how geometry affects shading)
| Setting | Effect | Use |
|---|---|---|
| Flat | one normal per face; faceted | low-poly style, hard mechanical facets |
| Smooth | interpolated vertex normals | organic, subdivided |
| Smooth by Angle (4.1+; was Auto Smooth) | smooth below angle (30 deg default), sharp above | hard surface with soft areas *(check your Blender version)* |
| marked sharp edges | split normals along edges | crisp panel lines without geometry |
| Weighted Normal mod | big faces dominate normals | flat booleaned faces read flat, bevels catch highlights |
| custom normals (Normal Edit / Data Transfer) | steer shading independent of geometry | toon faces (transfer normals from a sphere for clean cel shadows), foliage |
| normal / bump map | per-pixel normal detail | fine detail; does not change silhouette |
- Bad normals beat good materials: fix shading on a grey matcap before touching material values.
- Toon tip: shadow shapes follow normals, so stylised faces use normals transferred from a simpler
  proxy (anim-3d toon-npr.md).

## PBR validation checks
| Check | Pass | How |
|---|---|---|
| albedo range | 2nd-98th percentile in 30-240 sRGB (metals 180-255) | numpy over the base colour image or sampled render with Base Color pass |
| metallic | values only 0 / 1 except masked transitions | histogram of metallic map |
| roughness variation | std > 0.03 on hero surfaces | histogram |
| no lighting in albedo | no baked shadows / highlights (unless deliberate hand-painted style) | view Base Color pass / albedo flat |
| colour spaces | colour maps sRGB, everything else Non-Color | print `img.colorspace_settings.name` for all images |
| neutral test | asset under a neutral HDRI / grey studio and the shot light | A/B still |
| scale | SSS radius / procedural scale fit real size | applied scale, object dims printed |
```python
import numpy as np
def albedo_check(img):
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)[:, :3]   # linear if float image
    lo, hi = np.percentile(px.mean(1), [2, 98])
    print(img.name, "2-98%:", round(lo, 3), round(hi, 3), "target ~0.012-0.87 linear")
```
(`img.pixels` of an 8-bit sRGB image is returned in linear float in Blender; verify once.)
