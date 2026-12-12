# Third-party notices

What in this repository and on the site comes from other people, and on what terms. Add a line here **before** anything new
goes in. GPL, EPL, non-commercial and unlicensed code or data is read for ideas only and never copied in (that includes
LaFAN1, the Bandai Namco motion data and Mixamo files). This file grants no licence for the project's own work.

## Code

| What | Version | Licence | Where |
|---|---|---|---|
| three.js (with its examples/jsm loaders and helpers) | 0.170.0 | MIT, text below | bundled into the site |
| Vite | 6.0.7 | MIT | build tool, not shipped |
| puppeteer-core | 24.x | Apache-2.0 | tests only, not shipped |
| Infinite (Naman Soni, n1m21n) | | MIT, own work | `site/src/sound/infinite/`, `site/tools/infinite/wasm/` |

## Motion

350 clips in `site/src/clips/` from the CMU Graphics Lab Motion Capture Database (http://mocap.cs.cmu.edu/), BVH conversion
by B. Hahne, retargeted to this rig. Each clip file names its own source; `site/src/anim/clips.js` rejects a clip whose
licence is not on its list.

## Sound and music

| What | Terms | Listed in |
|---|---|---|
| Open-world ambience (freesound.org) | CC0 1.0 | `site/public/media/amb/CREDITS.txt` |
| Resampled slice banks | CC0 1.0 and own work | `site/public/media/slices/CREDITS.txt` |
| Kenney, Impact Sounds | CC0 1.0 | `site/public/media/sfx/LICENSE-kenney-cc0.txt` |
| MIDI: Mutopia editions, EMOPIA clips, BitMidi arrangements, own pieces | differs per piece; some compositions belong to their writers and rights holders | `site/public/media/midi/CREDITS.txt` |
| Songs that play in the open world | all rights belong to the artists and labels | the site's `/playlist` credits page |

## Model and texture packs

Kenney and Quaternius packs (CC0 1.0), kept as references and part sources and not committed: `assets/third_party/README.md`.

## three.js licence

```
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
