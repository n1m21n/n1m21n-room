# Body parts: pose and expression vocabulary

Per-part values to build any face or pose from parameters. Units: lid % = how much of the eye is open
(100 = neutral open), H = head height, angles in degrees. A part sheet per part (character-design) shows every
value listed here before it is used in a shot.

## Contents

- 1. Eyes
- 2. Brows
- 3. Mouth
- 4. Head and neck
- 5. Shoulders and spine
- 6. Hands
- 7. Hips, legs and feet
- 8. Emotion combo table
- 9. Lead order (frames before the body key, 24 fps)

## 1. Eyes

| Parameter | Range | Reads as |
|---|---|---|
| Upper lid (open %) | 0 closed / 40-60 sleepy, bored, sly / 75-90 relaxed / 100 neutral / 110-120 (white above iris) alarm, fear | |
| Lower lid raise | 0 neutral / 10-25% squint (smile, suspicion, pain) | real smiles raise the lower lid |
| Lid tilt | inner end down = anger / inner end up = sad, worried | |
| Pupil size | 0.8x focused, angry / 1.0 neutral / 1.2-1.4x love, awe, dark / pinpoint 0.5x shock, drugged | |
| Gaze | direction + convergence; both eyes converge on the target; unfocused = pupils drift apart 3-6% | |
| Gaze holds | 6-24 f between darts; darts 2-3 f | |

Blink types (24 fps):

| Blink | Frames | Use |
|---|---|---|
| Normal | 4 (half, closed, closed, half) | every 2-6 s |
| Quick | 2-3 | alert, nervous |
| Slow | 8-12 (closing 4, closed 2-4, opening 4) | tired, content, "I see" |
| Double | 10-12 | thinking, disbelief |
| Blink on a head turn | close at the turn's start, open at its end | hides the eye jump, very natural |
| Half blink | lid to 50% and back, 4 f | stylised emphasis |

Creatures without lids (snakes, fish) never blink; use pupil size and a slow lid-like brow shift instead.

## 2. Brows

| Shape | Inner end | Outer end | Reads as |
|---|---|---|---|
| Neutral | 0 | 0 | |
| Inner raise | +8-15% H | 0 | sad, worried, pleading |
| Outer raise | 0 | +8-12% H | sceptical (one side), surprised (both + inner) |
| Full raise | +10-15% H | +10-15% H | surprise, alarm |
| Knit (pull together and down) | -5-10% H, in 3-6% H | 0 | anger, concentration |
| Asymmetric | one raised 8-12% H | | doubt, sarcasm |

Brows move 1-2 f after the eyes and settle 4-6 f after the head. No-brow designs move the lid tilt instead.

## 3. Mouth

| Emotion | Shape |
|---|---|
| Neutral | closed, corners level |
| Happy | corners up 4-8% H, lower lid raises with it |
| Joy / laugh | open 15-25% H, corners up, upper teeth |
| Sad | corners down 3-6% H, lower lip pushed up |
| Fear | stretched wide, corners pulled back and down, open 5-15% H |
| Anger | lips pressed or square open showing teeth, corners down |
| Surprise | O open 15-30% H, jaw drops |
| Disgust | upper lip raised one side, nose wrinkled |
| Contempt | one corner up, closed |
| Pain / choke | open, stretched, corners down, jaw tense |

Stylised mouths (spiral, beak, slit) express by speed and size instead: faster spin / wider = stress.

### Phoneme set (only when lip-sync is used)

| Shape | Sounds | Key |
|---|---|---|
| Rest | silence | closed |
| MBP | m, b, p | lips together, hold 2 f |
| AI | a, i (as in "bat", "eye") | open wide |
| E | e, ee | wide, teeth close |
| O | o | round, medium open |
| U / W | oo, w | small round, forward |
| FV | f, v | lower lip under the top teeth |
| L / th | l, th, d, t, n | tongue tip visible, open small |
| CDG etc. | k, g, s, z, ch | teeth nearly closed |
Key shapes 1-2 f before the sound; hold each >= 2 f; drop unstressed syllables; vowels carry the read.

## 4. Head and neck

| Parameter | Range | Reads as |
|---|---|---|
| Tilt (pitch) | chin up -5..-20 confident / defiant / choked; chin down +5..+25 shy, sad, threatening (eyes up) |
| Roll | 5-15 toward a shoulder | curious, cute, listening |
| Turn (yaw) | +-80 max; 3/4 = 30-45 | |
| Forward / back | chin forward 3-8% H = curious, aggressive; back = recoil | |
| Neck | lengthens 3-5% when alert; shortens (shoulders up) when afraid | |

Turns on an arc: dip 3-6% H in the middle (neutral) or lift (proud). Eyes lead the turn 2-6 f.

## 5. Shoulders and spine

