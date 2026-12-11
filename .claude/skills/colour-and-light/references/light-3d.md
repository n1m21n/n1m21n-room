# Light in 3D (Blender)

Engine specifics in `anim-3d`. This is the lighting design layer.

## 1. Three-point lighting

| Light | Position | Job | Intensity relative to key |
|---|---|---|---|
| Key | 30-45 deg off camera axis, 30-45 deg above | form, direction, mood | 1.0 |
| Fill | opposite side of camera, lower | lifts shadows | 0.12-0.5 (see ratios) |
| Rim / back | behind subject, opposite the key or above | separation from bg | 0.5-2.0 |
| Background | on the set, separate | controls bg value | as needed for the value plan |

### Key : fill ratios

| Ratio | Stops | Look |
|---|---|---|
| 2:1 | 1 | bright, commercial, product, comedy |
| 4:1 | 2 | standard drama |
| 8:1 | 3 | noir, threat, night |
| 16:1+ | 4+ | silhouette-adjacent, single practical |

- Measure on the subject's face/product (sample the render's linear values on the lit and shadow sides).
- Low-key scenes: drop the fill, keep a rim so the silhouette reads.
- Product: large soft key (area light 1-2 m, or a softbox plane), white/black cards for edge highlights,
  rim lights to draw the silhouette of glass and metal.

## 2. Colour temperature

| Source | Kelvin | Feel |
|---|---|---|
| Candle | 1800-1900 K | intimate |
| Tungsten bulb | 2700-3200 K | warm interior |
| Daylight | 5000-5600 K | neutral |
| Overcast | 6500-7500 K | cool, flat |
| Blue hour / moonlight (stylised) | 8000-12000 K | cold, night |

- Warm key + cool fill/rim (or the reverse) gives separation without extra brightness.
- Blender: Blackbody node into the light's colour, or pick hex from the palette's light partner.
- Keep the temperature plan in the colour script (warm/cool per act).

## 3. Toon / NPR shading

| Technique | Recipe | Engine |
|---|---|---|
| Shader to RGB + ramp | Diffuse BSDF -> Shader to RGB -> Color Ramp (Constant interpolation, 2-3 stops) -> Emission | Eevee only |
| Thresholds | shadow edge at ramp position 0.4-0.55; optional second band at 0.15-0.25 for core shadow | |
| Ramp colours | the palette's shadow/base/light partners per material (hex exact) | |
| Rim | Layer Weight (Facing) or Fresnel -> constant ramp at 0.7-0.85 -> add the rim colour | Eevee/Cycles |
| Outlines | Grease Pencil Line Art modifier, or inverted-hull (Solidify, flipped normals, backface culling) | both |
| Shadows | light shadow on; soft size 0 for hard cel edges | |

- Cycles has no Shader to RGB: for toon in Cycles use light-path tricks or bake; prefer Eevee for toon.
- Toon looks need few lights: one key (sun), ambient from the world at low strength; extra lights add bands.

## 4. World / HDRI

- HDRI for realistic reflections and ambient; strength 0.3-1.0. Rotate the HDRI (Mapping node Z rotation) to put
  its sun where the key spec says.
- For stylised scenes: world colour = ambient/shadow swatch at low strength (0.1-0.4), key from a sun lamp.
- Separate camera background from lighting: Light Path "Is Camera Ray" mix to show a flat bg colour while the HDRI
  still lights the scene.
- Downloading HDRIs counts as a download: ask the owner first.

## 5. Eevee vs Cycles notes

| Topic | Eevee | Cycles |
|---|---|---|
| Speed | real-time-ish; good for toon and motion design | path traced; slow on an 8 GB Mac |
| Toon (Shader to RGB) | yes | no |
| Shadows | shadow maps (4.2+ Eevee Next: virtual shadow maps, optional ray tracing) | physically exact |
| Bloom / glow | 4.2+: via compositor Glare node | compositor Glare node |
| Samples | 16-64 render samples usually enough | 64-512 + denoiser |
| Volumes | approximate | accurate, slow |

## 6. View transform and colour management

| Setting | Use |
|---|---|
| Standard | flat/toon/motion design: palette hex in = hex out (Emission strength 1.0, no exposure change) |
| AgX (default 4.0+) | realistic lighting; desaturates and compresses bright colours |
| Filmic (pre-4.0) | same family as AgX |
| Look / exposure / gamma | 0 / 0 / 1 unless grading deliberately |

- Probe a swatch: render a flat Emission plane with a palette colour and compare the output hex (tolerance +-2).
- Output 8-bit PNG for frames (sRGB), or 16-bit/EXR when grading later.

## 7. Checks

- Key direction matches the shot list; key:fill ratio measured.
- Rim present on low-key subjects.
- Toon bands: 2-3, edges hard, colours from the palette.
- Swatch probe passes under the chosen view transform.
