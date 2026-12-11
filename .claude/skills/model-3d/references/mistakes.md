# model-3d mistakes

Run before every asset sheet and before handing a mesh to rigging (anim-3d) or simulation (sim-3d).

## Mesh and transforms
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| bevel wider on one axis, solidify uneven | non-uniform object scale | apply scale, re-set widths | scale = (1,1,1) assert |
| mirror / array offset wrong after scaling | modifiers use local space | apply scale; set offsets after | wireframe front |
| object flips inside out after scale -1 | negative scale | apply scale, recalc normals outside | Face Orientation overlay |
| editing one prop changes others | shared mesh data (linked duplicate) | `obj.data = obj.data.copy()` | `mesh.users > 1` print |
| prop floats / sinks on floor | origin not at base | origin to bottom centre, z = 0 | side ortho still |
| from_pydata mesh renders inside-out | faces wound clockwise | reverse face vert order, recalc | Face Orientation |
| script slow on big mesh | python loop over verts | numpy `foreach_get/set` | timing print |
| bmesh IndexError | no `ensure_lookup_table()` after edits | call it before indexing | script log |

## Shading and normals
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| black faces / patches | flipped normals | recalc outside | Face Orientation |
| smooth shading smeared across hard edges | no sharp edges / Smooth by Angle | mark sharp > 30 deg, Smooth by Angle (4.1+) | glossy matcap |
| dents / gradients on flat booleaned faces | n-gons with long thin tris, smooth shading | Weighted Normal mod (keep sharp), bevel | glossy matcap |
| `use_auto_smooth` AttributeError | removed in 4.1 | Smooth by Angle modifier / operator | first script run |
| outline (inverted hull) shows on front | normals flipped on base mesh | recalc normals | toon still |

## Topology and subdivision
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| lumps / pinches after subdiv | poles or tris on curved areas, 6+ poles | move poles to flat areas; grid fill caps | subdiv 2 matcap |
| corners melt into blobs | no support loops | 2 holding loops or crease 0.8-1 | subdiv 2 still |
| sharp aliasing lines | support loops too close | spread to 5-10% of face width | render still at 100% |
| elbow / knee collapses, candy-wrapper wrist | too few loops, loops not perpendicular to bend | 3 loops at joint, twist loops | ROM sheet |
| mouth / eye tears when animated | no concentric loops | 3-5 rings around | expression sheet |
| boolean creates holes / black artifacts | non-manifold cutter, coplanar faces | manifold cutter, 0.001 m offset, Exact solver | mesh_report |
| sim / boolean fails on asset | doubles, interior faces, non-manifold | mesh_report cleanup | mesh_report all zeros |
| retopo low sinks into high | Shrinkwrap offset 0 | offset 0.5-1 mm | bake preview |

## Sculpt
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Blender stalls / swaps | multires too high, > 4M faces on 8 GB | lower level, mask + hide, decimate copy | Activity Monitor |
| symmetry strokes land off-centre | origin not at x = 0 | set origin, symmetrize | front view |
| UVs / vertex groups lost | Dyntopo or voxel remesh | sculpt on a copy; Multires on final base | data check |
| lumpy surface under toon shading | tertiary noise, no smooth passes | smooth + flatten planes; skip pores for toon | toon still |
| scripted sculpt stroke does nothing headless | stroke needs view3d + brush asset | use Displace / GN / numpy soft_move | script log |

## UVs and texturing
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| texture stretched | missing seams, bad unwrap | add seams, minimize stretch | checker still |
| blurry next to sharp | uneven texel density | average island scale, TD per tier | texel_density print |
| seam lines in render | no bleed / margin, mismatched islands | margin 8-16 px, paint across seam with projection | still at 200% |
| normal map looks inverted / bumpy wrong | colour space sRGB or DirectX green | Non-Color; invert G for DirectX maps | sphere test still |
| baked map has holes / wavy edges | cage too small, ray distance | cage extrusion 1-3% size | bake preview |
| baked / painted image gone after reopen | image not saved | `image.save()` / pack | reopen check |
| bake does nothing | engine Eevee, no active image node | Cycles; set image node active | script log |

## Materials
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| node `None` / KeyError | `nodes["Principled BSDF"]` on localized UI | lookup by `n.type` | first run |
| input not found | 4.0 renamed inputs (Emission Color, Subsurface Weight...) | try new then legacy names; print identifiers | first run |
| colour fine in viewport, wrong in render | `diffuse_color` set | set Base Color input | render still |
| plastic CG look | albedo saturated / too bright, uniform roughness | albedo 30-240, roughness map variation | A/B still |
| colours dull vs palette | AgX / Filmic view transform on flat palette | Standard for toon (anim-3d) | swatch still |
| emission not glowing | Emission Strength 0 (4.0 default) | set strength | render still |
| procedural pattern scale differs per object | Generated coords, unapplied scale | Object coords + Mapping in metres; apply scale | lineup still |
