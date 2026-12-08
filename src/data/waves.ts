import type { BossKind } from './bosses';
import type { EnemyKind } from './enemies';

export interface WeightedEnemy {
  kind: EnemyKind;
  weight: number;
}

export interface WaveStage {
  minute: number;
  spawnsPerSecond: number;
  enemies: WeightedEnemy[];
  boss?: BossKind | 'release_blocker';
}

/**
 * Full 8-minute wave timeline from DESIGN.md.
 */
export const WAVE_TIMELINE: WaveStage[] = [
  {
    minute: 0,
    spawnsPerSecond: 1.5,
    enemies: [{ kind: 'null_pointer', weight: 100 }],
  },
  {
    minute: 1,
    spawnsPerSecond: 1.85,
    enemies: [
      { kind: 'null_pointer', weight: 60 },
      { kind: 'off_by_one', weight: 40 },
    ],
  },
  {
    minute: 2,
    spawnsPerSecond: 2.2,
    enemies: [
      { kind: 'null_pointer', weight: 55 },
      { kind: 'off_by_one', weight: 45 },
    ],
    boss: 'memory_leak',
  },
  {
    minute: 3,
    spawnsPerSecond: 2.55,
    enemies: [
      { kind: 'null_pointer', weight: 40 },
      { kind: 'off_by_one', weight: 30 },
      { kind: 'race_condition', weight: 30 },
    ],
  },
  {
    minute: 4,
    spawnsPerSecond: 2.9,
    enemies: [
      { kind: 'null_pointer', weight: 35 },
      { kind: 'off_by_one', weight: 30 },
      { kind: 'race_condition', weight: 35 },
    ],
    boss: 'infinite_loop',
  },
  {
    minute: 5,
    spawnsPerSecond: 3.25,
    enemies: [
      { kind: 'null_pointer', weight: 28 },
      { kind: 'off_by_one', weight: 24 },
      { kind: 'race_condition', weight: 24 },
      { kind: 'merge_conflict', weight: 24 },
    ],
  },
  {
    minute: 6,
    spawnsPerSecond: 3.6,
    enemies: [
      { kind: 'null_pointer', weight: 24 },
      { kind: 'off_by_one', weight: 24 },
      { kind: 'race_condition', weight: 26 },
      { kind: 'merge_conflict', weight: 26 },
    ],
    boss: 'segmentation_fault',
  },
  {
    minute: 7,
    spawnsPerSecond: 4.0,
    enemies: [
      { kind: 'null_pointer', weight: 20 },
      { kind: 'off_by_one', weight: 20 },
      { kind: 'race_condition', weight: 22 },
      { kind: 'merge_conflict', weight: 22 },
      { kind: 'elite_null_pointer', weight: 16 },
    ],
  },
  {
    minute: 8,
    spawnsPerSecond: 2.0, // Normal spawns drop by 50% at 8:00
    enemies: [
      { kind: 'null_pointer', weight: 20 },
      { kind: 'off_by_one', weight: 20 },
      { kind: 'race_condition', weight: 22 },
      { kind: 'merge_conflict', weight: 22 },
      { kind: 'elite_null_pointer', weight: 16 },
    ],
    boss: 'release_blocker',
  },
];

export function getWaveStageForTime(elapsedSeconds: number): WaveStage {
  const minute = Math.floor(Math.max(0, elapsedSeconds) / 60);
  if (minute >= WAVE_TIMELINE.length) {
    return WAVE_TIMELINE[WAVE_TIMELINE.length - 1];
  }
  return WAVE_TIMELINE[minute];
}

export function getSpawnRateForTime(elapsedSeconds: number): number {
  return getWaveStageForTime(elapsedSeconds).spawnsPerSecond;
}

export function pickEnemyKindForTime(elapsedSeconds: number): EnemyKind {
  const stage = getWaveStageForTime(elapsedSeconds);
  let total = 0;
  for (let i = 0; i < stage.enemies.length; i++) {
    total += stage.enemies[i].weight;
  }
  let roll = Math.random() * total;
  for (let i = 0; i < stage.enemies.length; i++) {
    roll -= stage.enemies[i].weight;
    if (roll <= 0) {
      return stage.enemies[i].kind;
    }
  }
  return stage.enemies[stage.enemies.length - 1].kind;
}
