export type UpgradeBranch = 'speed' | 'tank' | 'mutation';

export interface UpgradeDefinition {
  id: string;
  branch: UpgradeBranch;
  nameKey: string;
  descKey: string;
  maxLevel: number;
  baseCost: { scrap: number; dna: number; chaos: number };
  costMultiplier: number;
  prerequisite?: string;
  cooldown?: number;
  energyCost?: number;
  icon: string;
}

export const UPGRADES: UpgradeDefinition[] = [
  // SPEED BRANCH
  {
    id: 'turbo_wheels',
    branch: 'speed',
    nameKey: 'upgrade.turbo_wheels.name',
    descKey: 'upgrade.turbo_wheels.desc',
    maxLevel: 3,
    baseCost: { scrap: 25, dna: 0, chaos: 10 },
    costMultiplier: 1.7,
    icon: '🛞',
  },
  {
    id: 'improved_steering',
    branch: 'speed',
    nameKey: 'upgrade.improved_steering.name',
    descKey: 'upgrade.improved_steering.desc',
    maxLevel: 3,
    baseCost: { scrap: 20, dna: 0, chaos: 10 },
    costMultiplier: 1.6,
    icon: '🎯',
  },
  {
    id: 'drift_master',
    branch: 'speed',
    nameKey: 'upgrade.drift_master.name',
    descKey: 'upgrade.drift_master.desc',
    maxLevel: 2,
    baseCost: { scrap: 40, dna: 5, chaos: 25 },
    costMultiplier: 1.8,
    prerequisite: 'improved_steering',
    icon: '💨',
  },
  {
    id: 'double_jump',
    branch: 'speed',
    nameKey: 'upgrade.double_jump.name',
    descKey: 'upgrade.double_jump.desc',
    maxLevel: 1,
    baseCost: { scrap: 55, dna: 15, chaos: 35 },
    costMultiplier: 1.0,
    prerequisite: 'turbo_wheels',
    energyCost: 15,
    icon: '🦘',
  },
  {
    id: 'wall_bounce',
    branch: 'speed',
    nameKey: 'upgrade.wall_bounce.name',
    descKey: 'upgrade.wall_bounce.desc',
    maxLevel: 1,
    baseCost: { scrap: 70, dna: 15, chaos: 45 },
    costMultiplier: 1.0,
    prerequisite: 'double_jump',
    icon: '⚡',
  },
  {
    id: 'jet_boost',
    branch: 'speed',
    nameKey: 'upgrade.jet_boost.name',
    descKey: 'upgrade.jet_boost.desc',
    maxLevel: 2,
    baseCost: { scrap: 95, dna: 20, chaos: 60 },
    costMultiplier: 1.8,
    prerequisite: 'drift_master',
    energyCost: 22,
    cooldown: 4,
    icon: '🚀',
  },

  // TANK BRANCH
  {
    id: 'metal_armor',
    branch: 'tank',
    nameKey: 'upgrade.metal_armor.name',
    descKey: 'upgrade.metal_armor.desc',
    maxLevel: 3,
    baseCost: { scrap: 30, dna: 0, chaos: 10 },
    costMultiplier: 1.7,
    icon: '🛡️',
  },
  {
    id: 'increased_capacity',
    branch: 'tank',
    nameKey: 'upgrade.increased_capacity.name',
    descKey: 'upgrade.increased_capacity.desc',
    maxLevel: 6,
    baseCost: { scrap: 14, dna: 4, chaos: 0 },
    costMultiplier: 1.75,
    icon: '📦',
  },
  {
    id: 'heavy_impact',
    branch: 'tank',
    nameKey: 'upgrade.heavy_impact.name',
    descKey: 'upgrade.heavy_impact.desc',
    maxLevel: 2,
    baseCost: { scrap: 45, dna: 5, chaos: 30 },
    costMultiplier: 1.75,
    prerequisite: 'metal_armor',
    icon: '💥',
  },
  {
    id: 'gyro_stability',
    branch: 'tank',
    nameKey: 'upgrade.gyro_stability.name',
    descKey: 'upgrade.gyro_stability.desc',
    maxLevel: 2,
    baseCost: { scrap: 45, dna: 10, chaos: 25 },
    costMultiplier: 1.7,
    prerequisite: 'increased_capacity',
    icon: '⚖️',
  },
  {
    id: 'damage_resistance',
    branch: 'tank',
    nameKey: 'upgrade.damage_resistance.name',
    descKey: 'upgrade.damage_resistance.desc',
    maxLevel: 2,
    baseCost: { scrap: 75, dna: 10, chaos: 45 },
    costMultiplier: 1.8,
    prerequisite: 'heavy_impact',
    icon: '🔰',
  },
  {
    id: 'obstacle_breaker',
    branch: 'tank',
    nameKey: 'upgrade.obstacle_breaker.name',
    descKey: 'upgrade.obstacle_breaker.desc',
    maxLevel: 1,
    baseCost: { scrap: 110, dna: 20, chaos: 75 },
    costMultiplier: 1.0,
    prerequisite: 'damage_resistance',
    icon: '🔨',
  },

  // MUTATION BRANCH
  {
    id: 'smell_cloud',
    branch: 'mutation',
    nameKey: 'upgrade.smell_cloud.name',
    descKey: 'upgrade.smell_cloud.desc',
    maxLevel: 3,
    baseCost: { scrap: 10, dna: 15, chaos: 15 },
    costMultiplier: 1.7,
    cooldown: 8,
    energyCost: 18,
    icon: '☁️',
  },
  {
    id: 'vacuum_intake',
    branch: 'mutation',
    nameKey: 'upgrade.vacuum_intake.name',
    descKey: 'upgrade.vacuum_intake.desc',
    maxLevel: 3,
    baseCost: { scrap: 15, dna: 20, chaos: 20 },
    costMultiplier: 1.7,
    cooldown: 6,
    energyCost: 15,
    icon: '🌪️',
  },
  {
    id: 'magnetic_attraction',
    branch: 'mutation',
    nameKey: 'upgrade.magnetic_attraction.name',
    descKey: 'upgrade.magnetic_attraction.desc',
    maxLevel: 2,
    baseCost: { scrap: 25, dna: 30, chaos: 30 },
    costMultiplier: 1.8,
    prerequisite: 'vacuum_intake',
    cooldown: 10,
    energyCost: 22,
    icon: '🧲',
  },
  {
    id: 'temp_invisibility',
    branch: 'mutation',
    nameKey: 'upgrade.temp_invisibility.name',
    descKey: 'upgrade.temp_invisibility.desc',
    maxLevel: 2,
    baseCost: { scrap: 20, dna: 45, chaos: 40 },
    costMultiplier: 1.8,
    prerequisite: 'smell_cloud',
    cooldown: 16,
    energyCost: 30,
    icon: '👻',
  },
  {
    id: 'awaken_containers',
    branch: 'mutation',
    nameKey: 'upgrade.awaken_containers.name',
    descKey: 'upgrade.awaken_containers.desc',
    maxLevel: 1,
    baseCost: { scrap: 30, dna: 60, chaos: 65 },
    costMultiplier: 1.0,
    prerequisite: 'temp_invisibility',
    cooldown: 22,
    energyCost: 35,
    icon: '🧬',
  },
  {
    id: 'giant_form',
    branch: 'mutation',
    nameKey: 'upgrade.giant_form.name',
    descKey: 'upgrade.giant_form.desc',
    maxLevel: 1,
    baseCost: { scrap: 40, dna: 85, chaos: 90 },
    costMultiplier: 1.0,
    prerequisite: 'awaken_containers',
    cooldown: 28,
    energyCost: 45,
    icon: '🦖',
  },
];

