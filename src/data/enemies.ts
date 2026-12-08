export type EnemyKind =
  | 'null_pointer'
  | 'off_by_one'
  | 'race_condition'
  | 'merge_conflict'
  | 'merge_conflict_half'
  | 'elite_null_pointer';

export interface EnemyDef {
  id: EnemyKind;
  name: string;
  tag: string;
  textureKey: string;
  hp: number;
  speed: number;
  contactDamage: number;
  xpDrop: number;
  radius: number;
  color: number;
  behavior: 'chase' | 'wobble' | 'zigzag' | 'split';
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  null_pointer: {
    id: 'null_pointer',
    name: 'Null Pointer',
    tag: 'null',
    textureKey: 'enemy_null_pointer',
    hp: 10,
    speed: 70,
    contactDamage: 8,
    xpDrop: 1,
    radius: 13,
    color: 0x9aa4ad,
    behavior: 'chase',
  },
  off_by_one: {
    id: 'off_by_one',
    name: 'Off-by-One',
    tag: '+1',
    textureKey: 'enemy_off_by_one',
    hp: 6,
    speed: 130,
    contactDamage: 5,
    xpDrop: 1,
    radius: 10,
    color: 0xd9c25b,
    behavior: 'wobble',
  },
  race_condition: {
    id: 'race_condition',
    name: 'Race Condition',
    tag: 'race',
    textureKey: 'enemy_race_condition',
    hp: 18,
    speed: 90,
    contactDamage: 10,
    xpDrop: 2,
    radius: 14,
    color: 0xd98448,
    behavior: 'zigzag',
  },
  merge_conflict: {
    id: 'merge_conflict',
    name: 'Merge Conflict',
    tag: 'merge',
    textureKey: 'enemy_merge_conflict',
    hp: 30,
    speed: 60,
    contactDamage: 12,
    xpDrop: 3,
    radius: 16,
    color: 0x9c6bc4,
    behavior: 'split',
  },
  merge_conflict_half: {
    id: 'merge_conflict_half',
    name: 'Merge Fragment',
    tag: '<<<',
    textureKey: 'enemy_merge_conflict_half',
    hp: 10,
    speed: 82,
    contactDamage: 7,
    xpDrop: 1,
    radius: 11,
    color: 0xb084d9,
    behavior: 'chase',
  },
  elite_null_pointer: {
    id: 'elite_null_pointer',
    name: 'Elite Null Pointer',
    tag: 'NULL!',
    textureKey: 'enemy_elite_null_pointer',
    hp: 30,
    speed: 75,
    contactDamage: 14,
    xpDrop: 5,
    radius: 18,
    color: 0xc45c5c,
    behavior: 'chase',
  },
};
