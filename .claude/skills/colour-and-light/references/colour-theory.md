# Colour theory

The vocabulary and the relationships behind every palette, grade and shading decision. Palette building and
extraction: `palettes.md`. Interpolation maths (RGB <-> OKLab/OKLCH): `transitions.md` §2.

## Contents

- 1. The dimensions of a colour
- 2. Wheels
- 3. Harmonies
- 4. Warm, cool, temperature
- 5. Context effects
- 6. Saturation budget
- 7. Meaning and psychology (tendencies, not rules)
- 8. Common mistakes

## 1. The dimensions of a colour

| Term | Meaning | Measure it as | Not the same as |
|---|---|---|---|
| Hue | position on the wheel (red, orange ...) | OKLCH h, degrees | HSV H (unevenly spaced perceptually) |
| Value / lightness | how light it reads in greyscale | OKLab / OKLCH L, 0-1 | HSV V (V = max channel), HSL L (= (max+min)/2) |
| Chroma | colourfulness relative to a grey of the same L | OKLCH C, 0 to ~0.32 in sRGB | saturation |
| Saturation | chroma relative to its own lightness (C / L in OKLab terms; HSV S = 1 - min/max) | HSV S for picking, C/L for reasoning | chroma |
| Temperature | warm vs cool feel, relative to neighbours | hue band (§4) | white-balance Kelvin (a light-source property) |
| Tone | a colour mixed toward grey; tint = toward white; shade = toward black | | |

### Why OKLCH, not HSV, to reason

All six sRGB primaries/secondaries are HSV S = 1, V = 1, yet (measured):

| sRGB | OKLCH L | C | h |
|---|---|---|---|
| #FF0000 red | 0.628 | 0.258 | 29 |
| #FF8000 orange | 0.732 | 0.186 | 53 |
| #FFFF00 yellow | 0.968 | 0.211 | 110 |
| #00FF00 green | 0.866 | 0.295 | 143 |
| #00FFFF cyan | 0.905 | 0.155 | 195 |
| #0000FF blue | 0.452 | 0.313 | 264 |
| #FF00FF magenta | 0.702 | 0.322 | 328 |

- "Same V" spans L 0.45-0.97: HSV hides the value jump between yellow and blue. Use L for value decisions.
- Rotating HSV H at fixed S/V changes lightness; rotating OKLCH h at fixed L/C does not (until the gamut edge).
- Max chroma depends on hue and L: yellow peaks near L 0.97, blue near L 0.45. A palette with equal C across hues
  is not reachable at equal L; reduce C to the weakest hue or let L vary.
- Rule: pick in any picker, then store and reason in OKLCH (L, C, h); store hex for the code.

## 2. Wheels

| Wheel | Primaries | Complement pairs | Use |
|---|---|---|---|
| Artist RYB | red, yellow, blue | red-green, yellow-violet, blue-orange | painting tradition, briefs from illustrators, "complementary" in art talk |
| RGB / HSV | red, green, blue (light) | red-cyan, green-magenta, blue-yellow | screens, additive light, channel curves |
| Perceptual (OKLCH, opponent axes) | a: green<->red, b: blue<->yellow | ~180 deg in h | measuring, harmonies, transitions |

- The wheels disagree on complements (RYB red <-> green, RGB red <-> cyan). Name the wheel when you say
  "complementary". Default to OKLCH h; sanity check that the pair also reads as opposite to the owner.
- Blue/orange is opposite on all three wheels: the most robust complementary pair.

## 3. Harmonies

Angles in OKLCH h. Ratios = area share. One hue always dominates; equal areas look undecided.

| Harmony | Hues | Area ratio | When | Watch out |
|---|---|---|---|---|
| Monochrome | 1 hue, L and C vary | 100 (value range >= 0.5 L) | mood pieces, brand films, flashbacks | needs strong value structure or it goes flat |
| Analogous | 3 hues within 30-60 deg total | 60 / 30 / 10 | calm, natural, warm or cool worlds | low hue contrast: separate with value |
| Complementary | h and h+180 | 70-80 / 20-30, accent <= 10 | focal pop, hero vs ground, conflict | 50/50 vibrates; mixes go grey (`transitions.md` §3) |
| Split-complementary | h, h+150, h+210 | 60 / 25 / 15 | complementary punch with less tension | |
| Triadic | h, h+120, h+240 | 60 / 30 / 10, two hues muted (C x0.4-0.6) | playful, kids, folk, pop | garish if all three at full C |
| Tetradic / rectangle | two complementary pairs | 50 / 25 / 15 / 10 | rich multi-world films | hardest; one hue dominant, others muted |
| Accent on neutral | neutrals + 1 hue | 90 / 10 | product, UI, editorial, premium | accent rarity is the whole effect |

- Harmony is a starting point; value structure (`value.md`) decides whether it works.
- Law of areas (Goethe/Itten light values yellow 9, orange 8, red 6, green 6, blue 4, violet 3): harmonious areas
  are inverse to brightness, e.g. yellow : violet = 1 : 3, orange : blue = 1 : 2, red : green = 1 : 1.
  Bright, high-chroma hues take small areas.

## 4. Warm, cool, temperature

