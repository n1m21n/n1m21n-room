> **SUPERSEDED by [33-the-whole-plan](33-the-whole-plan.md) (2026-12-09). Start from [START_HERE](START_HERE.md).** Kept as history.

# Plan 27 (draft): the fast loop for every lane

Owner ask 2026-12-08: a test environment that speeds up quality work in every area of the game through iterate → match
a quality reference → test → repeat. Today one loop takes minutes (every gate boots the whole town, ~1 min, one at a
time) and the work goes into running tests instead of building and thinking.

## The idea

Every tracker row gets a **case**: a small stage, its reference, its checks. The case is the row's "test". A row is done
when its case passes and the owner scores it against the reference.

    case = { lane, row, stage, ref, checks, score }
      stage   the smallest slice of the game that shows the thing (one wall, one junction, one shop), built from the
              same game modules, never a copy
      ref     what good looks like: a real photo / clip / recording / number, viewed only, never shipped
      checks  numbers that run in seconds
      score   the owner's 0-3 against the ref, kept with the case

## Three speeds

| Speed | What runs | Time | When |
|---|---|---|---|
| Instant | logic with no browser: traffic, collision maths, routines, economy, pose maths, in node at 10-100x | under 1 s | on every save |
| Quick | one warm headless browser kept open; the case's stage hot-reloads (vite), checks plus one still beside the ref | under 10 s | on every save of a visual case |
| Full | today's town gates, map sweep, frame budget | minutes | at commit and nightly, in the background while work goes on |

A watcher maps changed files to the cases that use them and reruns only those.

## Per lane

| Lane | Stage | Ref | Checks |
|---|---|---|---|
| World and buildings | one building / one street block | photos of the same kind of place | storey 3 m, door 2.1 m, no z-fight, texel density, variety in a row of 10 |
| Characters and animation | one move on a turntable, the ref clip ghosted over it | motion-capture clip or video | foot slide, ground contact, joint limits, timing against the ref |
| Vehicles and traffic | micro-scenes: junction, overtake, merge, roundabout, run headless at 10x | dashcam clips, road data | overlaps, stops, gaps, speeds, give-way |
| Physics and collision | the interaction grid: every mover × thing spawned in a 10 m box, made from the grid table | — | penetration depth, push-out, nothing stuck |
| People and life | one street at 10x through a day | street photos by hour | density, routines kept, walkers colliding |
| Gameplay and errands | a scripted run of each errand | — | completes, time taken, dead ends |
| Look and light | fixed camera spots × morning / noon / dusk / night | photo matched per spot | luminance and colour distance to the ref, plus the owner's score |
| Audio | an offline mix of the scene | field recording | loudness, spectrum distance, nothing clipped |
| Screen and controls | the HUD at phone, iPad, laptop sizes | — | overlaps, tap target ≥ 44 px, text size |
| Speed and tech | each stage on a laptop and a phone profile | — | frame time p95, memory, load time |
| Testing and bugs | the runner itself, the nightly ward sweep | — | every row has a case; every case ran this week |

## The working rule

One tracker row at a time: find the reference → build → run its case → compare → repeat, then the owner scores it.
Instant and quick checks only while building; the full gates run once at commit, in the background.

## First steps

1. The runner: one warm browser, a case file format, file → case watching, results written to the tracker rows.
2. Instant cases first (traffic, collision grid, routines): node-only, biggest speed gain.
3. A case per lane, one each, to prove the format; then every new row is born with its case.
