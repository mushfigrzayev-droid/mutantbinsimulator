# WHAT THE BIN?! — Life of a Trash Can

> *"Nobody suspects a trash can."*

**What The Bin?!** is an original third-person 3D physics-based comedy, stealth, survival, and open-world sandbox game built with **Three.js**, **Rapier 3D**, **TypeScript (strict)**, **Vite**, **Web Audio API**, **IndexedDB**, and **Blender 5.3.1**.

Control an ordinary green municipal dumpster in **Bin City** (inspired by Baku's warm limestone architecture, narrow streets, tea houses, and coastal boulevard) that awakens at **03:47 AM** after exposure to experimental chemical vial `#047`.

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in Chrome, Edge, Firefox, or Safari.

### Useful Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local Vite dev server |
| `npm run build` | TypeScript strict check + production bundle (`dist/`) |
| `npm run preview` | Preview production build on `http://127.0.0.1:4173/` |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run deterministic Vitest unit test suite |
| `npm run assets:blender` | Regenerate all GLB assets from Blender 5.3.1 Python scripts |

---

## Controls (Desktop)

| Key | Action |
| :--- | :--- |
| `W A S D` / Arrows | Move & steer (camera-relative) |
| `Mouse` (Drag or Pointer Lock) | Orbit third-person camera |
| `Mouse Wheel` | Camera zoom |
| `Space` | Jump / Double Jump (upgrade) / Mash during Escape Minigame |
| `Left Shift` | Boost (consumes Energy) |
| `Left Ctrl` | Brake / Drift |
| `E` | Consume item / Enter Garage / Awaken Bin / Interact |
| `Q` | Eject selected item as physical projectile |
| `F` | Open or close hinged lid |
| `R` | Self-right after tipping (2s cooldown) |
| `C` | Disguise as an ordinary stationary dumpster |
| `X` | Release Smell Cloud ability |
| `G` | Activate Special Mutation ability |
| `1–5` | Select inventory slot |
| `Tab` | Open Inventory & Recipe Discovery Journal |
| `M` | Open Bin City District Map |
| `Esc` | Pause Menu / Close active panel |

Touch controls (virtual left joystick, right-side swipe look pad, and 6 action buttons) activate automatically on mobile/touch devices.

---

## Localization

Switch languages live at any time without restarting:
- **English (`EN`)**
- **Azerbaijani (`AZ`)** — full `Ə ə Ğ ğ İ ı Ö ö Ş ş Ç ç Ü ü` character support
- **Russian (`RU`)** — full Cyrillic support

---

## Documentation Index

- [GAME_DESIGN.md](GAME_DESIGN.md) — Core loop, mechanics, items, recipes, missions, upgrades, and endings
- [ARCHITECTURE.md](ARCHITECTURE.md) — Engine modules, physics timestep, AI, and save schema
- [ASSET_PIPELINE.md](ASSET_PIPELINE.md) — Blender 5.3.1 asset pipeline & swapping custom dumpster models
- [ROADMAP.md](ROADMAP.md) — Phase-by-phase implementation status
- [TESTING.md](TESTING.md) — Automated unit tests, production build, and live browser QA results
- [CHANGELOG.md](CHANGELOG.md) — Version history
