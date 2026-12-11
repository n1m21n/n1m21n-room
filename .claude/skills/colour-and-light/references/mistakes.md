# Colour and light mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Frame is muddy | everything mid-value, no value groups | 3-5 groups, gaps >= 0.15 L | value histogram, greyscale |
| Focal point does not pop | focal L gap < 0.3; bg as contrasty as the subject | raise focal contrast, cut bg contrast 30-50% | squint at 64 px |
| Accent everywhere | accent used for decoration | accent <= 10% of pixels, only on the focus | swatch bar on colour script |
| Garish | many high-chroma hues at equal area | 60/30/10; neutrals C < 0.02 | palette area measure |
| Colours look generic | palette from memory | extract from refs in OKLab, owner A/B | palette sheet |
| Brand colour wrong | hex guessed or view transform shift | sample from the brand guide/screenshot; Standard view transform in 3D | swatch probe |
| Scenes feel like different films | a new palette per world/scene | one family; shift one variable per act | colour-script strip |
| No emotional arc | same temperature/value every shot | plan temperature/value per act | colour-script strip + grey row |
| Peak does not feel like a peak | every shot at maximum saturation/contrast | reserve extremes for peaks | colour-script strip |
| Muddy transition | sRGB interpolation | OKLab/OKLCH | midpoint still |
| Complementary fade goes grey | straight OKLab line through C 0 | OKLCH arc or 3-stop path | midpoint still |
| Banding in dark gradients | 8-bit, smooth gradient, no dither | 1-2% noise, 10-bit encode | still at 200% zoom, encoded file |
| Text unreadable during a swap | contrast checked at ends only | per-frame contrast or hide text | contrast trace |
| Colour-blind viewers lose meaning | red/green pair with equal L | L gap >= 0.2 or shape cue | CVD simulation |
| Shadows point different ways | per-part shade side, mirrored parts | one key direction per shot | light-direction overlay |
| Hands/arms shade differently | mirrored drawing code mirrors the shade | shade side from the key, not the part's local side | stills sheet |
| Characters float | no contact shadow | contact ellipse 1.0-1.3x footprint | stills sheet |
| Subject vanishes when lights dim | dim applied equally to subject and ground | keep the subject 0.1-0.2 L above the ground | dimmed still |
| Shadow colour dead / dirty | shadow = black or desaturated base | shadow partner: lower L, hue toward ambient | palette sheet |
| Glow looks cheap | gaussian glow on a flat graphic style | flat stepped halo rings | A/B stills |
| Flashing hurts | full-screen white flashes or > 3/s | L pulse +0.05-0.12, <= 3 flashes/s | per-frame mean L trace |
| 3D toon has too many bands | several lights + smooth ramp | one key, constant ramp 2-3 stops | render still |
| 3D render looks washed | AgX on a flat palette | Standard view transform | swatch probe |
| Night scene unreadable | low key without rim | add rim or keep focal L gap | greyscale |

## Diagnosis by complaint

| Owner / viewer says | Check first | Then |
|---|---|---|
| "muddy" | value histogram (one mid hump?) | transition midpoints in sRGB? |
| "flat" | value groups and focal L gap | light planes missing; no rim on dark subjects |
| "garish" / "too much" | accent share, number of high-chroma hues | neutrals with chroma > 0.02 |
| "washed out" | 3D view transform; grade lifting blacks | atmosphere mix too strong on the subject plane |
| "too dark" | mean L vs the planned key; subject L above ground | dim floor; display brightness of the review device |
| "can't read the text" | WCAG ratio on the actual frame | mid-transition frames; grain/vignette over the text |
| "looks like a different film" | palette family per scene | one variable changed per act? |
| "looks cheap" | glow treatment, gradient banding | too many hues; pure black shadows |
| "where do I look" | squint at 64 px | accent on more than one object |

## Review order

1. Palette sheet: named swatches, value steps, accent rarity, shadow/light partners.
2. Colour-script strip with greyscale row and swatch bars.
3. Key stills: squint, greyscale, threshold, CVD simulation.
4. Light-direction overlay per shot.
5. Transition midpoint sheet (u = 0.25 / 0.5 / 0.75).
6. Contrast trace for every text element across its life.
7. 3D only: swatch probe and key:fill measurement.

## Measuring helpers

| Measure | How |
|---|---|
| Accent share | pixels within OKLab distance 0.08 of the accent swatch / total |
| Focal L gap | mean L in a disc on the focal point minus mean L of the ring around it (r to 2r) |
| Bg contrast | local contrast (max-min L, radius 5% width) averaged outside the focal disc |
| Flash rate | per-frame mean L; count rises > 0.1 within 3 frames, per second |
| Transition muddiness | chroma and L at the midpoint vs the min of both ends (fail if lower by > 0.03 L or > 30% C) |
