export interface DistrictDefinition {
  id: string;
  nameKey: string;
  unlockChaos: number;
  center: [number, number];
  radius: number;
  themeColor: string;
}

export const DISTRICTS: DistrictDefinition[] = [
  { id: 'old_district', nameKey: 'district.old_district', unlockChaos: 0, center: [0, 0], radius: 75, themeColor: '#e0c69f' },
  { id: 'market_district', nameKey: 'district.market_district', unlockChaos: 60, center: [36, -24], radius: 28, themeColor: '#ff8a34' },
  { id: 'food_street', nameKey: 'district.food_street', unlockChaos: 110, center: [-36, -24], radius: 26, themeColor: '#ffd166' },
  { id: 'central_park', nameKey: 'district.central_park', unlockChaos: 0, center: [0, 38], radius: 26, themeColor: '#58b368' },
  { id: 'boulevard', nameKey: 'district.boulevard', unlockChaos: 150, center: [0, -60], radius: 30, themeColor: '#42d9ff' },
  { id: 'construction_zone', nameKey: 'district.construction_zone', unlockChaos: 200, center: [52, 42], radius: 24, themeColor: '#f59e0b' },
  { id: 'industrial_zone', nameKey: 'district.industrial_zone', unlockChaos: 260, center: [-52, 42], radius: 24, themeColor: '#64748b' },
  { id: 'secret_laboratory', nameKey: 'district.secret_laboratory', unlockChaos: 320, center: [-58, -56], radius: 20, themeColor: '#c5ff3d' },
  { id: 'landfill', nameKey: 'district.landfill', unlockChaos: 380, center: [58, -56], radius: 22, themeColor: '#8d6e63' },
  { id: 'underground_tunnels', nameKey: 'district.underground_tunnels', unlockChaos: 450, center: [0, 0], radius: 18, themeColor: '#ad65ff' },
];

export interface AchievementDefinition {
  id: string;
  titleKey: string;
  descKey: string;
  icon: string;
  chaosReward: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'first_bite', titleKey: 'ach.first_bite.title', descKey: 'ach.first_bite.desc', icon: '🍽️', chaosReward: 15 },
  { id: 'master_of_disguise', titleKey: 'ach.disguise.title', descKey: 'ach.disguise.desc', icon: '🕵️', chaosReward: 25 },
  { id: 'mad_chemist', titleKey: 'ach.chemist.title', descKey: 'ach.chemist.desc', icon: '🧪', chaosReward: 35 },
  { id: 'cat_whisperer', titleKey: 'ach.cat.title', descKey: 'ach.cat.desc', icon: '🐱', chaosReward: 30 },
  { id: 'public_menace', titleKey: 'ach.menace.title', descKey: 'ach.menace.desc', icon: '🚨', chaosReward: 50 },
  { id: 'truck_dodger', titleKey: 'ach.truck.title', descKey: 'ach.truck.desc', icon: '🚛', chaosReward: 40 },
  { id: 'air_time', titleKey: 'ach.air.title', descKey: 'ach.air.desc', icon: '🚀', chaosReward: 25 },
  { id: 'fashion_bin', titleKey: 'ach.fashion.title', descKey: 'ach.fashion.desc', icon: '✨', chaosReward: 20 },
  { id: 'king_of_bin_city', titleKey: 'ach.king.title', descKey: 'ach.king.desc', icon: '👑', chaosReward: 100 },
];

export interface RandomEventDefinition {
  id: string;
  titleKey: string;
  descKey: string;
  duration: number;
  weight: number;
  preferredWeather?: string[];
  nightOnly?: boolean;
  icon: string;
}

export const RANDOM_EVENTS: RandomEventDefinition[] = [
  { id: 'street_festival', titleKey: 'event.street_festival.title', descKey: 'event.street_festival.desc', duration: 60, weight: 1.2, icon: '🎉' },
  { id: 'market_sale', titleKey: 'event.market_sale.title', descKey: 'event.market_sale.desc', duration: 55, weight: 1.3, icon: '🛒' },
  { id: 'missing_delivery', titleKey: 'event.missing_delivery.title', descKey: 'event.missing_delivery.desc', duration: 50, weight: 1.1, icon: '📦' },
  { id: 'rolling_footballs', titleKey: 'event.rolling_footballs.title', descKey: 'event.rolling_footballs.desc', duration: 45, weight: 1.0, icon: '⚽' },
  { id: 'strong_wind', titleKey: 'event.strong_wind.title', descKey: 'event.strong_wind.desc', duration: 40, weight: 1.0, icon: '💨' },
  { id: 'golden_dumpster', titleKey: 'event.golden_dumpster.title', descKey: 'event.golden_dumpster.desc', duration: 50, weight: 0.7, icon: '✨' },
  { id: 'city_blackout', titleKey: 'event.city_blackout.title', descKey: 'event.city_blackout.desc', duration: 45, weight: 0.8, nightOnly: true, icon: '🌑' },
  { id: 'scientist_search', titleKey: 'event.scientist_search.title', descKey: 'event.scientist_search.desc', duration: 55, weight: 0.9, icon: '🔬' },
  { id: 'truck_invasion', titleKey: 'event.truck_invasion.title', descKey: 'event.truck_invasion.desc', duration: 50, weight: 0.7, icon: '🚛' },
  { id: 'cat_gathering', titleKey: 'event.cat_gathering.title', descKey: 'event.cat_gathering.desc', duration: 55, weight: 1.1, icon: '🐱' },
  { id: 'low_gravity', titleKey: 'event.low_gravity.title', descKey: 'event.low_gravity.desc', duration: 35, weight: 0.65, icon: '🪐' },
  { id: 'bin_outbreak', titleKey: 'event.bin_outbreak.title', descKey: 'event.bin_outbreak.desc', duration: 50, weight: 0.75, icon: '🗑️' },
  { id: 'rare_scrap_drop', titleKey: 'event.rare_scrap_drop.title', descKey: 'event.rare_scrap_drop.desc', duration: 55, weight: 1.0, icon: '⚙️' },
];
