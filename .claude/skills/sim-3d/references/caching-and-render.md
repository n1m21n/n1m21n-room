# Caching and rendering sims

A sim shot is only reproducible if it is baked once to disk and every render reads that cache. Render
CLI flags, frame chunks and ffmpeg mux live in `../../anim-3d/references/render.md`; this file is what sims
add on top. Items marked *(check your Blender version)*.

## Cache map
| Sim | Cache lives | Set path | Bake op |
|---|---|---|---|
| rigid body | in the .blend (point cache, memory) | - (save .blend after bake) | `ptcache.bake` / `bake_all` with point_cache override |
| cloth / soft body | point cache: memory or disk | `pc.use_disk_cache = True`; files in `//blendcache_<blendname>/` | `ptcache.bake` (override `point_cache`) |
| legacy particles / hair dynamics | point cache | `use_disk_cache`; `use_external` + `filepath` + `name` for a custom folder | `ptcache.bake_all` |
| Mantaflow fluid | disk, `dom.cache_directory` | `//cache/<shot>/<sim>` | `fluid.bake_all` / modular bakes |
| GN simulation zone / Bake node | disk per modifier / node | `mod.bake_directory`, per-bake overrides | modifier Bake / `object.simulation_nodes_cache_bake` *(check)* |
| Alembic / USD caches | file | `MeshSequenceCache` modifier path | export `wm.alembic_export` / `wm.usd_export` |
```python
def bake_point_cache(obj_or_scene, pc):
    with bpy.context.temp_override(point_cache=pc):
        bpy.ops.ptcache.free_bake(); bpy.ops.ptcache.bake(bake=True)
cl = obj.modifiers["Cloth"]; pc = cl.point_cache
pc.use_disk_cache = True
pc.frame_start, pc.frame_end = shot_start - 48, shot_end
bake_point_cache(obj, pc)
bpy.ops.wm.save_mainfile()              # disk caches are keyed by the .blend name and path
```
- Disk point caches are found by .blend name + object/modifier name: renaming or "save as" breaks the
  link. Bake after the final save-as name is set.
- `use_external` lets you point at a fixed folder (`//cache/sh03/cloth`) independent of the .blend name.

## Order of bakes (dependencies)
1. Animation finished (character, camera); rigid bodies that drive other sims.
2. Cloth / soft body on characters (they read the animated collider).
3. Particles that collide with cloth / rigid results.
4. Fluids / smoke (effectors = baked results above).
5. GN sims that sample any of the above.
Change upstream -> re-bake everything downstream. Write the chain in BRIEF §9 per shot.

## Determinism
| Rule | Why |
|---|---|
| fixed seeds (particles `ps.seed`, GN Random Value seed, fracture seed) | same result every bake |
| bake the full range once, single process | sims are stateful: frame N depends on N-1 |
| render chunks only read caches | a chunk that sims from its own start frame diverges |
| no `random()` in drivers / scripts without a seed | stays identical across reruns |
| same Blender version for bake and render | solvers change between versions |
| lock the cache (`pc.is_baked`, fluid baked flags) before render | prevents accidental re-sim in the render process |
Check: render frame N from chunk A and from chunk B (overlap one frame) and diff; must be identical
except for render noise (use a fixed Cycles seed / Eevee).

## Chunked render with sims
```bash
# one bake process first (headless), then render chunks reading the cache
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b shot12.blend --python bake_shot.py --python-exit-code 1      # bakes + saves
$B -b shot12.blend -s 1   -e 60  -a                                # chunk 1
$B -b shot12.blend -s 61  -e 120 -a                                # chunk 2 (sequential on 8 GB)
```
- 8 GB Mac: one Blender process at a time (anim-3d rule); the "max 3 workers" rule from film-studio is
  for the light 2D engine, not Blender with sims.
- Pre-roll frames are simulated but not rendered: render `-s shot_start`, cache starts earlier.
- Motion blur on sims needs the cache to cover frame_end + 1 (subframe data): bake 2 frames past the end.
- Output image sequences (PNG / EXR) so a crashed chunk restarts at the last frame (`use_overwrite = False`,
  `use_placeholder = True`).

## Memory and disk on an 8 GB Mac
| Item | Budget |
|---|---|
| fluid domain | res <= 128 gas / 96 liquid; one domain baking at a time |
| VDB cache per frame | 20-200 MB; a 10 s shot at res 128 can be 20-40 GB: check free disk first |
| cloth | <= 20k verts per object, self-collision only where needed |
| particles | <= 200k live; instances, not realized geometry |
| GN bake | realized geometry is big: bake points / instances, realize at render |
| textures alongside | 1-2K (model-3d texture-maps.md) |
| other apps | close browsers / editors during bakes |
- Watch Activity Monitor memory pressure; yellow = lower res now, red = stop.
- `du -sh cache/*` after each bake; delete superseded versions after the owner approves.
- Bake overnight long sims with the machine awake; log time per frame in BRIEF §9.

## Exchange caches
- Alembic (.abc): baked mesh / point animation for any DCC; Mesh Sequence Cache modifier to read back.
  Use to freeze a cloth / GN result so later edits cannot change it.
- USD: scenes and caches for pipelines *(check your Blender version for export options)*.
- OpenVDB: volumes from Mantaflow; any renderer reads it.

## Render checks for sim shots
- Render frame shot_start, the peak frame and shot_end as stills first; owner approves.
- First render chunk: confirm the log says it read the cache (no "baking" lines), time per frame stable.
- Boundary diff at each chunk join; flicker check on a 24-frame loop of the sequence.
