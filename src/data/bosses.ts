export type BossKind =
  | 'memory_leak'
  | 'infinite_loop'
  | 'segmentation_fault'
  | 'release_blocker';

export interface BossDef {
  id: BossKind;
  name: string;
  tag: string;
  textureKey: string;
  appearTimeSeconds: number;
  hp: number;
  speed: number;
  contactDamage: number;
  xpDrop: number;
  radius: number;
  color: number;
  pattern: 'puddle' | 'orbit_summon' | 'charge' | 'release_blocker';
  isFinalBoss?: boolean;
}

export const BOSSES: Record<BossKind, BossDef> = {
  memory_leak: {
    id: 'memory_leak',
    name: 'Memory Leak',
    tag: 'LEAK',
    textureKey: 'boss_memory_leak',
    appearTimeSeconds: 120, // 2:00
    hp: 600,
    speed: 45,
    contactDamage: 15,
    xpDrop: 20, // Large log line
    radius: 34,
    color: 0x7be06b,
    pattern: 'puddle',
  },
  infinite_loop: {
    id: 'infinite_loop',
    name: 'Infinite Loop',
    tag: 'LOOP',
    textureKey: 'boss_infinite_loop',
    appearTimeSeconds: 240, // 4:00
    hp: 1200,
    speed: 80,
    contactDamage: 18,
    xpDrop: 20,
    radius: 30,
    color: 0x5cc8ff,
    pattern: 'orbit_summon',
  },
  segmentation_fault: {
    id: 'segmentation_fault',
    name: 'Segmentation Fault',
    tag: 'SEGFAULT',
    textureKey: 'boss_segmentation_fault',
    appearTimeSeconds: 360, // 6:00
    hp: 2200,
    speed: 60,
    contactDamage: 22,
    xpDrop: 20,
    radius: 32,
    color: 0xff5e6c,
    pattern: 'charge',
  },
  release_blocker: {
    id: 'release_blocker',
    name: 'The Release Blocker',
    tag: 'BLOCKER',
    textureKey: 'boss_release_blocker',
    appearTimeSeconds: 480, // 8:00
    hp: 5000,
    speed: 55,
    contactDamage: 25,
    xpDrop: 20,
    radius: 42,
    color: 0xff3b5c,
    pattern: 'release_blocker',
    isFinalBoss: true,
  },
};

export const BOSS_SCHEDULE: BossKind[] = [
  'memory_leak',
  'infinite_loop',
  'segmentation_fault',
  'release_blocker',
];

export const MINI_BOSS_SCHEDULE: BossKind[] = [
  'memory_leak',
  'infinite_loop',
  'segmentation_fault',
];
