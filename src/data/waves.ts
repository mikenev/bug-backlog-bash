import type { EnemyKind } from './enemies';

export interface WaveStage {
  minute: number;
  spawnsPerSecond: number;
  enemies: EnemyKind[];
  boss?: string;
}

/**
 * Full 8-minute wave timeline from DESIGN.md.
 * In M1, the spawner uses the spawn rate curve and spawns Null Pointers.
 */
export const WAVE_TIMELINE: WaveStage[] = [
  { minute: 0, spawnsPerSecond: 1.5, enemies: ['null_pointer'] },
  { minute: 1, spawnsPerSecond: 1.85, enemies: ['null_pointer', 'off_by_one'] },
  { minute: 2, spawnsPerSecond: 2.2, enemies: ['null_pointer', 'off_by_one'], boss: 'memory_leak' },
  { minute: 3, spawnsPerSecond: 2.55, enemies: ['null_pointer', 'off_by_one', 'race_condition'] },
  { minute: 4, spawnsPerSecond: 2.9, enemies: ['null_pointer', 'off_by_one', 'race_condition'], boss: 'infinite_loop' },
  { minute: 5, spawnsPerSecond: 3.25, enemies: ['null_pointer', 'off_by_one', 'race_condition', 'merge_conflict'] },
  { minute: 6, spawnsPerSecond: 3.6, enemies: ['null_pointer', 'off_by_one', 'race_condition', 'merge_conflict'], boss: 'segmentation_fault' },
  { minute: 7, spawnsPerSecond: 4.0, enemies: ['null_pointer', 'off_by_one', 'race_condition', 'merge_conflict', 'elite_null_pointer'] },
  { minute: 8, spawnsPerSecond: 2.0, enemies: ['null_pointer', 'off_by_one', 'race_condition', 'merge_conflict', 'elite_null_pointer'], boss: 'release_blocker' },
];

export function getSpawnRateForTime(elapsedSeconds: number): number {
  const minute = Math.floor(Math.max(0, elapsedSeconds) / 60);
  if (minute >= WAVE_TIMELINE.length) {
    return WAVE_TIMELINE[WAVE_TIMELINE.length - 1].spawnsPerSecond;
  }
  return WAVE_TIMELINE[minute].spawnsPerSecond;
}