| Band (OKLCH h) | Reads as |
|---|---|
| 0-110 (red, orange, yellow) | warm |
| 110-180 (yellow-green, green) | neutral to cool, depends on neighbours |
| 180-290 (cyan, blue, blue-violet) | cool |
| 290-360 (violet, magenta, crimson) | cool-to-warm depending on the red share |

- Temperature is relative: a violet is warm next to blue and cool next to orange. Judge in context.
- Warm advances, cool recedes (with equal L and C): use for depth and focus, see `compositing/references/depth-cues.md`.
- Light and shadow trade temperature: warm key -> cool shadows; cool key -> relatively warm shadows
  (`shading-colour.md`).
- Kelvin describes a light source (low K = warm). A warm grade on a cool scene is a choice, not a correction.

## 5. Context effects

| Effect | What happens | Rule |
|---|---|---|
| Simultaneous contrast | a colour shifts away from its surround: grey on blue looks warm, grey on orange looks cool | approve swatches on the real background, never on white |
| Lightness contrast | same L looks lighter on dark grounds, darker on light | measure L, then confirm on the frame |
| Chroma contrast | a muted colour looks more saturated next to greys, duller next to vivid colours | to make an accent pop, desaturate its neighbours instead of boosting it |
| Bezold / spreading | small repeated elements blend toward their line or fill colour | test pattern colours at final size |
| Area | large areas look more saturated and lighter than a small chip | pick ground colours on large patches; lower C 10-20% vs the chip |
| Adaptation | after 2-5 s of a colour cast the eye neutralises it | a cast needs a neutral reference (white, skin) to be felt; cuts reset adaptation |

Test: place each key swatch on every ground it will sit on (A/B sheet) before locking.

## 6. Saturation budget

Saturation is a budget spent where the eye should go.

| Measure | Calm frame | Peak / payoff |
|---|---|---|
| Pixels with OKLCH C > 0.12 | <= 10-15% | up to 30% |
| Mean C of the frame | 0.03-0.07 | 0.08-0.14 |
| High-chroma hues (C > 0.12) in view | 1 | 2 |
| Ground / neutral C | < 0.02-0.05 | |

- Spending the budget everywhere leaves nothing for the peak (`colour-script.md` §2).
- Raise focus by lowering everything else (chroma x0.3-0.6 off-focus), not by pushing the subject past gamut.

## 7. Meaning and psychology (tendencies, not rules)

Colour meaning is learned. It changes with culture, religion, region, generation, genre and the film's own
established code. A film can redefine a colour in its first act; consistency inside the film beats any table.

| Colour | Common tendencies (broad, often Western/global screen culture) | South Asian context examples |
|---|---|---|
| Red | energy, love, danger, warning, heat | auspicious; Hindu bridal wear, sindoor, alta, kumkum; shakti/the goddess; celebration; also danger signage |
| Marigold / saffron-orange | warmth, joy, autumn | marigold garlands at weddings, pujas, Diwali, also funerals and memorials; offerings, festivity |
| Saffron (bhagwa) | | sacred, renunciation, sadhus and ascetic orders; also politically and religiously coded today: use deliberately |
| Yellow | optimism, caution, attention | haldi ceremony, Basant Panchami / spring, mustard fields; turmeric = purity, blessing |
| White | purity, clean, clinical, Western bridal | mourning and widowhood in many Hindu communities; peace, Jain and Gandhian simplicity; Kerala off-white + gold (kasavu) is festive |
| Green | nature, growth, safety, go | fertility, prosperity, monsoon; associated with Islam; part of the flag; can carry communal coding |
| Blue | calm, trust, cold, technology, sadness | Krishna and Shiva iconography (divine), indigo dye, Jodhpur blue city |
| Black | power, luxury, death, night | inauspicious for some rituals; kajal and black thread against the evil eye; protest |
| Pink / magenta | romance, play, femininity | Jaipur pink city, festivals, Holi gulal; rani pink in bridal and festive wear |
| Gold | wealth, premium | jewellery, wedding, temple, festivity |

- Ask the owner about the audience; record decisions in BRIEF §7. Do not assume one "Indian" reading:
  regions, religions and communities differ.
- Saffron and green paired, or saffron alone, can read as political or religious messaging. Flag it in review.
- Funeral vs wedding: white + marigold vs red + gold. Swapping them changes the scene's meaning.

## 8. Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Hues "match" but one jumps out | equal HSV V, unequal L | equalise or plan L in OKLCH | greyscale |
| Harmony looks garish | all hues at full C, equal areas | one dominant, others C x0.4-0.6, 60/30/10 | area count |
| Complementary scheme vibrates | 50/50 areas at equal L and high C | 70/30, L gap >= 0.15, or mute one side | stills A/B |
| Swatch approved but wrong in the frame | picked on white | approve on the real ground | context sheet |
| Accent does not pop | neighbours equally saturated | lower neighbours' C | saturation budget measure |
| Owner says "complementary" means something else | RYB vs RGB wheel | name the wheel; show both | palette sheet |
| Colour reads as a symbol the film did not intend | cultural association ignored | audience check; BRIEF §7 | owner review |
