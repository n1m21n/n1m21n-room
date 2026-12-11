# Designing non-humans

Animals, creatures, mascots. The audience reads a creature through its **head** (where it looks, what it
wants) and its **mass** (how heavy, how fast). Design those two first; pattern and detail last.

## 1. General rules

| # | Rule |
|---|---|
| 1 | The head reads first: a distinct head shape, clearly separated from the body by a neck narrowing or a value change |
| 2 | Eyes set where the head shape says: predators forward-facing or high + side with slit pupils; prey on the sides with round pupils; cute = big, low, round |
| 3 | Give it a "face" the camera can find at 32 px: eye + one accent (arrow, beak colour, crest) |
| 4 | Pattern points the way it moves (chevrons toward the head), spacing about 1 head length |
| 5 | Scale to the human lead is a ratio rule (head width, body width vs a human part), on the lineup |
| 6 | Real anatomy first, then simplify: keep the 3 defining traits, exaggerate them 20-40%, drop the rest |
| 7 | Design the top view if it moves on the floor and the camera goes high |

## 2. Snakes

| Part | Rule |
|---|---|
| Head | spade/triangle from above for menace (viper), rounded for harmless; brow ridge over the eyes; head wider than the neck |
| Eyes | vertical slit = predator; no eyelids (no blinks) - menace is the unblinking stare; slit -> round when excited |
| Neck | 1-1.5 head lengths behind the head, narrower than the head |
| Body | thickest at about 1/3 of the length from the head; cross-section a rounded triangle / oval, belly flat |
| Tail | tapers over the last 20-25%; tip curls with lag |
| Length | 25-35 head lengths (stylised: length can be anything the shots need, but keep width constant) |
| Pattern | bands / chevrons toward the head read "forward"; plain body + belly colour reads cleaner and wraps easier |
| Belly | a second colour along one side of the tube gives the twist / roll for free |
| Width profile | function of arc length (never of point index), so the body looks the same however it is sampled |

Designs to show on the sheet: side head calm / sly / tasting (tongue) / hiss / strike (fangs), top head,
front head; body poses: resting coil, alert S, slither from above, strike coil-back, ring (biting its tail).

## 3. Quadrupeds

| Part | Rule |
|---|---|
| Mass | ribcage and pelvis are the two big masses; the spine between them decides the type (long = cat/weasel, short = horse/dog) |
| Legs | front legs under the shoulder blade, back legs under the pelvis; digitigrade (dog, cat) vs plantigrade (bear) vs unguligrade (horse) - pick and keep |
| Head | heavy head low on the neck = brute; small head high = elegant |
| Tail | an extension of the spine; it shows mood (up, low, tucked, lashing) |
| Silhouette | legs separate from the body in key poses (negative space under the belly) |
| Top view | spine line + shoulder and hip widths; distinct head colour |

## 4. Birds

| Part | Rule |
|---|---|
| Body | an egg; the head a smaller sphere; neck mostly hidden by feathers (length changes the read: heron vs sparrow) |
| Wing | design folded AND open; the open wing is 2-3x the body length; primary feathers as one shape with notches, not single feathers |
| Beak | the "face": shape tells diet and mood (hook = predator, cone = seed eater, spoon = water) |
| Eyes | owls forward (predator), most birds side; eye ring colour = cheap accent |
| Feet | small; perched birds grip with 3 forward + 1 back |
| Head stabilisation | birds and snakes hold the head still while the body moves (an animation trait the design must allow: a clear neck joint) |

## 5. Insects, fish, others (short)

| Creature | Defining traits to keep |
|---|---|
| Insects | 3 body segments, 6 legs from the middle segment, antennae angle = mood |
| Fish | body shape = speed (torpedo fast, disc slow), tail fin = motor, eye large |
| Octopus / tentacles | head mantle + 8 arms sampled by arc length like snakes; suckers only on the underside |
| Dragon / hybrid | pick one base animal for mass and gait; borrow features from others, not anatomy |

## 6. Product mascots and objects with faces

| Rule | Value |
|---|---|
| Keep the product silhouette | the face sits on the product; do not reshape the product to fit the face |
| Face size | 40-60% of the front view for mascots; eyes only (no mouth) for premium products |
| Limbs | optional; if added, thin and from brand shapes; the body barely deforms (squash <= 5% if the product is rigid) |
| Brand | colours from brand tokens; accent from the brand accent only |
| Turnaround | front + 3/4 at minimum; logo stays readable in both |

## 7. Checks

| Check | Pass |
|---|---|
| 32 px silhouette | species / character identifiable |
| Head find | the head is located in < 0.5 s in a wide shot (squint test) |
| Size ratio | matches the written rule vs the human lead |
| Top view | head, body and tail distinct when seen from above |
| Pattern on a turn | pattern follows the body arc length (no sliding, no stretching on bends) |

## Case: ek-pinjare-mai snake

Owner sheet: cream body, lavender belly with thin violet scale lines, no bands, red arrow on the head, red
slit eyes, brow wedges, head wider than the neck. 2D build `lib/snake2d.py`: `SIZE = dict(W=58, HL=118,
LENGTH=2400)` on the man's 1200 x 1600 canvas (body width ~ his forearm, head ~ half his head width);
ink 5.5 px vs the man's 6; head views side / top / front only. r6 lesson: the snake head "popped flat"
and the body "looked cut" in the choke when the rig depth sorting chunked the tube - in 2D the fix was
depth by arc length and drawing the tube as one continuous outline per layer.
