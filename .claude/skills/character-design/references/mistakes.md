# Character design mistakes

| # | Symptom | Root cause | Fix | Caught by |
|---|---|---|---|---|
| 1 | Generic, "puppet" look | rig primitives (hulls, capsules, default meshes) defined the shapes | draw the hero pose as shapes first; choose a rig that holds them | ref vs sheet A/B |
| 2 | Not as good as the reference character | reference was designed 2D-first; ours from the rig | 2D redesign, keep the joint chain / paths for shot data | ref vs sheet A/B |
| 3 | Features never decided (nose, ears) | rig made them optional; defaults shipped | part sheet with options, owner picks; log "never picked" defaults in the BRIEF | part sheet review |
| 4 | Hands look different from shot to shot | separate drawings per hand pose | one parametric hand; hands-in-poses sheet | hands-in-poses |
| 5 | Shading flips on mirrored parts | shade plane mirrored with the part | shade side from the film light constant | hands-in-poses, turnaround |
| 6 | Arms look like tubes | constant-width capsules | one tapered silhouette (deltoid > bicep > elbow > forearm > wrist) | pose sheet |
| 7 | Joints show gaps / notches when bent | pivots not hidden under overlaps | collar, sleeve, cuff, hem cover every pivot; overlap shape at elbows / knees | pose extremes sheet |
| 8 | Neck floats above the collar | neck drawn over the costume | neck drawn under the collar edge | head part sheet (head with neck) |
| 9 | Part looks right alone, wrong attached | part sheet showed the part floating | always draw the part with its neighbour | per-part sheet rule |
| 10 | Creature too big / small in some shots | size judged per shot | ratio rule to a lead's part; lineup + room sheet | size lineup |
| 11 | Threat looks cute | round shapes, big eyes, warm values | triangles, small high-set slit eyes, coldest or lightest value, unblinking | brief adjective test |
| 12 | Leads indistinct in action | equal axes in the contrast table | push shape / value / rhythm of the weaker one | two-leads table, greyscale |
| 13 | Blob from above | head, hair, shoulders same value | distinct values for top-view masses | top turnaround |
| 14 | Face unreadable in wide shots | details designed for close-ups only | check at the smallest on-screen size; simplify for wides | readability check |
| 15 | Body of B passes through A | no depth plan for contact | interaction sheet + layer hooks + crossing rule | interaction sheet |
| 16 | Pattern slides on bends | pattern by point index | pattern and width by arc length | creature turn test |
| 17 | Owner rejects proportions late | poses animated before proportion sign-off | proportion constants + pose sheet signed before animation | gate in workflow |
| 18 | Hair too big / too small debated over rounds | changed by eye per round | hair mass as named constants (e.g. HAIR_A, curl amplitude); A/B 3 values | A/B sheet |
| 19 | Prop reads as the wrong object (guitar as violin) | defining proportions missed | list 3 defining traits, exaggerate (guitar: neck longer than the body, soundhole, 3+3 headstock) | prop sheet |
| 20 | Extra features creep back (lashes, rims, brows) after the owner removed them | no "not this" list | write removals in the bible / BRIEF as standing rules | bible check |

## Case notes (ek-pinjare-mai)

- r2: "hair a bit too large" -> HAIR_A 0.285 -> 0.255, curl amplitude 0.045 -> 0.035 (constants, not redraw).
- r2: "snake sheet: where is the body?" -> every snake head view shows the body attached.
- r4: snake too big vs the man -> scale constant, QC sheet against the owner's room sheet.
- r9: characters generic -> 2D-first remake (design-for-rig.md).
- r10b-f: owner removed eyebrows, lashes, double eyes; changed eyeshadow colour twice - each logged as a
  standing preference so later sheets did not reintroduce them.
- r11b/c: "hands look different" -> one parametric hand for all 9 kinds, fingers ~22 px wide (old open
  hand had 9 px spikes); both hands shade screen-left.

## Triage order when "the character feels off"

| Step | Question | Tool |
|---|---|---|
| 1 | Does the silhouette read at 32 px, and are key poses distinct? | silhouette sheet |
| 2 | Do the shapes match the brief adjectives (danger = triangles, safe = circles)? | brief table |
| 3 | Are proportions named constants, and are they the signed-off ones? | proportion constants vs sheet |
| 4 | Is each part one construction (hands, eyes, head)? | per-part sheet + hands-in-poses |
| 5 | Is shading on the film's shadow side everywhere? | turnaround, hands-in-poses |
| 6 | Are pivots hidden under overlaps? | pose extremes sheet |
| 7 | Is the size ratio to the other lead / props right? | size lineup, room sheet |
| 8 | Does it read at the smallest on-screen size? | smallest-shot still |
| 9 | Does the medium hold the design (hull rig flattening concave shapes)? | design-for-rig table |

## Review questions to ask the owner (one per sheet)

| Sheet | Ask |
|---|---|
| Silhouettes | "Which 2 of these 8?" |
| Hero A/B | "A, B or C?" (mark NOW) |
| Per-part | "Pick per row (nose 1-4, ears on/off)" - list defaults that will ship if unpicked |
| Expressions | "Any face that does not match its beat?" |
| Poses | "Any pose that is not him?" |
| Lineup | "Sizes right?" with the written ratios |
| Interaction | "Anything passing through, or wrong in front?" |

Never ask "is this ok?" on a sheet with no options; it produces "ok" and late changes.
