export type WeaponId = 'code_brackets' | 'palette_swirl' | 'soundwave_pulse';

export interface WeaponLevelStats {
  damage: number;
  cooldown: number;
  projectiles: number;
  pierce: number;
  speed: number;
  radius: number;
  knockback?: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  description: string;
  iconKey: string;
  pairedPassive: string;
  maxLevel: number;
  accentColor: number;
  levels: WeaponLevelStats[];
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  code_brackets: {
    id: 'code_brackets',
    name: 'Code Brackets',
    role: 'Game Dev Bot',
    description: 'Fires { } projectiles at the nearest bug; pierces at higher levels.',
    iconKey: 'icon_weapon_code_brackets',
    pairedPassive: 'coffee_mug',
    maxLevel: 5,
    accentColor: 0x56f09f,
    levels: [
      { damage: 10, cooldown: 1.0, projectiles: 1, pierce: 0, speed: 460, radius: 11 },
      { damage: 13, cooldown: 0.9, projectiles: 1, pierce: 1, speed: 480, radius: 11 },
      { damage: 16, cooldown: 0.8, projectiles: 2, pierce: 1, speed: 500, radius: 12 },
      { damage: 19, cooldown: 0.7, projectiles: 2, pierce: 2, speed: 520, radius: 12 },
      { damage: 22, cooldown: 0.6, projectiles: 3, pierce: 2, speed: 540, radius: 13 },
    ],
  },
  palette_swirl: {
    id: 'palette_swirl',
    name: 'Palette Swirl',
    role: 'Art Dev',
    description: 'Colored paint orbs orbit the Director and damage bugs on contact.',
    iconKey: 'icon_weapon_palette_swirl',
    pairedPassive: 'second_monitor',
    maxLevel: 5,
    accentColor: 0xff77c8,
    levels: [
      { damage: 8, cooldown: 0.5, projectiles: 2, pierce: 99, speed: 2.3, radius: 70 },
      { damage: 10, cooldown: 0.5, projectiles: 3, pierce: 99, speed: 2.45, radius: 80 },
      { damage: 12, cooldown: 0.5, projectiles: 3, pierce: 99, speed: 2.6, radius: 90 },
      { damage: 14, cooldown: 0.5, projectiles: 4, pierce: 99, speed: 2.75, radius: 100 },
      { damage: 16, cooldown: 0.5, projectiles: 5, pierce: 99, speed: 2.9, radius: 110 },
    ],
  },
  soundwave_pulse: {
    id: 'soundwave_pulse',
    name: 'Soundwave Pulse',
    role: 'Audio Dev',
    description: 'Expanding acoustic ring that damages and knocks back nearby bugs.',
    iconKey: 'icon_weapon_soundwave_pulse',
    pairedPassive: 'headphones',
    maxLevel: 5,
    accentColor: 0x5cc8ff,
    levels: [
      { damage: 12, cooldown: 2.5, projectiles: 1, pierce: 99, speed: 0, radius: 120, knockback: 40 },
      { damage: 16, cooldown: 2.25, projectiles: 1, pierce: 99, speed: 0, radius: 145, knockback: 52 },
      { damage: 20, cooldown: 2.0, projectiles: 1, pierce: 99, speed: 0, radius: 170, knockback: 65 },
      { damage: 24, cooldown: 1.8, projectiles: 1, pierce: 99, speed: 0, radius: 195, knockback: 78 },
      { damage: 28, cooldown: 1.6, projectiles: 1, pierce: 99, speed: 0, radius: 220, knockback: 90 },
    ],
  },
};

export const MVP_WEAPON_LIST: WeaponId[] = [
  'code_brackets',
  'palette_swirl',
  'soundwave_pulse',
];

export interface EvolutionDef {
  weaponId: WeaponId;
  pairedPassiveId: 'coffee_mug' | 'second_monitor' | 'headphones';
  minPassiveLevel: number;
  name: string;
  description: string;
  iconKey: string;
  accentColor: number;
}

export const EVOLUTIONS: Record<WeaponId, EvolutionDef> = {
  code_brackets: {
    weaponId: 'code_brackets',
    pairedPassiveId: 'coffee_mug',
    minPassiveLevel: 3,
    name: 'Recursive Refactor',
    description: 'Brackets orbit the Director in a ring while also firing forward.',
    iconKey: 'icon_weapon_code_brackets',
    accentColor: 0xffd54a,
  },
  palette_swirl: {
    weaponId: 'palette_swirl',
    pairedPassiveId: 'second_monitor',
    minPassiveLevel: 3,
    name: 'Masterpiece',
    description: 'Orbiting paint orbs leave glowing paint trails that damage bugs for 2s.',
    iconKey: 'icon_weapon_palette_swirl',
    accentColor: 0xffd54a,
  },
  soundwave_pulse: {
    weaponId: 'soundwave_pulse',
    pairedPassiveId: 'headphones',
    minPassiveLevel: 3,
    name: 'Drop the Beat',
    description: 'Pulses arrive in a double beat and stun hit bugs for 0.3s.',
    iconKey: 'icon_weapon_soundwave_pulse',
    accentColor: 0xffd54a,
  },
};
