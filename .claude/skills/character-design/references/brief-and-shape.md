# Brief, shape language, silhouette, proportions

(Expanded from the old `character-animation/references/design.md`.)

## 1. Character brief (fill as a table before drawing)

| Field | Question | Example A (antagonist creature) | Example B (product mascot) |
|---|---|---|---|
| Role | what does it do in the story / ad? | antagonist; the camera follows it | guide who shows the feature |
| Want | what does it want in this film? | to keep the victim | to get the user to try X |
| Fear / flaw | what stops it? | nothing; it is patient | over-eager |
| 3 adjectives | the test words for every choice | patient, elegant, inevitable | quick, friendly, precise |
| Shape language | dominant + secondary + accent | S-curve + triangle head + red arrow accent | circle + rounded square + one sharp antenna |
| Value / colour role | where in the value range | lightest thing in a dark frame | brand primary, mid value |
| Motion rhythm | how it moves | smooth, continuous; only the strike is fast | bouncy, quick settles |
| Screen size range | smallest and largest on screen | 4% to 80% of frame height | 15% to 60% |
| Must read from | camera views in the plan | front, top-down, side | front, 3/4 |
| Not this | rejected reads | not cute, not cartoon-friendly | not childish, not a clip-art robot |

Every design decision cites a row. If a choice serves no row, cut it.

## 2. Shape language

| Shape | Reads as | Use for |
|---|---|---|
| Circle / round | soft, safe, young, friendly, victim | the innocent, mascots, approachable products |
| Square / box | stable, stuck, strong, stubborn, institution | protectors, the defeated posture, cages, buildings |
| Triangle / point | danger, speed, cunning, ambition | villains, heads, fangs, claws, speed lines |
| S-curve / spiral | grace, rhythm, seduction, hypnosis | snakes, dancers, smoke, hair |
| Inverted triangle (wide top) | power, heroic | hero torsos |
| Triangle base-down | grounded, heavy | old, wise, immovable |

Rules
- Ratio: dominant shape ~60% of silhouette area, secondary ~30%, accent ~10%.
- Shapes contradict for interest: a round body with a pointed face reads "sweet but dangerous".
- Repeat the dominant shape inside: eyes, buttons, pattern (a triangle character with triangle pupils).
- Push the defining trait 20-40% past life (length of the snake, hollow eyes, long neck of the guitar).

## 3. Silhouette

Test: fill the character solid black on white, scale to **32 px tall** (24 px for phone-only).

| Test | Pass |
|---|---|
| Identity | someone who saw the colour design names the character from the silhouette |
| Pose | each key pose distinct from the others (no two silhouettes the same) |
| Negative space | arms off the torso, head off the shoulders in every key pose |
| Action | the action reads (reach, recoil, strike) without interior lines |
| Pair | two leads side by side distinct in silhouette alone |

Fix order when it fails: pose (move limbs out of the body) > shape (exaggerate) > never interior detail.

## 4. Proportions (named constants in code)

| Type | Heads tall | Notes |
|---|---|---|
| Realistic adult | 7.5-8 | hands = face length; elbow at waist; wrist at crotch |
| Heroic | 8.5-9 | broad shoulders 2.5-3 heads |
| Stylised adult (indie comics) | 4-6 | head large so emotion reads at phone size |
| Teen / slim stylised | 5-6.5 | long neck, small hands read as young |
| Cartoon / chibi | 2-3 | eyes at or below head centre |
| Mascot (product) | 1.5-3 | face takes 40-60% of the front view |

Face
| Constant | Default | Effect |
|---|---|---|
| Eye spacing | 1 eye width | wider = innocent; closer = menacing |
| Eye line | middle of the head (realistic), lower (younger) | |
| Eye height in head | 10-15% (stylised), 20%+ (cute) | |
| Mouth width | 0.8-1.2 eye spacing | |
| Ears | top at brow line, bottom at nose base | omit only on purpose (write it) |

Name every constant (`HEAD_H`, `EYE_GAP`, `HAND_W`, `LEAN`) and derive others from them. A pose or a shot never
contains its own numbers for anatomy.

## 5. Readability at final size

1. Find the smallest on-screen size in the shot list (wide establishing shot, phone 9:16).
2. Render the character at that size; check:

| Feature | Minimum at smallest size |
|---|---|
| Eyes | 4 px tall (or one high-contrast dot) |
| Mouth | 6 px wide |
| Hands | read as a shape, fingers optional |
| Accent colour | >= 3 x 3 px |
| Value contrast vs background | >= 30% luminance difference on the silhouette edge |

3. If it fails: simplify for that size (lose interior details, thicken the silhouette within the line rules),
   or change the shot. Do not design detail that is never seen; spend it on the close-up parts.

## 6. Detail budget

| Area | Detail | Why |
|---|---|---|
| Face (eyes, mouth) | highest | where the audience looks |
| Hands | high | second acting surface |
| Costume signature (one graphic, e.g. a chest triangle) | medium, bold | identification at small size |
| Torso, legs | low | large areas: flat planes |
| Feet | low-medium | contact with the floor; keep a clear sole line |
