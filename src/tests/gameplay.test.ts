import { describe, it, expect } from 'vitest';
import { Inventory } from '../player/Inventory';
import { PlayerStats } from '../player/PlayerStats';
import { CombinationSystem } from '../gameplay/CombinationSystem';
import { MissionSystem } from '../gameplay/MissionSystem';
import { computeNextSuspicion, getSuspicionTier } from '../ai/SuspicionSystem';
import { WantedSystem } from '../ai/WantedSystem';
import { migrateAndValidateSave, SAVE_SCHEMA_VERSION } from '../core/SaveManager';
import { TrickSystem } from '../gameplay/TrickSystem';
import { RECIPES } from '../data/items';
import { UPGRADES, SKINS } from '../data/upgrades';

describe('Inventory System', () => {
  it('starts at 5 kg capacity, blocks overweight loot, and pays out with Full Load bonus on dump', () => {
    const inv = new Inventory();
    expect(inv.getMaxCapacity()).toBe(5);
    // Light starter items fit in 5kg bin
    expect(inv.addItem('banana_peel', 2)).toBe(true); // 1.2kg
    expect(inv.addItem('pizza', 2)).toBe(true); // +2.4kg => 3.6kg
    expect(inv.addItem('energy_drink', 2)).toBe(true); // +1.0kg => 4.6kg
    expect(inv.getCurrentWeight()).toBe(4.6);

    // Heavy loot (wheel = 7.5kg) is rejected at 5kg capacity!
    expect(inv.canAdd('wheel', 1)).toBe(false);
    expect(inv.addItem('wheel', 1)).toBe(false);

    // Full Load (>=78% capacity) triggers +25% Recycling Drop-Off bonus!
    const payout = inv.emptyAll();
    expect(payout.fullLoadBonus).toBe(true);
    expect(payout.scrap).toBeGreaterThan(25);
    expect(payout.dna).toBeGreaterThan(25);
    expect(inv.getCurrentWeight()).toBe(0);

    // After upgrading capacity to 10kg, a 7.5kg wheel fits!
    inv.setMaxCapacity(10);
    expect(inv.addItem('wheel', 1)).toBe(true);
    expect(inv.popSelected()).toBe('wheel');
    expect(inv.getCurrentWeight()).toBe(0);
  });

  it('spills items on heavy impact and respects slot limits', () => {
    const inv = new Inventory();
    inv.setMaxCapacity(20);
    inv.addItem('banana_peel', 1);
    inv.addItem('pizza', 1);
    inv.addItem('battery', 1);
    inv.addItem('magnet', 1);
    inv.addItem('balloon', 1);
    // 6th distinct item rejected when all 5 slots occupied
    expect(inv.addItem('ice', 1)).toBe(false);

    const spilled = inv.spillRandomItems(2);
    expect(spilled.length).toBe(2);
    expect(inv.getSlots().length).toBe(3);
  });
});

describe('Item Combination System', () => {
  it('discovers recipes regardless of ingredient order and consumes inputs', () => {
    const inv = new Inventory();
    inv.setMaxCapacity(18);
    const combos = new CombinationSystem();

    inv.addItem('magnet', 1);
    inv.addItem('battery', 1);

    const res = combos.combine(inv, 'magnet', 'battery');
    expect(res.success).toBe(true);
    expect(res.isNewDiscovery).toBe(true);
    expect(res.recipe?.effectId).toBe('electromagnetic_pull');
    expect(inv.hasItem('magnet')).toBe(false);
    expect(inv.hasItem('battery')).toBe(false);
    expect(combos.getDiscoveredIds()).toContain('em_magnet');

    // Second craft is no longer a new discovery
    inv.addItem('battery', 1);
    inv.addItem('magnet', 1);
    const res2 = combos.combine(inv, 'battery', 'magnet');
    expect(res2.success).toBe(true);
    expect(res2.isNewDiscovery).toBe(false);
  });

  it('contains all 8 documented recipes', () => {
    expect(RECIPES.length).toBe(8);
  });
});

describe('Progression, Economy & Cosmetics', () => {
  it('enforces upgrade prerequisites, scales costs, and grows capacity from 5kg -> 10kg -> 18kg', () => {
    const stats = new PlayerStats();
    expect(stats.getCapacityKg()).toBe(5);
    stats.resources = { scrap: 200, dna: 100, chaos: 200 };

    // double_jump requires turbo_wheels first
    expect(stats.canPurchaseUpgrade('double_jump')).toBe(false);
    expect(stats.purchaseUpgrade('turbo_wheels')).toBe(true);
    expect(stats.getUpgradeLevel('turbo_wheels')).toBe(1);
    expect(stats.canPurchaseUpgrade('double_jump')).toBe(true);
    expect(stats.purchaseUpgrade('double_jump')).toBe(true);

    // Metal armor boosts maxHealth and increased_capacity scales 5 -> 10 -> 18 kg
    expect(stats.purchaseUpgrade('metal_armor')).toBe(true);
    expect(stats.maxHealth).toBe(125);
    expect(stats.purchaseUpgrade('increased_capacity')).toBe(true);
    expect(stats.getCapacityKg()).toBe(10);
    expect(stats.purchaseUpgrade('increased_capacity')).toBe(true);
    expect(stats.getCapacityKg()).toBe(18);

    // Check cost escalation for level 2
    const turboDef = UPGRADES.find((u) => u.id === 'turbo_wheels')!;
    const lvl1Cost = stats.getUpgradeCost(turboDef);
    expect(lvl1Cost.scrap).toBeGreaterThan(turboDef.baseCost.scrap);
  });

  it('supports unlocking and equipping all 12 skins', () => {
    expect(SKINS.length).toBe(12);
    const stats = new PlayerStats();
    stats.resources.chaos = 120;
    expect(stats.unlockSkin('azerbaijani_carpet')).toBe(true);
    expect(stats.equippedSkin).toBe('azerbaijani_carpet');
    expect(stats.resources.chaos).toBe(10);
  });
});

