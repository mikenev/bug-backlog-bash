export type WeaponId = 'code_brackets' | 'palette_swirl' | 'soundwave_pulse';

export interface CodeBracketsLevel {
  damage: number;
  cooldown: number;
  projectiles: number;
  pierce: number;
  speed: number;
  radius: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  description: string;
  implementedInM1: boolean;
  pairedPassive: string;
  maxLevel: number;
  accentColor: number;
  levels: CodeBracketsLevel[];
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  code_brackets: {
    id: 'code_brackets',
    name: 'Code Brackets',
    role: 'Game Dev Bot',
    description: 'Fires { } projectiles at the nearest bug; pierces at higher levels.',
    implementedInM1: true,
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
    implementedInM1: false,
    pairedPassive: 'second_monitor',
    maxLevel: 5,
    accentColor: 0xff77c8,
    levels: [
      { damage: 8, cooldown: 0.5, projectiles: 2, pierce: 99, speed: 180, radius: 70 },
      { damage: 10, cooldown: 0.5, projectiles: 3, pierce: 99, speed: 190, radius: 80 },
      { damage: 12, cooldown: 0.5, projectiles: 3, pierce: 99, speed: 200, radius: 90 },
      { damage: 14, cooldown: 0.5, projectiles: 4, pierce: 99, speed: 210, radius: 100 },
      { damage: 16, cooldown: 0.5, projectiles: 5, pierce: 99, speed: 220, radius: 110 },
    ],
  },
  soundwave_pulse: {
    id: 'soundwave_pulse',
    name: 'Soundwave Pulse',
    role: 'Audio Dev',
    description: 'Expanding acoustic ring that damages and knocks back nearby bugs.',
    implementedInM1: false,
    pairedPassive: 'headphones',
    maxLevel: 5,
    accentColor: 0x5cc8ff,
    levels: [
      { damage: 12, cooldown: 2.5, projectiles: 1, pierce: 99, speed: 40, radius: 120 },
      { damage: 16, cooldown: 2.25, projectiles: 1, pierce: 99, speed: 52, radius: 145 },
      { damage: 20, cooldown: 2.0, projectiles: 1, pierce: 99, speed: 65, radius: 170 },
      { damage: 24, cooldown: 1.8, projectiles: 1, pierce: 99, speed: 78, radius: 195 },
      { damage: 28, cooldown: 1.6, projectiles: 1, pierce: 99, speed: 90, radius: 220 },
    ],
  },
};

export const MVP_WEAPON_LIST: WeaponId[] = [
  'code_brackets',
  'palette_swirl',
  'soundwave_pulse',
];