| Action | Value |
|---|---|
| Shrug | up 10-15% H in 3-4 f, hold 4-8, down 6-8 f |
| Fear shrug (hold) | up 8-15% H, forward 3-5% |
| Slump | down 5-10% H, rolled forward 10-15 |
| Square / proud | back and down 3-5% H |
| Breath | 1% rise per cycle |
| Spine curve | C forward 15-40 (tired, defeated); arch back 5-15 (joy, pride); S (contrapposto) |
| Twist | shoulders vs hips 10-30 for any reach or look past 45 |

## 6. Hands

Build every hand from ONE parametric construction (spread, per-finger curl, thumb, view, palm angle) so all
hand poses match. Never draw a one-off hand for one shot.

| Hand | Parameters | Reads as |
|---|---|---|
| Relaxed | fingers curl 15-30, graded (index least, little most), thumb in | calm |
| Open | curl 0-10, spread 10-20 | honest, giving, alarm (spread 25+) |
| Fist | curl 90+, thumb over the fingers | anger, resolve |
| Point | index 0, others curl 90, thumb on middle finger | direct, accuse |
| Grip | curl round the object's radius; knuckles show; thumb opposite | holding, struggle |
| Tense / claw | curl 30-50 at the middle joints, spread 15-25 | fear, strain |
| Hang | curl 20-40, wrist bent 10-20, palm back | tired, limp |
| On knee / surface | fingers follow the surface curve, thumb side | seated rest |
| Self-touch | to neck = anxiety; to chin = thinking; over mouth = shock; to chest = sincerity | |

Gesture library (with timing): wave (3 cycles x 6-8 f), beckon (curl 2 x 8 f), stop (palm out, snap 3 f, hold),
shrug palms (up 4 f, hold 8), count (fingers extend one per beat), grab (open 4 f, close 2-4 f after contact).
Hands lead with the wrist; fingers follow 1-2 f; the hand settles 2-4 f after the arm.

## 7. Hips, legs and feet

| Parameter | Value | Reads as |
|---|---|---|
| Stance width | 0.6-0.8 shoulder widths narrow (shy, afraid) / 1.0 neutral / 1.3-1.6 wide (confident, angry, ready) | |
| Toe direction | out 15-25 confident; parallel neutral; in 10-20 shy, childish, afraid | |
| Knees | locked = stiff, defiant; bent 10-20 = ready, afraid; together = protective | |
| Hip tilt | 5-10 over the weight leg (contrapposto) | |
| Seated knees | apart = open, relaxed (or room for something between them); together = closed, nervous | |
| Feet off the floor (seated) | anxious, childish; heels lift = ready to bolt | |

## 8. Emotion combo table

| Emotion | Eyes (lid %, pupil) | Brows | Mouth | Head | Shoulders | Hands | Stance |
|---|---|---|---|---|---|---|---|
| Calm | 85-95, 1.0 | neutral | closed, level | level, slight roll 3 | relaxed | relaxed | neutral |
| Happy | 80 + lower lid 15, 1.1 | slight outer raise | corners up 6% | up 5 | relaxed up | open | open |
| Curious | 100-105, 1.1 | one raised 8% | small open | roll 10, forward 5% | slightly up | to chin / reaching | weight forward |
| Surprised | 115, 0.9 | full raise 12% | O 20% | back 5-10 | up 8% | open, spread | weight back |
| Afraid | 115-120, 0.7 | inner raise 12% + knit | stretched | down 5, turned away | up 12%, forward | tense, near chest | narrow, toes in |
| Angry | 80 + inner lid down, 0.8 | knit, inner down 8% | pressed / teeth | down 8, eyes up | up, forward | fists | wide, planted |
| Sad | 70, 1.0 | inner raise 10% | corners down 4% | down 15 | dropped 6% | hang | narrow |
| Tired | 50-60, 1.0 | neutral, low | slack | down 20 | slumped 8% | hang | heavy |
| Sly | 55-65, 0.8 | one lowered | one corner up | down 5, eyes up | low, still | close | coiled |
| Choked / pain | 110 then 60 (squeeze), 0.6 | inner raise + knit | stretched open | chin up 15-30 | up 12% | grip at the neck | knees in |
| Defeated | 50, 1.0 | inner raise 6% | slack open | down 25-40 | dropped 10% | palms up / hang | collapsed |
| Dazed | 60-70, pupils drift apart 4% | neutral | slack | roll 8, drift | loose | loose | loose |

## 9. Lead order (frames before the body key, 24 fps)

```
eyes      -6 f     (alarmed -2, predator -16)
brows     -5 f     (1-2 f after the eyes)
mouth     -5 f     (with the brows: the face changes as one)
head      -3 f
shoulders  0 f     (body key)
hips      +1 f
hands     +2 f
fingers   +3 f
hair / cloth / tail  +2..+6 f (overlap)
```
In code: eyes and face use clock te, head th, body tb (acting.md §1); hands switch shape at tb 0.5.