describe('Mission State Machine', () => {
  it('tracks multi-objective story missions and advances cleanly', () => {
    const ms = new MissionSystem();
    ms.reset('story');
    expect(ms.getActiveMission()?.id).toBe('m01_i_am_alive');

    const r1 = ms.recordEvent('move_distance', 20);
    expect(r1.completedMission).toBeNull();
    const r2 = ms.recordEvent('jump_count', 2);
    expect(r2.completedMission?.id).toBe('m01_i_am_alive');
    expect(ms.getActiveMission()?.id).toBe('m02_first_meal');
  });

  it('supports sandbox mode with no forced story lock and story endings', () => {
    const ms = new MissionSystem();
    ms.reset('sandbox');
    expect(ms.getActiveMission()).toBeNull();

    ms.loadState(14, [], null, 'story');
    expect(ms.getActiveMission()?.id).toBe('m15_king_of_trash');
    const done = ms.chooseEnding('revolution');
    expect(done?.id).toBe('m15_king_of_trash');
    expect(ms.endingChosen).toBe('revolution');
  });
});

describe('Suspicion & Stealth Perception', () => {
  it('blocks detection through solid walls (no line of sight)', () => {
    const next = computeNextSuspicion({
      distance: 4,
      maxRange: 18,
      inFov: true,
      hasLineOfSight: false,
      playerSpeed: 10,
      isDisguised: false,
      isInvisible: false,
      isAirborne: false,
      lightingFactor: 1,
      weatherVisFactor: 1,
      currentSuspicion: 20,
      dt: 1.0,
    });
    expect(next).toBeLessThan(20);
  });

  it('prevents disguise from erasing confirmed high suspicion while directly watched', () => {
    const next = computeNextSuspicion({
      distance: 5,
      maxRange: 18,
      inFov: true,
      hasLineOfSight: true,
      playerSpeed: 0,
      isDisguised: true,
      isInvisible: false,
      isAirborne: false,
      lightingFactor: 1,
      weatherVisFactor: 1,
      currentSuspicion: 85,
      dt: 1.0,
    });
    expect(next).toBeGreaterThan(85);
    expect(getSuspicionTier(next)).toBe('react');
  });

  it('reduces suspicion smoothly when disguised cleanly before alert', () => {
    const next = computeNextSuspicion({
      distance: 6,
      maxRange: 18,
      inFov: true,
      hasLineOfSight: true,
      playerSpeed: 0.1,
      isDisguised: true,
      isInvisible: false,
      isAirborne: false,
      lightingFactor: 1,
      weatherVisFactor: 1,
      currentSuspicion: 35,
      dt: 1.0,
    });
    expect(next).toBeLessThan(35);
  });
});

describe('Wanted System', () => {
  it('escalates wanted levels 1..5 and clears after escape cooldown', () => {
    const w = new WantedSystem();
    w.reportCrime(40, [0, 1, 0]);
    expect(w.level).toBe(1);
    w.reportCrime(130, [0, 1, 0]);
    expect(w.level).toBe(3);

    // Out of sight while disguised accelerates escape
    let escaped = false;
    for (let i = 0; i < 40; i++) {
      const tick = w.update(1.0, false, [10, 1, 10], true);
      if (tick.escaped) {
        escaped = true;
        break;
      }
    }
    expect(escaped).toBe(true);
    expect(w.level).toBe(0);
  });
});

describe('Save Migration & Corruption Recovery', () => {
  it('migrates v1 save data, clamps invalid Y below floor, and recovers corrupted input', () => {
    const migrated = migrateAndValidateSave({
      version: 1,
      mode: 'story',
      playerPosition: [999, -50, 12],
      resources: { scrap: 42, dna: -5, chaos: 15 },
      unlockedSkins: ['baku_taxi'],
    });
    expect(migrated.version).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.playerPosition[0]).toBe(72);
    expect(migrated.playerPosition[1]).toBeGreaterThanOrEqual(0.65);
    expect(migrated.resources.dna).toBe(0);
    expect(migrated.unlockedSkins).toContain('classic_green');
    expect(migrated.unlockedSkins).toContain('baku_taxi');

    // Completely broken save recovers cleanly
    const recovered = migrateAndValidateSave(null);
    expect(recovered.version).toBe(SAVE_SCHEMA_VERSION);
    expect(recovered.health).toBe(100);
  });
});

describe('Combo & Trick System', () => {
  it('chains multipliers up to x5 and banks Chaos & DNA when timer expires', () => {
    const ts = new TrickSystem();
    ts.addTrick('BIG AIR', 40);
    ts.addTrick('HYDRANT LAUNCH', 50);
    const snap = ts.getSnapshot();
    expect(snap.active).toBe(true);
    expect(snap.multiplier).toBe(2);
    expect(snap.points).toBe(90);

    // Bank when timer elapses
    const banked = ts.update(5.0);
    expect(banked).not.toBeNull();
    expect(banked!.bankedChaos).toBe(180);
    expect(banked!.bankedDna).toBeGreaterThan(0);
    expect(ts.getSnapshot().active).toBe(false);
  });
});
