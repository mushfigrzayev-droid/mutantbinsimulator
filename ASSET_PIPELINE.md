# Asset Pipeline — Blender 5.3.1 to Three.js GLB

## Initial Audit Findings (Phase 00)
- **Blender Version Installed:** Blender 5.3.1 (`/Applications/Blender.app/Contents/MacOS/Blender`).
- **Open Blender Scene Audit:** Inspected the running Blender instance's autosave (`10170_autosave.blend`, archived untouched in `blender/source/original_autosave.blend`). It contained only the default startup scene (`Camera`, `Cube`, `Light`). No pre-authored custom dumpster `.blend`/`.glb` model was found on disk (a Three.js HTML preview of a black mesh office bin in Downloads was also archived untouched in `blender/source/zibil_qabi_3d_modeli.html`).
- **Action Taken:** Built a reproducible, game-ready **Blender 5.3.1 Python asset pipeline** that authors the hero 4-wheeled municipal dumpster and modular Bin City environment/prop/vehicle assets in real Blender, saves working `.blend` sources separately, and exports optimized GLBs.

## Player Dumpster Hierarchy (`public/assets/models/player/dumpster.glb`)
- **Vertices:** 1,992 | **Polygons:** 1,622 | **Size:** 206 KB
- **Units:** Meters (`1 BU = 1m`), Ground contact at `Z = 0.0`, Front faces Blender `+Y` (Three.js `-Z`).
```
DumpsterRoot
  ├── Body              (hollow tub, ribs, forklift pockets, hazard strip, mutant ooze)
  ├── LidPivot          (rear steel hinge pivot at y=-0.47, z=1.14)
  │     └── Lid         (ribbed domed lid + front grab handle)
  ├── Wheel_FL          (front-left caster wheel, r=0.11m)
  ├── Wheel_FR          (front-right caster wheel, r=0.11m)
  ├── Wheel_RL          (rear-left caster wheel, r=0.11m)
  ├── Wheel_RR          (rear-right caster wheel, r=0.11m)
  ├── EffectsRoot       (particle anchor)
  ├── ItemSocket        (intake/ejection mouth anchor)
  └── CameraTarget      (camera look anchor)
```

## Exported Modular Assets
| File | Polygons | Size |
| :--- | ---: | ---: |
| `public/assets/models/player/dumpster.glb` | 1,622 | 206 KB |
| `public/assets/models/environment/street_lamp.glb` | 90 | 8.4 KB |
| `public/assets/models/environment/park_bench.glb` | 270 | 25 KB |
| `public/assets/models/props/traffic_cone.glb` | 62 | 7.1 KB |
| `public/assets/models/props/barrel.glb` | 80 | 6.8 KB |
| `public/assets/models/props/crate.glb` | 78 | 10 KB |
| `public/assets/models/vehicles/garbage_truck.glb` | 308 | 29 KB |

## Replacing With a Custom User Dumpster Model Later
1. Place the original `.blend` file in `blender/source/` (never edit the original directly).
2. Copy it to `blender/working/` and parent its meshes to the exact node names above (`DumpsterRoot`, `Body`, `LidPivot` → `Lid`, `Wheel_FL..RR`, `EffectsRoot`, `ItemSocket`, `CameraTarget`).
3. Ensure material names contain `Paint`, `Lid`, `Hazard`, or `MutantGlow` so all 12 Garage skins apply non-destructively.
4. Export to `public/assets/models/player/dumpster.glb` (glTF Binary, `+Y Up`).
