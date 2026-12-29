# Technical Architecture — What The Bin?!

## Stack
- **Rendering:** Three.js (`WebGLRenderer`, ACES Filmic tone mapping, PCF soft shadows, shared PBR materials)
- **Physics:** `@dimforge/rapier3d-compat` (WASM, fixed 60 Hz accumulator + interpolation)
- **Language & Build:** TypeScript 5.7 (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) + Vite 6
- **Audio:** Procedural Web Audio API synthesizer (`AudioManager`) with 5 independent mix buses
- **Persistence:** IndexedDB (`WhatTheBinDB`) with `localStorage` backup, v2 schema migrations, and JSON export/import
- **Testing:** Vitest unit tests + live browser QA

## Module Layout
```
src/
  core/        Game, Renderer, AssetManager, AudioManager, EventBus, InputManager, SaveManager, SettingsManager
  physics/     PhysicsWorld (Rapier wrapper, compound colliders, raycasts)
  player/      PlayerController, DumpsterCharacter, Inventory, PlayerStats
  camera/      ThirdPersonCamera (spring follow, horizon lock, Rapier wall-collision raycast)
  world/       WorldManager (150x150m Bin City), DayNightCycle, WeatherSystem, TrafficSystem
  ai/          NPCManager, SuspicionSystem, WantedSystem, GarbageTruckAI
  gameplay/    ItemSystem, CombinationSystem, MissionSystem, AchievementSystem, RandomEventSystem
  ui/          UIManager, Minimap, styles.css
  effects/     ParticleSystem (pooled InstancedMesh)
  data/        items.ts, missions.ts, upgrades.ts, worldData.ts
  localization/ en.ts, az.ts, ru.ts, index.ts
  tests/       gameplay.test.ts
```

## Key Engineering Guarantees
1. **Physics-Visual Separation:** The player dumpster uses a simplified compound collider (main tub cuboid + 4 caster sphere footpads) — never the visual mesh.
2. **Inventory-Data Separation:** Stored items live purely as lightweight data inside `Inventory`; real Rapier bodies are recreated upon ejection (`Q`) or heavy-impact spilling.
3. **Clean Restart:** `PhysicsWorld.resetWorld()` disposes and recreates the Rapier world cleanly on New Game / Restart so rigid bodies are never duplicated.
4. **Raycast LOS:** NPC perception casts Rapier rays from eye height to the player so NPCs cannot see through solid buildings.
5. **WebGL2 Guard:** `checkWebGL2Support()` displays an accessible fallback screen if WebGL2 is unavailable.
