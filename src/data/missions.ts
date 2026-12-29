export interface MissionObjective {
  id: string;
  descKey: string;
  type:
    | 'move_distance'
    | 'jump_count'
    | 'consume_count'
    | 'disguise_near_npc'
    | 'survive_truck'
    | 'feed_cat'
    | 'collect_market_items'
    | 'reach_wanted'
    | 'escape_wanted'
    | 'awaken_bin'
    | 'reach_zone'
    | 'combine_recipe'
    | 'smash_crusher'
    | 'choose_ending';
  target: number;
  zoneId?: string;
}

export interface MissionDefinition {
  id: string;
  order: number;
  titleKey: string;
  descKey: string;
  objectives: MissionObjective[];
  rewards: { scrap: number; dna: number; chaos: number };
  unlocksDistrict?: string;
}

export const MISSIONS: MissionDefinition[] = [
  {
    id: 'm01_i_am_alive',
    order: 1,
    titleKey: 'mission.m01.title',
    descKey: 'mission.m01.desc',
    objectives: [
      { id: 'move', descKey: 'mission.m01.obj1', type: 'move_distance', target: 18 },
      { id: 'jump', descKey: 'mission.m01.obj2', type: 'jump_count', target: 2 },
    ],
    rewards: { scrap: 20, dna: 10, chaos: 15 },
  },
  {
    id: 'm02_first_meal',
    order: 2,
    titleKey: 'mission.m02.title',
    descKey: 'mission.m02.desc',
    objectives: [{ id: 'eat', descKey: 'mission.m02.obj1', type: 'consume_count', target: 2 }],
    rewards: { scrap: 25, dna: 15, chaos: 20 },
  },
  {
    id: 'm03_act_normal',
    order: 3,
    titleKey: 'mission.m03.title',
    descKey: 'mission.m03.desc',
    objectives: [{ id: 'hide', descKey: 'mission.m03.obj1', type: 'disguise_near_npc', target: 1 }],
    rewards: { scrap: 30, dna: 15, chaos: 25 },
  },
  {
    id: 'm04_run_bin_run',
    order: 4,
    titleKey: 'mission.m04.title',
    descKey: 'mission.m04.desc',
    objectives: [{ id: 'truck', descKey: 'mission.m04.obj1', type: 'survive_truck', target: 1 }],
    rewards: { scrap: 40, dna: 20, chaos: 35 },
  },
  {
    id: 'm05_hungry_neighbor',
    order: 5,
    titleKey: 'mission.m05.title',
    descKey: 'mission.m05.desc',
    objectives: [{ id: 'cat', descKey: 'mission.m05.obj1', type: 'feed_cat', target: 1 }],
    rewards: { scrap: 35, dna: 25, chaos: 30 },
  },
  {
    id: 'm06_shopping_spree',
    order: 6,
    titleKey: 'mission.m06.title',
    descKey: 'mission.m06.desc',
    objectives: [{ id: 'market', descKey: 'mission.m06.obj1', type: 'collect_market_items', target: 3 }],
    rewards: { scrap: 55, dna: 20, chaos: 40 },
    unlocksDistrict: 'market_district',
  },
  {
    id: 'm07_public_enemy',
    order: 7,
    titleKey: 'mission.m07.title',
    descKey: 'mission.m07.desc',
    objectives: [{ id: 'wanted', descKey: 'mission.m07.obj1', type: 'reach_wanted', target: 2 }],
    rewards: { scrap: 50, dna: 25, chaos: 50 },
  },
  {
    id: 'm08_catch_me',
    order: 8,
    titleKey: 'mission.m08.title',
    descKey: 'mission.m08.desc',
    objectives: [{ id: 'escape', descKey: 'mission.m08.obj1', type: 'escape_wanted', target: 1 }],
    rewards: { scrap: 60, dna: 30, chaos: 55 },
    unlocksDistrict: 'food_street',
  },
  {
    id: 'm09_trash_brothers',
    order: 9,
    titleKey: 'mission.m09.title',
    descKey: 'mission.m09.desc',
    objectives: [{ id: 'awaken', descKey: 'mission.m09.obj1', type: 'awaken_bin', target: 1 }],
    rewards: { scrap: 65, dna: 40, chaos: 60 },
  },
  {
    id: 'm10_the_secret',
    order: 10,
    titleKey: 'mission.m10.title',
    descKey: 'mission.m10.desc',
    objectives: [{ id: 'lab_find', descKey: 'mission.m10.obj1', type: 'reach_zone', target: 1, zoneId: 'secret_lab_gate' }],
    rewards: { scrap: 70, dna: 45, chaos: 65 },
    unlocksDistrict: 'secret_laboratory',
  },
  {
    id: 'm11_break_in',
    order: 11,
    titleKey: 'mission.m11.title',
    descKey: 'mission.m11.desc',
    objectives: [{ id: 'lab_enter', descKey: 'mission.m11.obj1', type: 'reach_zone', target: 1, zoneId: 'secret_lab_core' }],
    rewards: { scrap: 80, dna: 50, chaos: 70 },
  },
  {
    id: 'm12_experiment_047',
    order: 12,
    titleKey: 'mission.m12.title',
    descKey: 'mission.m12.desc',
    objectives: [{ id: 'recipe', descKey: 'mission.m12.obj1', type: 'combine_recipe', target: 1 }],
    rewards: { scrap: 90, dna: 60, chaos: 80 },
  },
  {
    id: 'm13_trash_revolution',
    order: 13,
    titleKey: 'mission.m13.title',
    descKey: 'mission.m13.desc',
    objectives: [{ id: 'recruit', descKey: 'mission.m13.obj1', type: 'awaken_bin', target: 3 }],
    rewards: { scrap: 100, dna: 70, chaos: 95 },
  },
  {
    id: 'm14_the_crusher',
    order: 14,
    titleKey: 'mission.m14.title',
    descKey: 'mission.m14.desc',
    objectives: [{ id: 'crusher', descKey: 'mission.m14.obj1', type: 'smash_crusher', target: 3 }],
    rewards: { scrap: 130, dna: 90, chaos: 120 },
  },
  {
    id: 'm15_king_of_trash',
    order: 15,
    titleKey: 'mission.m15.title',
    descKey: 'mission.m15.desc',
    objectives: [{ id: 'ending', descKey: 'mission.m15.obj1', type: 'choose_ending', target: 1 }],
    rewards: { scrap: 200, dna: 150, chaos: 250 },
  },
];
