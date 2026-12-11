# Geometry nodes: scatter, procedural modelling, simulation zone, python

Geometry nodes (GN) = a node-tree modifier that generates or changes geometry. It is deterministic,
non-destructive and easy to version, which makes it the best fit for code-driven films. Items marked
*(check your Blender version)*: fields (3.0), simulation zone (4.0), repeat zone (4.0), Bake node
(4.1), For Each Element zone (4.3), interface API (4.0: `ng.interface`), socket identifiers
`Socket_N` (4.0+), node tools. Read the running version (anim-3d setup.md) before building.

## Contents

- Core concepts
- Building a tree from python
- Setting modifier inputs from python
- Scatter / instancing recipes
- Procedural modelling recipes
- Simulation zone (4.0+)
- Repeat zone and For Each
- Rules
- Checks

## Core concepts
| Concept | Meaning |
|---|---|
| geometry | mesh / curves / points / instances / volume flowing on green sockets |
| field | per-element function (diamond sockets), evaluated in the context of the node it plugs into |
| attribute | named per-element data (position, normal, custom `wear`) on point / edge / face / corner / instance domains |
| instance | a reference to geometry with a transform; cheap until Realize Instances |
| anonymous attribute | output of a node captured for later (Capture Attribute) |

## Building a tree from python
```python
def gn_tree(name):
    ng = bpy.data.node_groups.get(name) or bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.nodes.clear()
    if not any(i.in_out == "INPUT" and i.socket_type == "NodeSocketGeometry"
               for i in ng.interface.items_tree if i.item_type == "SOCKET"):
        ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
        ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    gi = ng.nodes.new("NodeGroupInput"); go = ng.nodes.new("NodeGroupOutput")
    return ng, gi, go

ng, gi, go = gn_tree("GN_scatter")
ng.interface.new_socket("Density", in_out="INPUT", socket_type="NodeSocketFloat")
ng.interface.new_socket("Instance", in_out="INPUT", socket_type="NodeSocketObject")
dist = ng.nodes.new("GeometryNodeDistributePointsOnFaces")
info = ng.nodes.new("GeometryNodeObjectInfo")
inst = ng.nodes.new("GeometryNodeInstanceOnPoints")
join = ng.nodes.new("GeometryNodeJoinGeometry")
L = ng.links.new
L(gi.outputs["Geometry"], dist.inputs["Mesh"]); L(gi.outputs["Density"], dist.inputs["Density"])
L(gi.outputs["Instance"], info.inputs["Object"])
L(dist.outputs["Points"], inst.inputs["Points"]); L(info.outputs["Geometry"], inst.inputs["Instance"])
L(dist.outputs["Rotation"], inst.inputs["Rotation"])
L(gi.outputs["Geometry"], join.inputs[0]); L(inst.outputs["Instances"], join.inputs[0])
L(join.outputs[0], go.inputs["Geometry"])

mod = ground.modifiers.get("Scatter") or ground.modifiers.new("Scatter", "NODES")
mod.node_group = ng
```
- Pre-4.0 trees used `ng.inputs.new(...)`; 4.0+ `ng.interface.new_socket(...)` *(check your Blender version)*.
- Use `describe_node_type` / `bpy_api_lookup` MCP tools (when available) to read node sockets before
  linking; socket names repeat (several "Value"), so link by index when ambiguous and print once.
- Create nodes by `bl_idname` (`GeometryNode...`, `FunctionNode...`, `ShaderNode...` for math);
  find them later by `n.bl_idname` or a label you set (`n.label = "dist"`), never by localized name.

## Setting modifier inputs from python
```python
def set_gn_input(mod, name, value):
    item = next(i for i in mod.node_group.interface.items_tree
                if i.item_type == "SOCKET" and i.in_out == "INPUT" and i.name == name)
    mod[item.identifier] = value           # identifiers look like "Socket_2" (4.0+)
    mod.node_group.interface_update(bpy.context)   # refresh *(check your Blender version)*
set_gn_input(mod, "Density", 20.0)
set_gn_input(mod, "Instance", bpy.data.objects["PROP_rock"])
```
- Keyframe inputs: `mod.keyframe_insert(f'["{item.identifier}"]', frame=f)`.
- Drive from data (music beats, a JSON timeline) by keyframing inputs from python; keep the tree
  generic and the numbers in the build script (film-studio: tables, not hand edits).

