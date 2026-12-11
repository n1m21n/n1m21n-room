---
name: colour-and-light
description: "Colour and light for any film, animation or motion design. Covers colour theory and harmony, colour meaning (incl. South Asian context), palettes from refs, colour scripts, value structure, 2D light planes and 3D lighting, shading colour (hue-shifted shadows, skin tones, moonlight), grading (lift / gamma / gain, curves, hue vs sat, split toning, white balance, secondaries, LUTs, shot matching, scopes), colour management (sRGB, Rec.709, P3, linear vs display, AgX / ACES, banding, ffmpeg colour tags) and OKLab colour transitions. Use when picking a palette, planning a colour arc, colouring a form, when asked to \"grade\", \"colour correct\", \"fix the curves\", \"lift the shadows\", \"match shots\", \"make a LUT\", \"white balance\", or when a frame looks muddy, flat, garish or washed out, or colours shift after encode."
---

# Colour and light

Colour carries mood and directs the eye; value carries form and readability. Part of the film library;
hub = `film-studio`. Rule of thumb: value first, temperature second, hue third, saturation last.

## Core rules

1. **Value before hue.** Every frame must read in greyscale: focal point holds the highest local value contrast
   (OKLab L difference >= 0.3 against its surround); backgrounds 30-50% lower contrast than the focal area.
2. **Limited palette.** 3-5 colours + neutrals for motion design and ads; 8-12 per world family for a film.
   Proportion 60 / 30 / 10 (dominant / secondary / accent); the accent covers 5-10% of pixels in calm frames.
3. **One accent hue per film or per world**, used only where the eye should go. At most one support hue.
4. **Neutrals carry almost no chroma** (OKLCH C < 0.02); accents 0.12-0.20. Saturate the focus, not everything.
5. **Build palettes from the references**, not from memory: extract in OKLab, sort by L, name every swatch,
   store hex values in one palette table in code. Never guess a brand or owner colour; sample it.
6. **Colour script before colour detail.** One strip (one thumbnail per beat or shot) showing dominant colour,
   accent, value key and temperature, signed off before shading shots.
7. **Temperature = emotion arc.** Shift temperature or ground lightness across acts; change one thing at a time.
   Over >= 1.5 s a shift reads as mood; under 0.5 s it reads as an event.
8. **One light direction per shot**, written in the shot list (e.g. key from screen-left, 45 deg up). Every
   part's shade plane, cast shadow and rim obeys it, including mirrored parts (both hands shade the same side).
9. **Interpolate colour in OKLab / OKLCH, never sRGB.** Test the midpoint frame of every transition.
10. **Contrast for text**: 4.5:1 body, 3:1 large text (WCAG 2.x), aim 7:1 over moving backgrounds. Check on
    every mid-frame of a transition, not only the end states.
11. **No meaning by colour alone**: red/green pairs also differ in value (L difference >= 0.2) or shape.
12. **No flashes above 3 per second**, never full-screen white flashes; beat pulses lift L by 0.05-0.12.
13. **3D: exact palette needs the Standard view transform**; AgX/Filmic shift hue and compress highlights.
14. **Reason in OKLCH (L, C, h), not HSV**: HSV V = 1 spans OKLab L 0.45 (blue) to 0.97 (yellow).
15. **Shadows rotate hue 10-40 deg toward the ambient** and keep chroma; never black or plain darker base.
    Lit-side and shadow-side L ranges never overlap (gap >= 0.06).
16. **Grade order**: balance -> match shots -> look -> secondaries -> finishing. Grade in float, quantise once.
    Typical correction ranges: lift +-0.05, gamma 0.85-1.2, gain 0.9-1.1, contrast 1.05-1.3 at pivot 0.461.
17. **Blur, glow, resize, light mixing in linear light**; picking and lerps in OKLab; flat overlaps may stay in
    display space. Deliver Rec.709, BT.709 matrix + tags, tv range; verify with ffprobe and a round-trip diff.
18. **Colour meaning is cultural**: check the audience (e.g. white = mourning, red = bridal in much of India).

## Adapt to the project

Read: BRIEF §7 (owner palette source, glow/blur bans, theme rules), the brand/adapter skill palette
(e.g. `motion-film` for Infinite), refs in `<project>/assets/refs/`, the medium.

| Default | Value | Project may override |
|---|---|---|
| Palette source | owner refs / album cover / brand guide | brand skill palette is binding |
| Palette size | 3-5 + neutrals (motion), 8-12 (film) | |
| Accent share | 5-10% of pixels | hero/payoff frames up to 20% |
| Shade plane | one shadow colour per world at 35-50% alpha, or a hand-picked shadow swatch per material | cel shadow hard edge vs soft |
| Light direction | key from upper screen-left | per shot, recorded |
| Glow | flat stepped halos, no blur | some projects allow soft glow on night scenes only |
| Theme | one theme per film (light or dark), variant = whole film | |
| 3D view transform | Standard for toon/flat; AgX for realistic | |
| Transition space | OKLab (OKLCH within 120 deg hue) | |

