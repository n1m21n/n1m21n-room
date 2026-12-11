# Shading colour

How to colour a form: which colour each light zone gets, in OKLCH numbers. Shapes of light and shadow planes
(clipping, cel shapes, cast and contact shadows): `light-2d.md`. Toon ramps in Blender: `light-3d.md` §3.
Values below are OKLab/OKLCH (L 0-1, C chroma, h degrees); maths in `transitions.md` §2.

## Contents

- 1. The zones of a lit form
- 2. Shadows shift hue, never just darker
- 3. Highlights
- 4. Value steps for flat and toon styles
- 5. Skin across complexions
- 6. Colour under coloured light
- 7. Night and moonlight
- 8. Checks
- 9. Common mistakes

## 1. The zones of a lit form

| Zone | Where | Colour rule (relative to base) |
|---|---|---|
| Highlight | specular spot on the key side | L +0.15-0.25, C x0.3-0.6, hue toward the light colour |
| Light / halftone | lit side | L +0.06-0.12, hue 5-15 deg toward the light |
| Base (local colour) | form under neutral light | the palette swatch |
| Terminator | edge between light and shadow | C peak: +10-30% C, L between base and shadow; 3-8% of form width (painted / illustrative only) |
| Shadow (form) | side away from the key | L -0.12 to -0.25, hue 10-40 deg toward the ambient, C kept or +0-15% |
| Core shadow | darkest band just past the terminator | shadow L -0.05-0.10 |
| Reflected / bounce light | inside the shadow, near the edge facing a lit surface | shadow L +0.03-0.06, hue toward the bounce surface colour; stays >= 0.08 L below base |
| Occlusion | contacts, creases, under chin, between fingers | shadow L -0.05-0.15, hue toward the local colour, C up (skin -> red-brown, foliage -> deep green) |
| Rim | silhouette edge opposite or behind the key | rim light colour, L near the light; 1-3% of form width |
| Cast shadow | on other surfaces | the receiving surface's shadow partner, not the caster's colour |

- Flat 2-tone: base + shadow only. 3-tone: + light or core. Illustrative: add terminator, reflected, highlight.
- Lit side and shadow side must not overlap in L: darkest light-side L > lightest shadow-side L by >= 0.06,
  including reflected light. Otherwise the form flattens.

## 2. Shadows shift hue, never just darker

| Shadow recipe | When |
|---|---|
| Hue toward the ambient (sky blue h ~240-260, interior bounce h of the walls) | daylight exteriors, most scenes |
| Hue toward the complement of the light colour | strongly coloured key (warm sunset key -> violet/blue shadows) |
| Hue toward red (h -5 to -15 deg), C up | skin and other translucent materials (subsurface) at the terminator and core |
| Hue toward a world shadow colour (one ambient at 35-50% alpha) | flat 2D worlds needing consistency (`light-2d.md` §2) |

- Never black, never base x0.5 grey, never plain desaturation: those read dirty and dead.
- Rotate along the shorter hue arc; cap the rotation at 40 deg or the material changes identity.
- Low L cuts the max chroma (gamut): a saturated red shadow cannot keep C 0.17 at L 0.38. Reduce C to the gamut
  edge at the target L and h (`transitions.md` §4); do not clip channels.

### Worked example (skin, medium complexion, warm key, sky ambient)

| Zone | L | C | h | Hex |
|---|---|---|---|---|
| Highlight | 0.85 | 0.045 | 70 | #E1C9AF |
| Base | 0.69 | 0.087 | 53 | #C68C68 |
| Terminator | 0.58 | 0.110 | 40 | #B16246 |
| Reflected (warm floor) | 0.56 | 0.080 | 48 | #9B664A |
| Shadow (warm, subsurface) | 0.52 | 0.095 | 38 | #97543F |
| Shadow far from key (cool sky) | 0.50 | 0.070 | 25 | #87534F |

Red cloth: base (0.55, 0.17, 25) #C13C3B -> shadow (0.38, 0.13, 15) #78182B -> highlight (0.75, 0.09, 45) #DE9C7E.

## 3. Highlights

- Shift toward the light colour (warm sun -> toward yellow, h +10-25 deg) and desaturate (C x0.3-0.6).
- Pure white highlights only on glossy/wet materials (eyes, metal, glass, sweat); matte cloth and skin stay tinted.
- Glossy: small, hard, high L (>= 0.92). Matte: broad, soft, L +0.10-0.15. Metal: highlight takes the metal's
  hue (gold highlight stays yellow), shadows very dark with sharp reflections.
- 1-3 highlights per part. More reads as noise.

## 4. Value steps for flat and toon styles

| Style | Steps | L gaps (base -> next) |
|---|---|---|
| Graphic 2-tone | base, shadow | shadow -0.15 to -0.25 |
| Anime / cel 3-tone | highlight, base, shadow | +0.10 / -0.15 |
| Toon 3D ramp | shadow, base, light (Constant ramp) | -0.18 / +0.08; ramp edge at 0.4-0.55 |
| Low-key / noir | base, deep shadow | -0.30 to -0.40, shadow hue toward ambient |
| Pastel / high key | base, soft shadow | -0.08 to -0.12, shadow C up slightly to keep it from going grey |

