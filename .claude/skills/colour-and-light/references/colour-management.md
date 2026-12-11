# Colour management

Which numbers mean which colours, where maths must be linear, and how to deliver a file that looks the same in
every player. Encode commands: `compositing/references/finishing.md` §5. Blender view transforms: `light-3d.md` §6.

## Contents

- 1. Colour spaces
- 2. Transfer functions
- 3. Linear, display-referred, scene-referred
- 4. View transforms (scene-referred -> display)
- 5. Bit depth, banding, dithering
- 6. Video tags and range
- 7. Checking a delivered file
- 8. Common mistakes

## 1. Colour spaces

A space = primaries (the gamut triangle) + white point + transfer function (the encoding curve).

| Space | Primaries (xy) R / G / B | White | Transfer | Share of CIE 1931 xy | Use |
|---|---|---|---|---|---|
| sRGB | 0.64,0.33 / 0.30,0.60 / 0.15,0.06 | D65 | sRGB piecewise (~2.2) | ~36% | web, PNG, design tools, skia default |
| Rec.709 (BT.709) | same as sRGB | D65 | camera OETF ~0.45; display EOTF BT.1886 gamma 2.4 | ~36% | HD video delivery |
| Display P3 | 0.680,0.320 / 0.265,0.690 / 0.150,0.060 | D65 | sRGB curve | ~46% | Apple screens, modern phones, wide-gamut web |
| DCI-P3 | same as P3 | DCI white (~6300 K) | gamma 2.6 | ~46% | cinema projection |
| Rec.2020 (BT.2020) | 0.708,0.292 / 0.170,0.797 / 0.131,0.046 | D65 | BT.1886 (SDR), PQ or HLG (HDR) | ~76% | UHD, HDR delivery |
| ACEScg (AP1) | wide, near 2020 | ~D60 | linear | | CG working space |
| ACES2065-1 (AP0) | beyond visible | ~D60 | linear | | archive / interchange |

- sRGB and Rec.709 share primaries: the same RGB numbers, different viewing assumptions (sRGB ~80-200 nit office;
  709/BT.1886 100 nit dim room, gamma 2.4).
- An sRGB file shown on a P3 screen without management looks over-saturated (numbers stretched to the wider
  primaries). Tags prevent this.
- Default for code-rendered films: author in sRGB, deliver Rec.709 SDR. Wide gamut / HDR only when briefed.

## 2. Transfer functions

| Curve | Formula (encoded V from linear L, 0-1) | Note |
|---|---|---|
| sRGB | V = 12.92 L if L <= 0.0031308 else 1.055 L^(1/2.4) - 0.055 | linear toe; overall ~ gamma 2.2 |
| Gamma 2.2 | V = L^(1/2.2) | what many displays actually decode sRGB with |
| BT.1886 | L = V^2.4 (display) | 709 viewing in a dark room |
| Rec.709 OETF | V = 4.5 L if L < 0.018 else 1.099 L^0.45 - 0.099 | camera side; not a display curve |
| PQ (ST 2084) | absolute, up to 10 000 nit | HDR10 |
| HLG | relative, SDR-compatible | broadcast HDR |

Reference numbers: 18% grey (linear 0.18) encodes to 0.461 sRGB (118/255); encoded 0.5 is only 0.214 linear;
a 50/50 linear mix of black and white is 0.735 encoded (188/255).

## 3. Linear, display-referred, scene-referred

| State | Values | Where it lives | Good for |
|---|---|---|---|
| Display-referred, encoded | 0-1, gamma-encoded | PNG, hex palettes, skia/Figma defaults | picking colours, flat graphic overlaps that must match design tools |
| Linear, display-referred | 0-1, proportional to light | linearised before maths | blending light, blur, resize, motion blur, alpha over photos |
| Scene-referred linear | 0 to unbounded (sun = 50+) | renders, EXR, ACEScg | physically based lighting; needs a view transform to display |

Must be linear (or results go dark and dirty at edges):

| Operation | Display-space error |
|---|---|
| Blur / glow / bloom | dark fringes between bright and dark regions |
| Additive light, light pools, screen of lights | too weak, hue shifts |
| Downscale / resize | thin bright lines darken; text gets heavier |
| Motion blur, frame blending | bright objects lose energy in the trail |
| Mixing coloured lights (albedo x light) | wrong hue under coloured light (`shading-colour.md` §6) |
| White balance gains | colour casts left in shadows |

- Flat 2D styles: alpha over flat fills in display space matches what designers expect; keep it unless the look
  is light-based. Glows/blurs: linearise, operate, re-encode (`lin` / `unlin` in `transitions.md` §2).
- Perceptual decisions (lerps, harmonies, palette spacing) go in OKLab/OKLCH, which starts from linear RGB.

## 4. View transforms (scene-referred -> display)

| Transform | Behaviour | Use |
|---|---|---|
| Standard (sRGB OETF only) | values > 1 clip per channel; bright saturated lights skew to yellow/cyan/magenta | flat/toon renders where hex in = hex out |
| Filmic (Blender < 4.0) | log-like curve, smooth highlight roll-off, desaturates toward white | realistic lighting, older files |
| AgX (Blender 4.0+ default) | improved Filmic: smoother hue path to white, fewer skews; slightly muted | realistic and semi-stylised |
| Khronos PBR Neutral | keeps base colours close to authored values, gentle highlight compression | product/e-commerce renders matching swatches |
| ACES (RRT + ODT, ACES 2.0 output transforms) | industry pipeline; contrasty, saturated highlights in 1.x | multi-vendor VFX, camera-matched work |

