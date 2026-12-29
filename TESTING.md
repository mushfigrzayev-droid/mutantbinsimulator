# Testing & Verification Report — What The Bin?!

## 1. TypeScript Strict Compilation
- **Command:** `npm run typecheck` (`tsc --noEmit`)
- **Result:** **PASS** (0 errors under `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`)

## 2. Deterministic Unit Tests (Vitest)
- **Command:** `npm test`
- **Result:** **PASS — 13 / 13 tests passed** (`src/tests/gameplay.test.ts`)
  - Inventory weight, stacking, capacity caps, ejection, slot limits, and impact spilling
  - Item combination order-independence, ingredient consumption, and discovery tracking (8 recipes)
  - Upgrade prerequisites, cost scaling, derived HP/capacity stats, and 12 cosmetic skin unlocks
  - Story mission multi-objective advancement, Sandbox bypass, and 3 story endings
  - Suspicion wall occlusion (no LOS), directly-watched disguise anti-cheese rule, and clean disguise decay
  - Wanted level 1–5 escalation and disguise-accelerated escape cooldown
  - Save v1 → v2 migration, out-of-bounds/below-world position clamping, and corrupted save recovery

## 3. Production Build & Bundle Budgets
- **Command:** `npm run build`
- **Result:** **PASS** (built in ~0.85s)
- **Compressed Download Size:** ~1.2 MB total gzipped (JS + CSS + Rapier WASM + Three.js + 295 KB GLB models) — well below the 25 MB budget.

## 4. Live Browser Gameplay QA (`http://127.0.0.1:4173/`)
- **Console Errors:** `0`
- **Network Asset Loads:** `12 / 12` HTTP 200 OK (all 7 Blender GLB models verified loaded)
- **Main Menu & Localization:** Verified live 3D nighttime scene behind menu and live `EN` ↔ `AZ` switching with proper Azerbaijani diacritics (`Ə ə Ğ ğ İ ı Ö ö Ş ş Ç ç Ü ü`).
- **Gameplay Controls Verified Live:**
  - Sandbox launch & full HUD visibility (HP/NRG/Weight, Time/Weather/District, Resources, Minimap, 5 Inventory slots, Ability cards)
  - Forward rolling movement (`W`) with visible ground contact and minimap arrow tracking
  - Jump (`Space`), Lid (`F`), Disguise toggle (`C` showing/hiding `"DISGUISED — ACTING NORMAL"`)
  - Inventory & Recipes modal (`Tab` / `Esc`) and Pause modal (`Esc` / Resume)
- **Post-QA Fixes Verified:** Fixed hinged lid rotation sign (`-this.lidAngle`) and tightened bottom control-hint strip width so it never overlaps the right-side ability cards.
