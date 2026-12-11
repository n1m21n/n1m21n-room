# Fluids, smoke and fire (Mantaflow)

Blender's fluid system (Mantaflow, 2.82+) uses one modifier type `FLUID` with three roles: Domain (the
box that holds the sim), Flow (emitter / remover), Effector (collider / guide). Gas (smoke, fire) and
liquid share the system. Items marked *(check your Blender version)*.

## Contents

- Roles
- Domain size and resolution
- Baking
- Liquid
- Smoke and fire
- Cheaper alternatives
- Checks

## Roles
| Role | `fluid_type` | Settings |
|---|---|---|
| Domain | `DOMAIN` | `domain_settings`: domain_type GAS / LIQUID, resolution_max, time scale, cache |
| Flow | `FLOW` | `flow_settings`: flow_type SMOKE / FIRE / BOTH / LIQUID, flow_behavior INFLOW / GEOMETRY / OUTFLOW, flow_source MESH / PARTICLES, surface emission, velocity |
| Effector | `EFFECTOR` | `effector_settings`: COLLISION or GUIDE, surface thickness |
```python
def fluid(o, role):
    m = next((x for x in o.modifiers if x.type == "FLUID"), None) or o.modifiers.new("Fluid", "FLUID")
    m.fluid_type = role                         # read enum_ids(m, "fluid_type")
    return m
dom = fluid(bpy.data.objects["SIM_domain"], "DOMAIN").domain_settings
dom.domain_type = "GAS"; dom.resolution_max = 64
dom.cache_directory = bpy.path.abspath("//cache/sh12/smoke")
dom.cache_type = "ALL"                      # MODULAR / REPLAY / ALL: read enum_ids(dom, "cache_type")
dom.cache_frame_start = shot_start - 24; dom.cache_frame_end = shot_end
flow = fluid(bpy.data.objects["SIM_emitter"], "FLOW").flow_settings
flow.flow_type = "SMOKE"; flow.flow_behavior = "INFLOW"
eff = fluid(bpy.data.objects["SIM_wall_proxy"], "EFFECTOR").effector_settings
eff.effector_type = "COLLISION"; eff.surface_distance = 0.0  # property names: check your Blender version
```

## Domain size and resolution
- Domain = smallest box the effect needs + 10-20% margin; voxel size = longest side / resolution_max.
  Halving the domain size at the same res = 2x detail for free.
- Cost scales ~res^3 (memory) and ~res^4 (time): 64 -> 128 = 8x memory, ~16x time.
| Use | resolution_max | Notes (8 GB Mac) |
|---|---|---|
| timing preview | 32 | seconds per frame |
| toon / stylised final | 64-96 | detail comes from shading, not voxels |
| realistic smoke medium shot | 128 + noise upres x2 | ~1-3 GB, minutes per frame |
| liquid splash | 64-96 + mesh upres | particles x res^3 memory |
| > 160 | not on 8 GB | split into smaller domains or fake |
- Noise (gas): adds high-frequency detail on top of a low-res base (upres factor 2); bake data first,
  then noise; changing noise doesn't need a re-bake of data (modular cache).
- Adaptive domain (gas): domain shrinks to the smoke bounds; saves time for rising plumes.

## Baking
- Cache types *(check your Blender version)*: REPLAY (bakes as you play, previews only), MODULAR (bake
  data, then noise / mesh / particles separately: use for finals), ALL (one button).
- From code (needs the domain active, often a 3D view context; headless works with the domain selected):
```python
activate(bpy.data.objects["SIM_domain"])
bpy.ops.fluid.bake_all()                    # modular: bake_data(), bake_noise(), bake_mesh() ...
```
- Cache format: OpenVDB for volumes (`dom.cache_data_format`, read enum), Uni Cache / BObj for meshes.
- Cache directory per shot and per version: `//cache/sh12/smoke_v02/`; free and re-bake after any
  domain / flow change. Sizes: res 128 gas ~50-200 MB per frame.

## Liquid
| Setting | Start |
|---|---|
| domain_type | LIQUID |
| resolution_max | 64 preview, 96 final |
| use_mesh (mesh the surface) | on for render; mesh upres 2, smoothing 1-2 |
| particle radius | 1.0-1.5 (thicker surface, fewer holes) |
| flip ratio | 0.97 (more splashy, FLIP), lower = smoother |
| viscosity | water default; honey / slime: use viscosity settings + higher res |
| spray / foam / bubbles | secondary particles; costly: only for close-ups |
| time scale | 1.0; small scale effects (cup) look too fast at real size: model the cup at real size and keep time 1.0; or slow 0.5 for "big" look |
- Scale matters most: a splash in a 10 cm cup and a 10 m pool behave differently. Real size + real
  gravity = correct speed.
- Effectors (cup, rocks) closed and >= 2 voxels thick or liquid leaks.
- Shade: Principled BSDF Transmission 1, IOR 1.33, roughness 0-0.05 (model-3d pbr-shading.md);
  toon: flat Emission + white foam outline (stylised-fx.md).

## Smoke and fire
| Setting | Smoke | Fire |
|---|---|---|
| flow_type | SMOKE | FIRE or BOTH |
| fuel (flow `fuel_amount`) | - | 1.0 |
| density / temp | 1 / 1 | - |
| domain vorticity | 0.1-0.5 (curls) | 0.3-0.8 |
| buoyancy (alpha / beta) | 1 / 1 | heat drives rise |
| flame reaction speed | - | 0.75 (lower = taller flames) |
| dissolve | on, 50-100 frames for wisps that fade | - |
| emitter | surface emission 1-1.5, initial velocity for jets | animated fuel for flicker |
- Pre-roll 24-48 frames so the plume is formed at shot start.
- Turbulence / wind force fields shape the plume (particles-and-hair.md).

### Volume shading
- Domain material: Principled Volume (`ShaderNodeVolumePrincipled`). Attributes from the cache by name:
  `density`, `flame`, `temperature` (read with Volume Info / Attribute node) *(check your Blender version)*.
| Input | Smoke | Fire |
|---|---|---|
| Density | 1-10 (via density attribute x factor) | 0.5-2 |
| Color | grey 0.3-0.6 (soot) / white (steam) | - |
| Absorption Color | dark for soot | - |
| Emission Strength | 0 | flame attr x 5-50 |
| Blackbody Intensity | 0 | 1 with temperature 1000-1500 K |
| Anisotropy | 0.2-0.5 (back-lit glow) | 0 |
- Eevee volumes: set volumetric tile size 2-4 px and samples 64; shadows from volumes on
  *(check your Blender version: Eevee Next settings changed)*. Cycles for realistic fire.
- Toon smoke: do not shade the volume; convert to mesh (Volume to Mesh in GN) and toon-shade it
  (stylised-fx.md).

## Cheaper alternatives
| Need | Instead of a sim |
|---|---|
| distant smoke column | animated noise-displaced mesh / billboard card with an image sequence |
| steam wisps | GN curves along noise + transparent toon material |
| fire in a toon film | hand-shaped mesh flames with shape keys / GN noise on twos, or Grease Pencil |
| water surface (lake, sea) | Ocean modifier (`OCEAN`), displaced plane + foam attribute |
| drips / small splashes | particles + metaballs or GN points -> mesh |

## Checks
- Domain bounds cover the effect for the whole range (no hard cut at the box wall): side still at the
  peak frame.
- Voxel size printed; memory per frame estimated before the final bake.
- Cache dir under the project, versioned; `du -sh //cache/<shot>` after bake.
- Render one frame from cache headless before the sequence (check that the cache path resolves).
