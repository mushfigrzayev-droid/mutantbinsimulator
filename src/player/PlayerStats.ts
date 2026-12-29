import { UPGRADES, SKINS, type UpgradeDefinition } from '../data/upgrades';

export interface Resources {
  scrap: number;
  dna: number;
  chaos: number;
}

export interface ActiveBuff {
  id: string;
  remaining: number;
  duration: number;
}

export class PlayerStats {
  public health = 100;
  public maxHealth = 100;
  public energy = 100;
  public maxEnergy = 100;
  public resources: Resources = { scrap: 0, dna: 0, chaos: 0 };
  public upgrades: Record<string, number> = {};
  public unlockedSkins = new Set<string>(['classic_green']);
  public equippedSkin = 'classic_green';
  public buffs = new Map<string, ActiveBuff>();
  public cooldowns = new Map<string, number>();

  getUpgradeLevel(id: string): number {
    return this.upgrades[id] ?? 0;
  }

  getUpgradeCost(def: UpgradeDefinition): Resources {
    const level = this.getUpgradeLevel(def.id);
    const mult = Math.pow(def.costMultiplier, level);
    return {
      scrap: Math.round(def.baseCost.scrap * mult),
      dna: Math.round(def.baseCost.dna * mult),
      chaos: Math.round(def.baseCost.chaos * mult),
    };
  }

  canPurchaseUpgrade(id: string): boolean {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return false;
    const lvl = this.getUpgradeLevel(id);
    if (lvl >= def.maxLevel) return false;
    if (def.prerequisite && this.getUpgradeLevel(def.prerequisite) <= 0) return false;
    const cost = this.getUpgradeCost(def);
    return (
      this.resources.scrap >= cost.scrap &&
      this.resources.dna >= cost.dna &&
      this.resources.chaos >= cost.chaos
    );
  }

  purchaseUpgrade(id: string): boolean {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def || !this.canPurchaseUpgrade(id)) return false;
    const cost = this.getUpgradeCost(def);
    this.resources.scrap -= cost.scrap;
    this.resources.dna -= cost.dna;
    this.resources.chaos -= cost.chaos;
    this.upgrades[id] = this.getUpgradeLevel(id) + 1;
    this.recomputeDerived();
    return true;
  }

  unlockSkin(skinId: string): boolean {
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin) return false;
    if (this.unlockedSkins.has(skinId)) {
      this.equippedSkin = skinId;
      return true;
    }
    if (this.resources.chaos < skin.costChaos) return false;
    this.resources.chaos -= skin.costChaos;
    this.unlockedSkins.add(skinId);
    this.equippedSkin = skinId;
    return true;
  }

  addResources(delta: Partial<Resources>): void {
    this.resources.scrap = Math.max(0, this.resources.scrap + (delta.scrap ?? 0));
    this.resources.dna = Math.max(0, this.resources.dna + (delta.dna ?? 0));
    this.resources.chaos = Math.max(0, this.resources.chaos + (delta.chaos ?? 0));
  }

  recomputeDerived(): void {
    const armorLvl = this.getUpgradeLevel('metal_armor');
    this.maxHealth = 100 + armorLvl * 25;
    this.health = Math.min(this.health, this.maxHealth);
  }

  // Capacity progression starts small (5 kg) and scales up dramatically with Compactor upgrades!
  static readonly CAPACITY_TIERS = [5, 10, 18, 30, 50, 80, 120];

  getCapacityKg(): number {
    const lvl = this.getUpgradeLevel('increased_capacity');
    return PlayerStats.CAPACITY_TIERS[Math.min(PlayerStats.CAPACITY_TIERS.length - 1, lvl)] ?? 120;
  }

  getDamageMultiplier(): number {
    const res = this.getUpgradeLevel('damage_resistance');
    const armorBuff = this.hasBuff('temporary_armor') ? 0.5 : 1.0;
    return Math.max(0.25, (1 - res * 0.2) * armorBuff);
  }

  applyDamage(raw: number): number {
    const actual = Math.max(1, Math.round(raw * this.getDamageMultiplier()));
    this.health = Math.max(0, this.health - actual);
    return actual;
  }

  heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  useEnergy(amount: number): boolean {
    if (this.hasBuff('turbo_mode')) return true;
    if (this.energy < amount) return false;
    this.energy = Math.max(0, this.energy - amount);
    return true;
  }

  addBuff(id: string, duration: number): void {
    this.buffs.set(id, { id, remaining: duration, duration });
  }

  hasBuff(id: string): boolean {
    const b = this.buffs.get(id);
    return !!b && b.remaining > 0;
  }

  startCooldown(id: string, seconds: number): void {
    this.cooldowns.set(id, seconds);
  }

  getCooldown(id: string): number {
    return Math.max(0, this.cooldowns.get(id) ?? 0);
  }

  isReady(id: string): boolean {
    return this.getCooldown(id) <= 0.01;
  }

  tick(dt: number, isBoosting: boolean): void {
    if (!isBoosting) {
      this.energy = Math.min(this.maxEnergy, this.energy + 14 * dt);
    }
    for (const [k, b] of this.buffs) {
      b.remaining -= dt;
      if (b.remaining <= 0) this.buffs.delete(k);
    }
    for (const [k, cd] of this.cooldowns) {
      const next = cd - dt;
      if (next <= 0) this.cooldowns.delete(k);
      else this.cooldowns.set(k, next);
    }
  }
}
