# Game Design Document — What The Bin?!

## Concept
- **Title:** What The Bin?!
- **Subtitle:** Life of a Trash Can
- **Tagline:** Nobody suspects a trash can.
- **Modes:** Story Mode (15 missions + 3 endings + post-story free roam) & Endless Sandbox Mode.

## Core Gameplay Loop
Explore Bin City → Discover & consume physical items → Combine compatible items in your belly → Trigger emergent comedy chaos → Disguise (`C`) or flee to evade witnesses & 5 Wanted Levels → Survive the 07:00 Garbage Truck patrol → Spend Scrap, DNA, and Chaos at the Player Garage on upgrades & 12 skins → Unlock districts & endings.

## Physics & Handling
- **Fixed Timestep:** 60 Hz Rapier 3D simulation with render interpolation.
- **Weight-Dynamic Handling:** Empty bins are nimble, fast, and slightly chaotic; loaded bins are heavier, slower, and more stable on impact.
- **Hinged Lid:** Spring-damper physical reaction to jumps, landings, intake chomps, ejections, braking, and manual toggling (`F`).
- **Four Caster Wheels:** Spin proportional to forward velocity; front pair swivels with steering input.

## Items (15) & Discoverable Recipes (8)
1. **Battery + Magnet** → *Electromagnetic Vortex* (pulls nearby items)
2. **Rotten Fish + Chemical Container** → *Baku Breeze Stink Bomb* (massive fleeing stink cloud)
3. **Balloon + Fire Extinguisher** → *Aero-Bin Thruster* (temporary low-gravity aerial propulsion)
4. **Wheel + Energy Drink** → *Turbo Overdrive* (high speed + infinite boost)
5. **Radio + Battery** → *Street Party Lure* (distracts nearby NPCs)
6. **Brick + Rare Scrap** → *Junkyard Juggernaut* (temporary heavy armor)
7. **Ice + Banana Peel** → *Arctic Slip Zone* (slippery trap)
8. **Pizza + Chemical Container** → *Kaiju Giant Form* (1.72× scale mutation)

## NPCs, Stealth & Wanted Levels
- **12 NPC & Animal Types:** Civilian, Elderly, Courier, Blogger, Child, Police, Sanitation Worker, Scientist, Restaurant Employee, Street Performer, Cat, Dog.
- **Suspicion Bands:** 0–24 Normal, 25–49 Observing, 50–74 Investigating, 75–99 Reacting/Recording, 100 Confirmed Detection.
- **Disguise (`C`):** Civilians deposit bonus trash when fooled; cannot erase active detection while directly watched.
- **5 Wanted Levels:** Sanitation Worker → Municipal Patrol → Police Pursuit → Lab Capture Team → Drone Lockdown.
- **Garbage Truck:** Arrives at 07:00 (60s warning); capture opens an interactive Escape Minigame (`[SPACE]` mash to pop emergency hatch).

## Progression & Garage Cosmetics
- **3 Upgrade Trees (18 upgrades):** Speed (6), Tank (6), Mutation (6).
- **12 Non-Destructive Skins:** Classic Green, Golden Dumpster, Cyberpunk Neon, Police Bin, Pink Princess, Military Spec, Luxury Black, Rusty Grandpa, Toxic Waste, Disco Bin, Azerbaijani Carpet Edition, Baku Taxi Edition.

## Story Campaign (15 Missions & 3 Endings)
1. I Am Alive → 2. First Meal → 3. Act Normal → 4. Run, Bin, Run → 5. Hungry Neighbor → 6. Shopping Spree → 7. Public Enemy → 8. Catch Me If You Can → 9. Trash Brothers → 10. The Secret → 11. Break In → 12. Experiment 047 → 13. Trash Revolution → 14. The Crusher → 15. King of Trash (**Peaceful Coexistence**, **Trash Revolution**, or **Return to Ordinary Life**).
