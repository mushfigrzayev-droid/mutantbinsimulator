# Changelog — What The Bin?!

## [1.0.0] — 2026-12-29
### Added
- **Blender 5.3.1 Asset Pipeline:** Authored `dumpster.glb` with full node hierarchy (`DumpsterRoot`, `Body`, `LidPivot`/`Lid`, `Wheel_FL..RR`, sockets) plus 6 modular environment, prop, and vehicle GLBs.
- **Physics & Controls:** Fixed 60 Hz Rapier 3D simulation, render interpolation, compound dumpster collider, weight-dependent handling, jump/double jump, boost, brake/drift, self-right, hinged lid spring physics, and horizon-stable wall-colliding third-person camera.
- **Bin City World:** 150×150m Baku-inspired district featuring Player Garage, Market Stalls, Tea House, Central Park Monument, Secret Laboratory, Crusher Boss Yard, ramps, rooftop access, Day/Night cycle, 6 weather types, and ambient traffic.
- **Items & Crafting:** 15 physical items, 5-slot weight-capped inventory, impact spilling, and 8 discoverable item combination recipes with Discovery Journal.
- **AI, Stealth & Threats:** 12 stylized NPC & animal types with raycast line-of-sight, 0–100 suspicion, `C` Disguise with civilian trash deposits, 5 Wanted Levels, and 07:00 Garbage Truck patrol with interactive Escape Minigame.
- **Story, Progression & Customization:** 03:47 AM opening sequence, 15 missions, 3 endings, 13 random events, 18 upgrades (Speed/Tank/Mutation), 12 cosmetic skins (including Azerbaijani Carpet & Baku Taxi editions), and 9 achievements.
- **UI, Audio, Saves & Mobile:** Live 3D nighttime Main Menu, Neon-Lime Arcade HUD, circular minimap, EN/AZ/RU localization, procedural Web Audio API engine, IndexedDB v2 saves with export/import, and mobile touch controls.

### Fixed
- Corrected `LidPivot` X-axis opening sign (`-this.lidAngle`) so the hinged lid lifts cleanly upward around its rear steel axle.
- Constrained `.controls-strip` width to prevent overlap with bottom-right ability buttons on narrower viewports.
