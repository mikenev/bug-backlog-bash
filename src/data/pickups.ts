export type StudioPickupKind = 'rubber_duck' | 'coffee' | 'commit';
export type SpecialPickupKind = StudioPickupKind | 'hotfix_chest';

export interface StudioPickupDef {
  id: SpecialPickupKind;
  name: string;
  description: string;
  textureKey: string;
  accentColor: number;
}

export const STUDIO_PICKUP_DROP_CHANCE = 1 / 40; // ~1 per 40 kills per DESIGN.md
export const COFFEE_BUFF_DURATION = 8.0; // seconds
export const COFFEE_BUFF_SPEED_MULT = 1.5; // +50% move speed
export const COFFEE_BUFF_COOLDOWN_MULT = 0.7; // -30% cooldowns

export const STUDIO_PICKUPS: Record<SpecialPickupKind, StudioPickupDef> = {
  rubber_duck: {
    id: 'rubber_duck',
    name: 'Rubber Duck',
    description: 'Clears all non-boss bugs on screen!',
    textureKey: 'pickup_rubber_duck',
    accentColor: 0xffd24c,
  },
  coffee: {
    id: 'coffee',
    name: 'Studio Coffee',
    description: '+50% speed & -30% cooldowns for 8s!',
    textureKey: 'pickup_coffee',
    accentColor: 0xe6a15c,
  },
  commit: {
    id: 'commit',
    name: 'Git Commit',
    description: 'Pulls all log lines on the map!',
    textureKey: 'pickup_commit',
    accentColor: 0x5cc8ff,
  },
  hotfix_chest: {
    id: 'hotfix_chest',
    name: 'Hotfix Chest',
    description: 'Random weapon or passive +1 level!',
    textureKey: 'pickup_hotfix_chest',
    accentColor: 0xffd54a,
  },
};

export const STUDIO_PICKUP_POOL: StudioPickupKind[] = ['rubber_duck', 'coffee', 'commit'];