export interface SkinDefinition {
  id: string;
  nameKey: string;
  bodyColor: number;
  lidColor: number;
  accentColor: number;
  glowColor: number;
  metalness: number;
  roughness: number;
  costChaos: number;
  pattern?: 'carpet' | 'taxi' | 'disco' | 'police' | 'cyberpunk' | 'toxic';
}

export const SKINS: SkinDefinition[] = [
  { id: 'classic_green', nameKey: 'skin.classic_green', bodyColor: 0x1c5e35, lidColor: 0x121417, accentColor: 0xf29e14, glowColor: 0xc5ff3d, metalness: 0.32, roughness: 0.44, costChaos: 0 },
  { id: 'golden_dumpster', nameKey: 'skin.golden_dumpster', bodyColor: 0xf0be32, lidColor: 0x40310e, accentColor: 0xfff0a0, glowColor: 0xffe46b, metalness: 0.85, roughness: 0.22, costChaos: 180 },
  { id: 'cyberpunk', nameKey: 'skin.cyberpunk', bodyColor: 0x1a152e, lidColor: 0x0e0c1a, accentColor: 0x42d9ff, glowColor: 0xff2ad4, metalness: 0.55, roughness: 0.28, costChaos: 140, pattern: 'cyberpunk' },
  { id: 'police_bin', nameKey: 'skin.police_bin', bodyColor: 0x162447, lidColor: 0xf5f5f5, accentColor: 0xff405c, glowColor: 0x42d9ff, metalness: 0.45, roughness: 0.35, costChaos: 120, pattern: 'police' },
  { id: 'pink_princess', nameKey: 'skin.pink_princess', bodyColor: 0xff77b7, lidColor: 0xffd1e8, accentColor: 0xffe066, glowColor: 0xff99cc, metalness: 0.22, roughness: 0.35, costChaos: 90 },
  { id: 'military', nameKey: 'skin.military', bodyColor: 0x3b4d2b, lidColor: 0x262f1c, accentColor: 0xb29c5c, glowColor: 0xc5ff3d, metalness: 0.28, roughness: 0.65, costChaos: 100 },
  { id: 'luxury_black', nameKey: 'skin.luxury_black', bodyColor: 0x101114, lidColor: 0x1b1d22, accentColor: 0xd4af37, glowColor: 0xffd700, metalness: 0.78, roughness: 0.18, costChaos: 160 },
  { id: 'rusty_grandpa', nameKey: 'skin.rusty_grandpa', bodyColor: 0x7a3e24, lidColor: 0x3d2417, accentColor: 0x9c6644, glowColor: 0xff8a34, metalness: 0.40, roughness: 0.85, costChaos: 60 },
  { id: 'toxic_waste', nameKey: 'skin.toxic_waste', bodyColor: 0x1f2b12, lidColor: 0xc5ff3d, accentColor: 0xc5ff3d, glowColor: 0xc5ff3d, metalness: 0.35, roughness: 0.32, costChaos: 130, pattern: 'toxic' },
  { id: 'disco_bin', nameKey: 'skin.disco_bin', bodyColor: 0x8e44ad, lidColor: 0x42d9ff, accentColor: 0xffdf00, glowColor: 0xff66e0, metalness: 0.88, roughness: 0.14, costChaos: 150, pattern: 'disco' },
  { id: 'azerbaijani_carpet', nameKey: 'skin.azerbaijani_carpet', bodyColor: 0x9e1b32, lidColor: 0x182b49, accentColor: 0xe6b800, glowColor: 0xffc83d, metalness: 0.12, roughness: 0.68, costChaos: 110, pattern: 'carpet' },
  { id: 'baku_taxi', nameKey: 'skin.baku_taxi', bodyColor: 0x6c2d7c, lidColor: 0x4b1a59, accentColor: 0xffd100, glowColor: 0xffd100, metalness: 0.58, roughness: 0.25, costChaos: 110, pattern: 'taxi' },
];
