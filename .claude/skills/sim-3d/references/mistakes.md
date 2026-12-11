# sim-3d mistakes

Run before every bake and before rendering any sim shot.

## Setup and scale
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| everything falls in slow motion | object / scene scale wrong (cm modelled as m) | real size, apply scale, unit scale 1 | 1 m drop test ~11 frames at 24 fps |
| sim ignores an object | not in the rigid body world collection / effector collection | add to collection; check `effector_weights` | scene info print |
| `AttributeError` on sim settings | property renamed between versions | `dir()` / `bl_rna` / API docs; check your Blender version | first script run |
| bake operator "context incorrect" | point_cache / domain not in context | `temp_override(point_cache=pc)`; domain active + selected | script log |
| cloth / fluid on hero mesh crawls | dense collider | low-poly proxy collider, hidden at render | bake time print |

## Rigid body
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| jitter at rest | Mesh shape on active, low substeps | Convex Hull / Box, substeps 20, damping 0.2 | 100-frame rest test |
| visible gap between objects | collision margin 0.04 on small objects | margin 0.001-0.005 | contact still |
| tunnelling through floor | thin plane floor, fast object | thick box floor, substeps up | contact still |
| tall stack collapses on its own | low solver iterations, mass ratios > 10:1 | iterations 20-50, closer masses, start deactivated | rest test |
| breaks too early / never | threshold not tuned | start mass x 10, halve until breaks on the hit only | impact strip |
| spins oddly | origin far from centre of mass | origin to centre of mass | still sheet |
| impact off the beat | physics timing | animated pusher / enabled keys / time scale; bake to keys and nudge | beat check frame |

## Cloth and soft body
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| explodes at frame 1 | starts intersecting | move out, pre-roll from rest pose | first 10 frames strip |
| explodes on fast moves | quality too low | quality x2, collision quality up, thickness_inner up | strip at fastest move |
| jitters / crawls at rest | distance too small, low friction | distance 0.015-0.02, friction 5-10 | hold still |
| stretches like gum | tension low for density | tension up, quality up | strip |
| stiff like card | bending too high / unapplied scale | bending down, apply scale | strip |
| hard crease along pins | binary pin weights | gradient pin group | close-up still |
| cloth inside body | proxy too thin / no inflation | inflate proxy 3-5 mm, thickness_outer 0.02 | turnaround still |
| subdivided cloth slow to bake | Subdivision above Cloth in the stack | Cloth first, Subdivision after | modifier stack print |

## Fluids, smoke, fire
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| blocky smoke | res too low / domain too big | smaller domain, res up, noise upres | 100% still |
| smoke cut off at box wall | domain too small | enlarge 10-20% or adaptive domain | side still at peak |
| liquid leaks | effector too thin, non-manifold | >= 2 voxels thick, closed | side still |
| sim result changed but render old | stale cache | free bake, versioned cache dir | cache timestamp |
| out of memory / disk mid-bake | res^3 growth, VDB size | res budget, check `df -h` first, one bake at a time | Activity Monitor, `du` |
| fire looks grey | no emission from flame attribute | Principled Volume emission / blackbody from `flame` / `temperature` | render still |
| volume missing in Eevee | volumetrics settings / Eevee version | check volume settings; Cycles fallback | render still |

## Particles, hair, GN
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| different particles each render | unbaked / seed changed | fixed seed, bake to disk | diff of two renders |
| source object visible at origin | instance source not hidden | hidden collection, render off | wide still |
| particles pass through collider | thin collider, no subframes | thicker, subframes 2-5 | contact still |
| field moves everything | no max distance / effector collection | falloff max, per-system effector collection | scene playback |
| scene 10x slower after GN | Realize Instances too early | keep instances; realize at the end | timing print |
| GN input change ignored | set by display name / wrong identifier | `interface` item identifier `Socket_N` | printed value |
| GN sim resets when scrubbing | unbaked simulation zone | bake before review | review still |
| hair crashes 8 GB | millions of rendered strands | <= 500k, children fewer, or mesh hair | Activity Monitor |

## Caching and render
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| jump / pop at chunk boundary | chunk re-simulated | bake once, chunks read cache | boundary diff |
| cache not found in render | .blend renamed / saved as, path absolute to another machine | bake after final name, `//` relative paths, `use_external` | first chunk log |
| motion blur wrong on last frame | cache ends at frame_end | bake frame_end + 2 | last frame still |
| sim differs on another Blender version | solver changes | same version for bake and render; pin in BRIEF | version print |

## Style
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| FX looks photoreal in a toon film | default volume / smooth motion | toon mesh FX, 2-3 bands, on twos | style A/B still |
| FX noisy, too many small bits | sim detail, high res | fewer masses, smoothing, lower res | squint test |
| FX colour off-palette / glow | default emission, bloom | palette colours, no bloom unless the style allows | swatch still |