## Scatter / instancing recipes
| Want | Nodes |
|---|---|
| even scatter on ground | Distribute Points on Faces (Poisson Disk, distance min 0.2-1 m) -> Instance on Points |
| density mask | weight paint / attribute -> Distribute Density input, or Separate by noise |
| keep off paths | Geometry Proximity to a path curve -> Compare -> Delete Points |
| random scale / rotation | Random Value (seed fixed) -> Scale; Align Euler to Vector / Align Rotation to Vector for normals |
| pick from collection | Collection Info (Separate Children, Reset Children) -> Pick Instance on |
| per-instance colour | Store Named Attribute on instances -> Attribute node in material |
| LOD for camera | Delete points by distance to camera (Object Info of camera) |
| real geometry for export / sim | Realize Instances (only then; memory cost) |
- Instance counts: 100k instances fine; realized 100k rocks is not on 8 GB.

## Procedural modelling recipes
| Model | Nodes |
|---|---|
| fence / railing | Curve -> Resample (count by length) -> Instance on Points (posts) + Curve to Mesh (rails) |
| stairs | Mesh Line -> Instance cube with offsets; or Repeat zone |
| cables / pipes | Curve (bezier) -> Curve to Mesh with Curve Circle profile, radius by spline parameter |
| buildings | Grid -> extrude faces by random -> instance windows on faces |
| growth (vines) | Curve trimmed by animated Trim Curve end factor -> Curve to Mesh; leaves instanced along |
| rocks | Ico Sphere -> Set Position with Noise -> Subdivision Surface, seed per instance |
| text effects | String to Curves -> Fill Curve -> Extrude Mesh |
| volume -> mesh (toon smoke) | Volume to Mesh (from a VDB / fluid cache via Object Info) -> Set Shade Smooth (stylised-fx.md) |

## Simulation zone (4.0+)
A Simulation Input / Output pair; state flows from the previous frame to the next. Deterministic when
inputs are; baked per modifier.
```
Simulation Input (Geometry: points) -> [Set Position: pos + velocity * delta_time]
                                     -> [Store velocity attribute: v + gravity * dt + noise force]
                                     -> Simulation Output
```
| Custom sim | Idea |
|---|---|
| particles with custom forces | points + `velocity` attribute; add forces as vector fields (noise, toward curve, away from object via Geometry Proximity) |
| trails | each frame, Join the new point positions to a curve / Mesh to Points and age them |
| growth / spreading | attribute `grown` spreads to neighbours (Blur Attribute / Sample Nearest) per step |
| jiggle / spring | store rest position, velocity += k*(rest - pos) - d*velocity |
| stylised smoke puffs | spawn spheres on beat frames, expand + rise + fade attribute; toon-shade |
- `Delta Time` output of Simulation Input = seconds per frame (1/24); multiply forces by it so the sim
  is fps-independent.
- Bake: modifier panel Bake (or `bpy.ops.object.simulation_nodes_cache_bake(selected=True)` *(check
  your Blender version)*); bake directory per modifier `mod.bake_directory = "//cache/sh05/gn"`.
- Bake node (4.1+) bakes any geometry mid-tree (freeze a heavy procedural result).
- Scrubbing backwards in an unbaked sim zone resets; always bake before review renders.

## Repeat zone and For Each
- Repeat zone: iterate N times within one frame (relaxation, L-systems, erosion steps).
- For Each Element (4.3+): per-island / per-instance processing *(check your Blender version)*.

## Rules
- Seeds: every Random Value / Distribute node gets an explicit seed input (exposed), fixed per shot.
- Name every node group `GN_<purpose>`; expose only the parameters a shot changes.
- Build trees from the project's build script (anim-3d core rule 9); the .blend is an output.
- Apply / realize only at the end (export, sculpt, hand-edit); keep a copy of the modifier version.

## Checks
- Tree builds without errors on a fresh scene (run the build script twice: no duplicates).
- Instance count and realized vertex count printed per frame range.
- Sim zone baked; frame N identical across two bakes.
- Viewport screenshot + camera still after every structural change.
