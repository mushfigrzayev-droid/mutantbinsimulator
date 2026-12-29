# Implementation Roadmap — What The Bin?!

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 00 — Project Audit** | Inspected GitHub repo, open Blender 5.3.1 scene, local assets, toolchain | **Completed** |
| **Phase 01 — Engine Foundation** | Vite + Strict TS + Three.js + Rapier 3D + fixed 60 Hz loop + WebGL2 check + Blender GLB loader | **Completed** |
| **Phase 02 — Player Experience** | Compound physics body, movement, boost, brake/drift, jump/double jump, self-right, wheel spin/steer, hinged lid, spring camera with wall collision | **Completed** |
| **Phase 03 — First Playable District** | 150×150m Baku-inspired Old District, streets, Market, Tea House, Garage, Park Monument, Secret Lab, Crusher Yard, ramps, rooftop route, Blender props | **Completed** |
| **Phase 04 — Items & Interactions** | 15 physical items, intake/ejection, weight-based handling, spilling, 8 discoverable recipes & Discovery Journal | **Completed** |
| **Phase 05 — NPCs & Stealth** | 12 NPC/animal types, raycast LOS, 0–100 suspicion, Disguise (`C`) + civilian trash deposits, cat/dog companions, 5 Wanted Levels | **Completed** |
| **Phase 06 — Garbage Truck** | 07:00 schedule, 60s warning, Blender truck route, capture + interactive Escape Minigame + Garage respawn | **Completed** |
| **Phase 07 — Story & Missions** | 03:47 AM opening cutscene, 15 story missions, 3 endings, 9 achievements, Sandbox Mode | **Completed** |
| **Phase 08 — Progression & Garage** | Scrap/DNA/Chaos economy, 18 upgrades across Speed/Tank/Mutation, Player Garage, 12 skins | **Completed** |
| **Phase 09 — Dynamic World** | 24-min Day/Night cycle, 6 weather types with physics/visibility effects, ambient traffic, 13 weighted Random Events | **Completed** |
| **Phase 10 — UI & Audio** | Live 3D nighttime Main Menu, Neon-Lime Arcade HUD, circular Minimap, EN/AZ/RU localization, procedural Web Audio engine | **Completed** |
| **Phase 11 — Saving & Mobile** | IndexedDB v2 schema + migrations + JSON export/import, mobile virtual joystick & touch action buttons | **Completed** |
| **Phase 12 — Polish & Verification** | TypeScript strict check, 13 Vitest unit tests, production Vite build, live browser QA & visual polish | **Completed** |

## Future Expansion Opportunities
- Swap in a bespoke sculpted user `.blend` dumpster when provided by the project owner.
- Expand individual outer districts (Boulevard, Landfill, Underground Tunnels) into full streamed chunks with dedicated Blender landmark buildings.
- Add Playwright E2E CI pipeline and seeded daily challenge leaderboards.