- Same delta L for every material in a shot so the light reads as one light.
- Shadow partner per material is stored in the palette table (`palettes.md` §2), not computed ad hoc per part.

## 5. Skin across complexions

Measured sample range (base, neutral light). Skin hue sits in a narrow band; complexions differ mainly in L and C.

| Complexion (sample) | Hex | L | C | h |
|---|---|---|---|---|
| Very fair | #F3D9C9 | 0.90 | 0.036 | 54 |
| Fair / light | #E8B898 | 0.82 | 0.071 | 55 |
| Medium / wheatish | #C68C67 | 0.69 | 0.087 | 53 |
| Tan / brown | #A0684A | 0.57 | 0.084 | 49 |
| Deep brown | #6E4331 | 0.43 | 0.066 | 43 |
| Very deep | #3F2619 | 0.30 | 0.044 | 48 |

- Skin hue h ~40-70; outside 30-80 reads ill, sunburnt or alien (unless intended, e.g. a flush or stylised cast).
- Deep skin: keep chroma (C >= 0.05 at L 0.4); greying it reads as poor lighting. Highlights on deep skin are
  cooler and more visible (specular, h toward the light, L +0.15-0.2); use them and a rim instead of lifting L.
  Deep shadow example: base (0.43, 0.066, 43) -> shadow (0.31, 0.07, 33) #4E2118, highlight (0.62, 0.03, 60).
- Never lighten a character's complexion to fix a dark scene; add light (rim, practical, key) instead.
- South Asian casts commonly span wheatish to deep brown (L ~0.35-0.75). Sample from the owner's refs.
- Warm zones: ears, nose tip, cheeks, knuckles carry +0.01-0.03 C toward red (h 30-40).
- Lips: h 10-30, L -0.08-0.15 vs skin; not a separate saturated red unless styled.

## 6. Colour under coloured light

Object colour = albedo x light colour, per channel, in linear RGB (`colour-management.md` §3).

```python
lit = unlin(lin(albedo) * lin(light_rgb) * intensity)   # transitions.md lin/unlin
```

- A colour the light lacks goes dark: red cloth (0.8, 0.1, 0.1) under blue light (0.2, 0.3, 1.0) -> L 0.19,
  dark magenta. Plan key props so they survive the scene light.
- Coloured key, neutral-ish fill: lit side takes the key hue, shadow side takes the fill/ambient hue.
- Two coloured lights (e.g. magenta key, cyan rim): each zone takes one hue; overlaps mix additively in linear.
- In flat 2D: tint each zone with the light colour at 15-35% (multiply or OKLab mix toward the lit result)
  rather than repainting swatches by eye.

## 7. Night and moonlight

| Element | OKLCH (approx) | Hex |
|---|---|---|
| Moon key / rim | L 0.75-0.85, C 0.03-0.06, h 220-250 | #9FC4DA |
| Night ground | L 0.15-0.30, C 0.03-0.06, h 250-280 | #16213A |
| Night shadow | L 0.08-0.15, C 0.04-0.07, h 270-290 (violet, not black) | #060421 |
| Skin in moonlight | L 0.35-0.5, C 0.03-0.05, h drifts toward 330-360 (cool) | #5A4558 |
| Warm practical (window, lamp, fire) | L 0.75-0.9, C 0.12-0.16, h 60-80 | |

- Convention, not physics: moonlight is rendered cool and low-chroma because night vision loses colour.
- Overall C x0.4-0.6 vs day; value key low (mean L 0.15-0.35, `value.md` §1).
- Keep the subject 0.1-0.2 L above the ground; a cool rim does this without lifting the whole frame.
- One warm practical per shot gives the strongest night contrast (warm/cool focal device).
- Avoid pure black and C 0 night: violet or blue darks keep it night, black keeps it a void.

## 8. Checks

- Light-side and shadow-side L ranges do not overlap (gap >= 0.06).
- Every material has a stored shadow and light partner; same delta L across materials in a shot.
- Shadows: hue rotated 10-40 deg, C not reduced (except gamut); no black.
- Highlights: tinted and desaturated except glossy materials.
- Skin: h 40-70, C held on deep complexions, no lightening to fix dark scenes.
- Coloured light: key props tested as albedo x light.

## 9. Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Shadows dirty / grey | shadow = darker or desaturated base | hue shift toward ambient, keep C | palette sheet |
| Form looks flat | light and shadow L ranges overlap; reflected light too bright | gap >= 0.06; reflected >= 0.08 below base | greyscale |
| Skin looks dead / grey in shadow | no warm subsurface shift | shadow h -5 to -15 deg, C up | skin sheet |
| Deep skin muddy | C dropped and L lifted to "fix" darkness | keep C, add rim and specular | skin sheet, greyscale |
| Materials look like one plastic | same highlight treatment everywhere | glossy hard white, matte broad tinted | material sheet |
| Light reads as several lights | different delta L per material | one delta per shot | stills sheet |
| Red prop vanishes under blue light | albedo lacks the light's channels | change the prop colour or add a rim of another hue | lit test still |
| Night looks like a black void | pure black shadows, C 0 | violet/blue darks, cool rim, warm practical | night still |
| Cast shadow colour wrong | caster colour used | receiving surface's shadow partner | stills sheet |