## Workflow

1. Save refs to `<project>/assets/refs/`; extract palettes (`references/palettes.md`); A/B two palette options on
   the same still; owner picks.
2. Write the palette table in code (one dict, named swatches, hex), plus shadow/light partners per material.
3. Build the colour script strip (`colour-script.md`): beats x (ground, accent, value key, temperature).
4. Value pass on key frames: greyscale + squint (`value.md`); fix values before hues.
5. Light plan per shot: key direction, shadow shape rules, rim, cast shadow (`light-2d.md` / `light-3d.md`).
6. Transitions: list every colour change with duration and space; render midpoint frames (`transitions.md`).
7. Contrast and colour-blind checks on text and key information.
8. Grade (if any) per `grading.md` order; check scopes and the encoded file (`colour-management.md` §7).
9. Run `mistakes.md` on the stills sheet.

## Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Muddy transition midpoint | sRGB lerp between saturated hues | OKLab/OKLCH lerp | midpoint still |
| Focal point does not pop | equal value contrast everywhere | raise focal contrast, lower bg 30-50% | squint / greyscale test |
| Frame looks garish | many saturated hues at equal weight | 60/30/10, neutrals near C 0 | palette area count |
| Worlds feel like different films | a new palette per scene | one palette family, shift one variable | colour-script strip |
| Shadows disagree | shade side picked per part, mirrored parts flip | one key direction per shot | light-direction overlay |
| Glow looks cheap / blurry | gaussian glow on a flat style | stepped flat halo rings | stills A/B |
| Text unreadable mid-transition | contrast checked only at ends | check every frame or hide text during the swap | contrast trace |
| 3D colours off-palette | AgX/Filmic view transform | Standard view transform for flat looks | swatch probe on render |
| Shadows grey / dirty | shadow = darker base, no hue shift | rotate hue toward ambient, keep C (`shading-colour.md`) | palette sheet |
| Colours shift after encode / in QuickTime | 601 matrix, range or tag mismatch | BT.709 matrix + tags, tv range (`colour-management.md`) | ffprobe + round-trip diff |
| Shots in a scene don't match | graded one by one | match to a hero shot on scopes (`grading.md` §9) | split-screen sheet |

Full table: `references/mistakes.md`.

## Related skills

Pairs with design-style, compositing, motion-animation, film-direction, anim-2d, anim-3d, model-3d, film-studio (hub).

## References

| File | Read when |
|---|---|
| `references/palettes.md` | extracting/building a palette, ink/plate palettes, contrast and colour-blind checks |
| `references/colour-script.md` | planning colour across acts/beats; building the strip sheet |
| `references/value.md` | value structure, squint/greyscale tests, focal contrast numbers |
| `references/light-2d.md` | light and shadow in flat 2D: planes, cel shapes, rim, cast shadows, glow without blur |
| `references/light-3d.md` | lighting a 3D scene: three-point ratios, temperature, toon ramps, HDRI, Eevee/Cycles |
| `references/transitions.md` | any animated colour change: OKLab math, midpoint test, gamut |
| `references/colour-theory.md` | hue/value/chroma vocabulary, wheels, harmonies + ratios, warm/cool, context effects, saturation budget, colour meaning |
| `references/grading.md` | tonal ranges, lift/gamma/gain, curves, split tone, WB, secondaries, looks, LUTs, shot matching, scopes, numpy grade code |
| `references/colour-management.md` | colour spaces, transfer functions, linear vs display, view transforms, banding, ffmpeg tags/range, player shifts |
| `references/shading-colour.md` | colouring a form: highlight/base/terminator/shadow/reflected/occlusion, skin tones, coloured light, night |
| `references/mistakes.md` | reviewing colour and light on a stills sheet |

## Case studies (examples, not rules)

- **ek-pinjare-mai** (`~/music videos/ek-pinjare-mai/`): thermal palette from the album cover (indigo walls,
  blue/violet checker, coral skin, cream/sun accents; `lib/room2d.py C`, `lib/man2d.py C`); one psychedelic
  palette for all dream worlds after separate per-world palettes read as different films (BRIEF §8 r8);
  skin flush coral -> magenta with the choke (`FLUSH`); act V lights-out via `DIM` mixing every swatch 90%
  toward night `#0A0628`; flat light/shadow planes (shade `#140B52` at 0.42 alpha), key light screen-left on
  both hands (r11c fix). Owner banned blur, so glows are flat alpha pools.
- **Infinite launch films** (`motion-film`): coral accent on navy, 60/30/10, OKLab transitions, one theme per film.
