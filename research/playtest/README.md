# Playtest bot

A bot that plays the real game in headless Chrome (software GPU, colour pictures) and files what breaks.
PLAYTEST_REPORT.md is the latest run across the whole spiral town: every problem with its severity, a still,
the steps and a one-line command that repeats it; then the picture review against tier A+ open worlds; then coverage.

## Run it

```
cd site
CHROME=$(bash tools/playtest-chrome.sh)              # once: a headless Chromium with SwiftShader
npm run dev &                                        # the game on 127.0.0.1:5190
node tests/playtest/bot.mjs --journeys=buildings --shard=0/3 --run=town   # and 1/3, 2/3 side by side
node tests/playtest/bot.mjs --journeys=walls,rides,edges --run=town
node tests/playtest/bot.mjs --journeys=spam --run=town
node tests/playtest/bot.mjs --journeys=show,hours --run=town          # add --rain=1 for the rain sound
node tests/playtest/report.mjs --run=town            # -> build-cache/review/playtest/town/PLAYTEST_REPORT.md
```

One building: `--journeys=buildings --only="town hall"` (a comma list works). A box that restarts mid-run: add `--resume=1`.
`PT_TRACE=1` profiles each key-mash step and prints the game functions behind a slow one.

## What it does

- **buildings**: every open building: walk to the door, in (or E), through the rooms, out again; sprint, sprint-jump,
  crawl and drive into each outer wall; a still of each room.
- **walls**: 24 street walls in each of four parts of town, hit on foot and on every vehicle at full speed, then reverse.
- **rides**: every vehicle, ten legs each, get on and off.
- **edges**: the town's corners, 2-3 km out, the shore, the sea, 20 km out.
- **spam**: 60 random keys held and tapped, on foot, on a motorbike, in a car; then Escape, pause and resume.
- **hours / show**: fixed spots at 6, 9, 13, 17:30, 20, 23 and 2 o'clock; a show night at the town hall.

Each step runs the probe (tests/playtest/probe.js): him, his ride or the camera inside a solid or under a floor,
floating, stuck, people buried, floating or inside furniture, riders off their bikes, NaN, console errors,
rain heard indoors, empty streets, doors that will not let him in or out.
