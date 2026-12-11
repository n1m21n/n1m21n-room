# Rendering from Blender: engines, CLI, chunks, mux

Owner rules (film-studio): stills first; on an 8 GB Mac run ONE Blender render at a time; no master
without the owner's go.

## Engine choice
| | Eevee | Cycles |
|---|---|---|
| look | raster: toon, NPR, stylised, motion design | path traced: realism, GI, glass, caustics |
| Shader to RGB (cel bands) | yes | no |
| speed (1080p) | ~0.2-3 s/frame | ~10 s - minutes/frame |
| noise | none (sampling artefacts only) | needs samples + denoise |
| GPU on Mac | Metal (required) | Metal GPU or CPU |
| use | default for this library | only when the look needs it |
Engine id strings differ by version (`BLENDER_EEVEE`, `BLENDER_EEVEE_NEXT` in 4.2-4.x, `CYCLES`): read
`scene.render.engine`, assign in try/except TypeError *(check in your version)*.

## Settings worth setting in the build script
```python
r = sc.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.image_settings.file_format = "PNG"          # read enum_ids(r.image_settings, "file_format")
r.image_settings.color_mode = "RGB"; r.image_settings.color_depth = "8"   # "16" for grading headroom
r.use_overwrite = False; r.use_placeholder = True    # resumable + parallel-safe frame claiming
r.filepath = "//frames/####"                 # #### = zero-padded frame number
sc.eevee.taa_render_samples = 64             # property names moved in Eevee Next: check in your version
sc.cycles.samples = 128; sc.cycles.use_denoising = True
```
- `use_overwrite=False` + `use_placeholder=True`: a re-run skips finished frames, and two processes can
  share a range without duplicating (each claims a frame by writing a placeholder).
- Delete placeholder files (0 bytes) left by a killed run before resuming.

## CLI
```bash
BL=/Applications/Blender.app/Contents/MacOS/Blender
$BL -b scene.blend -o //frames/A1_#### -F PNG -x 1 -f 120                 # one still (frame 120)
$BL -b scene.blend -o //frames/A1_#### -F PNG -x 1 -s 1 -e 96 -a          # range
$BL -b scene.blend --python setup_shot.py -s 1 -e 96 -a -- --shot A-1      # script then render
$BL -b scene.blend -E CYCLES -a -- --cycles-device METAL                   # Cycles on GPU
```
| Flag | Meaning | Gotcha |
|---|---|---|
| `-b` | background (no UI) | must come before the file |
| `-o path` | output pattern, `#` = frame digits, `//` = blend-relative | must come BEFORE `-f` / `-a` |
| `-F PNG` | format | set before render flags |
| `-x 1` | add file extension | |
| `-s` / `-e` / `-j` | start / end / step | before `-a` |
| `-f N` | render frame N (still) | renders immediately where it appears |
| `-a` | render the animation range | renders immediately: everything after is ignored except `--` args |
| `-E id` | engine | id per version |
| `-t N` | threads (CPU) | Cycles CPU: leave cores for the OS on 8 GB |
| `--python file` / `--python-expr` | run Python | runs where it appears in the argument list |
| `--` | end of Blender args, script args follow | |
Arguments are processed in order: put `-o`, `-F`, `-E`, `--python` before `-f` / `-a`.

## Chunks
- Chunk = a frame range per shot (or 4-8 s). One process at a time on 8 GB; loop the chunks in a
  shell / Python driver that checks the exit code and the frame count.
- Shot-wise chunks let you re-render a shot after a change without touching others; keep frames in
  `frames/<shot>/` and a manifest of which code/.blend hash rendered them (stale-cache rule, anim-2d
  render.md).
- Time a 12-frame sample of the heaviest shot first; predict total = s/frame x frames.

## Stills first
- Key-frame stills at 50% (`resolution_percentage = 50`) for review; full size only for the look sign-off.
- Viewport render (fast, approximate): `bpy.ops.render.opengl(write_still=True)` or the MCP viewport
  screenshot; never judge final toon bands or lines on it.

## Image sequence -> video
```bash
ffmpeg -y -framerate 24 -start_number 1 -i frames/A1_%04d.png \
  -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p A1.mp4
# whole film: concat per-shot mp4s (-c copy), then mux the track once:
ffmpeg -y -f concat -safe 0 -i list.txt -i track.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -shortest film.mp4
```
- Never render to a movie container from Blender: a crash loses everything and encoding settings are
  limited.
- EXR / 16-bit PNG when compositing or grading after (compositing skill); 8-bit PNG otherwise.
- Check: frame count = shot length x 24, no 0-byte files, first / last frame match the edit.

## Passes for compositing
View layer passes (`vl.use_pass_z`, `use_pass_normal`, `use_pass_cryptomatte_object`, AOVs) written
to multilayer EXR (`file_format = "OPEN_EXR_MULTILAYER"`). The compositor node tree API changed in 5.0
(`scene.node_tree` vs a compositing node group) *(check in your version)*; compositing can also be done
outside Blender from the passes (compositing skill).

## Memory on 8 GB
- One Blender process; close the UI instance before a long headless run (or render from it, not both).
- Textures: 2K max for props, 4K only for hero close-ups; `Simplify` (max subdivision, texture limit)
  for previews.
- Cycles: tile size / persistent data off if memory grows; Eevee: shadow / volume resolution down.
- Watch swap in Activity Monitor; if it swaps, lower resolution or split the scene into view layers.