- Pick one per film; the palette is approved through it. Switching later changes every colour.
- Probe: render a flat emission swatch per palette colour, compare output hex (+-2) (`light-3d.md` §6).
- Exposure belongs before the view transform; grade after it (display-referred) or in log before it, not both.

## 5. Bit depth, banding, dithering

| Depth | Levels per channel | Note |
|---|---|---|
| 8-bit full range | 256 | PNG, web |
| 8-bit limited (video) | 219 luma steps (16-235) | yuv420p delivery: fewer steps than the PNG |
| 10-bit | 1024 (876 limited) | x265 / ProRes; 4x finer |
| 16-bit / half float | 65536 / float | intermediates, EXR, grading |

- A dark gradient spanning 0.05 of range across 1920 px has ~13 code values in 8-bit: bands ~150 px wide.
- Dither before quantising: add uniform/triangular noise of +-0.5-1 LSB (1/255) in display space, per frame
  with a stepped seed (`compositing/references/texture-and-grain.md`). Or grain 1-2%.
- Grade in float (numpy float32), quantise once at the end: `np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)`.
- Platform re-encodes (Instagram, WhatsApp) add banding: avoid large smooth gradients below L 0.2.

## 6. Video tags and range

| Flag | Sets | Delivery value |
|---|---|---|
| `-colorspace bt709` | YUV matrix tag | bt709 |
| `-color_primaries bt709` | primaries tag | bt709 |
| `-color_trc bt709` | transfer tag | bt709 (or `iec61966-2-1` = sRGB curve) |
| `-color_range tv` | limited (16-235) vs `pc` full (0-255) | tv for delivery |

- Tags are labels only. The RGB -> YUV conversion must use the same matrix: ffmpeg's swscale defaults to BT.601
  when not told, so set it: `-vf scale=out_color_matrix=bt709:out_range=tv` (or `zscale=matrix=709:range=limited`).
  601 maths with a 709 tag = slightly shifted greens/reds, skin shifts.
- ffmpeg 8.x (tested 8.1.2): when a -vf filter runs, the output flags `-color_primaries` / `-color_trc` are dropped
  (ffprobe shows `unknown`). Set conversion and tags in one chain and verify with ffprobe:
  `-vf "scale=out_color_matrix=bt709:out_range=tv,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv"`
- Range mismatch: limited shown as full = washed-out greys (black at 16); full shown as limited = crushed blacks and
  clipped whites.
- Untagged files: players guess (HD usually 709, SD 601); browsers differ. Always tag.

### How players shift colours

| Player | Behaviour | Mitigation |
|---|---|---|
| QuickTime / Safari / macOS | colour-managed; bt709 trc is decoded with a ~1.96 display gamma, so 709 files look lighter / lower contrast than in an editor assuming 2.4 | tag consistently; judge on the target player; NLEs offer an Apple-matching "Rec.709-A" option |
| Chrome / Firefox | honour tags on most systems; untagged = guessed | tag 1-1-1 (bt709 x3), tv range |
| VLC / mpv | decode tags, mostly unmanaged display | |
| Instagram / YouTube / WhatsApp | re-encode; keep tags if sane | deliver clean 709 tv; avoid fine grain in dark gradients |
| Wide-gamut phones | manage tagged sRGB/709 correctly; untagged may oversaturate | tag |

## 7. Checking a delivered file

| Check | How | Pass |
|---|---|---|
| Tags | `ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_space,color_primaries,color_transfer,color_range -of default=nw=1 f.mp4` | yuv420p, bt709 x3, tv |
| Round trip | extract a frame with the matching matrix (`-vf scale=in_color_matrix=bt709:in_range=tv -frames:v 1 f.png`), diff vs the source PNG | mean abs diff < 2/255, palette swatches +-3 |
| Range | waveform / histogram of the decoded frame | black near 0, white near 1, no 16-level floor |
| Player | open in QuickTime and a browser next to the source still | owner approves on their usual player |
| Banding | decoded frame at 200%, darkest gradient shot | no visible steps |

## 8. Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Glows/blurs have dark rims | blur in encoded space | linearise, blur, re-encode | edge still at 200% |
| Resized frames darker / lines heavier | resize in encoded space | linear resize | thumbnail vs full |
| Washed out after encode | limited range shown as full, or QuickTime gamma | correct range tag; check target player | waveform floor; QuickTime check |
| Crushed blacks after encode | full range flagged as limited | `-color_range` matches the data | decoded histogram |
| Skin/greens shift slightly after encode | 601 matrix with 709 tags | explicit `out_color_matrix=bt709` | round-trip diff |
| Oversaturated on iPhone/Mac | untagged sRGB stretched to P3 | tag the file | phone check |
| 3D palette off | AgX/Filmic on a flat look | Standard view transform | swatch probe |
| Bands in dark sky | 8-bit quantisation, platform re-encode | dither, 10-bit master, lighter gradient | encoded still |
| Colours change between apps | one app managed, one not | judge on target player, tag everything | A/B on two players |
