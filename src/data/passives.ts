export type PassiveId =
  | 'coffee_mug'
  | 'second_monitor'
  | 'headphones'
  | 'test_coverage'
  | 'standup_notes'
  | 'rubber_duck'
  | 'energy_drink';

export type PassiveStatKey =
  | 'moveSpeedPct'
  | 'areaPct'
  | 'damagePct'
  | 'xpGainPct'
  | 'cooldownPct'
  | 'armor'
  | 'healthRegen';

export interface PassiveDef {
  id: PassiveId;
  name: string;
  description: string;
  perLevelLabel: string;
  iconKey: string;
  statKey: PassiveStatKey;
  perLevelValue: number;
  maxLevel: number;
  accentColor: number;
}

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  coffee_mug: {
    id: 'coffee_mug',
    name: 'Coffee Mug',
    description: 'Boosts Director movement speed.',
    perLevelLabel: '+10% Move Speed',
    iconKey: 'icon_passive_coffee_mug',
    statKey: 'moveSpeedPct',
    perLevelValue: 0.1,
    maxLevel: 5,
    accentColor: 0xe6a15c,
  },
  second_monitor: {
    id: 'second_monitor',
    name: 'Second Monitor',
    description: 'Expands projectile and aura size.',
    perLevelLabel: '+12% Area',
    iconKey: 'icon_passive_second_monitor',
    statKey: 'areaPct',
    perLevelValue: 0.12,
    maxLevel: 5,
    accentColor: 0x73d8ff,
  },
  headphones: {
    id: 'headphones',
    name: 'Noise-Cancelling Headphones',
    description: 'Increases all weapon damage.',
    perLevelLabel: '+10% Damage',
    iconKey: 'icon_passive_headphones',
    statKey: 'damagePct',
    perLevelValue: 0.1,
    maxLevel: 5,
    accentColor: 0xff7b89,
  },
  test_coverage: {
    id: 'test_coverage',
    name: 'Test Coverage',
    description: 'Increases XP gained from log lines.',
    perLevelLabel: '+8% XP Gain',
    iconKey: 'icon_passive_test_coverage',
    statKey: 'xpGainPct',
    perLevelValue: 0.08,
    maxLevel: 5,
    accentColor: 0x6ef7b2,
  },
  standup_notes: {
    id: 'standup_notes',
    name: 'Standup Notes',
    description: 'Reduces weapon firing cooldowns.',
    perLevelLabel: '-8% Cooldown',
    iconKey: 'icon_passive_standup_notes',
    statKey: 'cooldownPct',
    perLevelValue: 0.08,
    maxLevel: 5,
    accentColor: 0xf7e06e,
  },
  rubber_duck: {
    id: 'rubber_duck',
    name: 'Rubber Duck',
    description: 'Reduces incoming bug contact damage.',
    perLevelLabel: '+1 Armor',
    iconKey: 'icon_passive_rubber_duck',
    statKey: 'armor',
    perLevelValue: 1,
    maxLevel: 5,
    accentColor: 0xffd24c,
  },
  energy_drink: {
    id: 'energy_drink',
    name: 'Energy Drink',
    description: 'Continuously regenerates Director HP.',
    perLevelLabel: '+0.5 HP/s Regen',
    iconKey: 'icon_passive_energy_drink',
    statKey: 'healthRegen',
    perLevelValue: 0.5,
    maxLevel: 5,
    accentColor: 0x7bff80,
  },
};

export const PASSIVE_LIST: PassiveId[] = Object.keys(PASSIVES) as PassiveId[];
