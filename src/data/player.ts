export interface PlayerBaseStats {
  maxHp: number;
  moveSpeed: number;
  pickupRadius: number;
  damageMultiplier: number;
  cooldownMultiplier: number;
  cooldownFloor: number;
  areaMultiplier: number;
  projectileSpeedMultiplier: number;
  armor: number;
  healthRegen: number;
  critChance: number;
  critMultiplier: number;
  hitInvulnerability: number;
  hitboxRadius: number;
}

export const ARENA_WIDTH = 4000;
export const ARENA_HEIGHT = 4000;
export const MAX_WEAPONS = 4;
export const MAX_PASSIVES = 4;
export const RUN_DURATION_SECONDS = 480; // 8:00

export const PLAYER_BASE_STATS: PlayerBaseStats = {
  maxHp: 100,
  moveSpeed: 180,
  pickupRadius: 70,
  damageMultiplier: 1.0,
  cooldownMultiplier: 1.0,
  cooldownFloor: 0.4,
  areaMultiplier: 1.0,
  projectileSpeedMultiplier: 1.0,
  armor: 0,
  healthRegen: 0,
  critChance: 0.05,
  critMultiplier: 2.0,
  hitInvulnerability: 0.5,
  hitboxRadius: 14,
};

/**
 * XP required to advance from level L to L+1.
 * Formula from DESIGN.md: round(5 + 4 * L + 0.5 * L * L)
 * L1->2 = 10, L5->6 = 38, L10->11 = 95, L15->16 = 173
 */
export function xpForNextLevel(level: number): number {
  return Math.round(5 + 4 * level + 0.5 * level * level);
}
