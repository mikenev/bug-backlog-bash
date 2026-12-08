import { MAX_PASSIVES, MAX_WEAPONS, PLAYER_BASE_STATS, xpForNextLevel } from '../data/player';
import { PASSIVES, PASSIVE_LIST, type PassiveId } from '../data/passives';
import {
  COFFEE_BUFF_COOLDOWN_MULT,
  COFFEE_BUFF_DURATION,
  COFFEE_BUFF_SPEED_MULT,
} from '../data/pickups';
import { EVOLUTIONS, MVP_WEAPON_LIST, WEAPONS, type EvolutionDef, type WeaponId } from '../data/weapons';

export interface UpgradeChoice {
  kind: 'weapon' | 'passive' | 'heal' | 'evolution';
  id: string;
  title: string;
  subtitle: string;
  description: string;
  accentColor: number;
  iconKey?: string;
  currentLevel: number;
  nextLevel: number;
  isGold?: boolean;
}

export class PlayerState {
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  invulnTimer: number;
  kills: number;
  godMode: boolean;

  // Timed effects
  coffeeBuffTimer = 0;
  slowTimer = 0;

  weapons: Partial<Record<WeaponId, number>>;
  passives: Partial<Record<PassiveId, number>>;
  evolutions: Partial<Record<WeaponId, boolean>>;

  // Extra fallback bonuses if all slots are maxed
  bonusDamagePct = 0;
  bonusMoveSpeedPct = 0;
  bonusMaxHp = 0;

  constructor(startingWeapon: WeaponId = 'code_brackets') {
    this.maxHp = PLAYER_BASE_STATS.maxHp;
    this.hp = this.maxHp;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = xpForNextLevel(1);
    this.pendingLevelUps = 0;
    this.invulnTimer = 0;
    this.kills = 0;
    this.godMode = false;
    this.weapons = { [startingWeapon]: 1 };
    this.passives = {};
    this.evolutions = {};
  }

  isEvolved(wid: WeaponId): boolean {
    return Boolean(this.evolutions[wid]);
  }

  getAvailableEvolutions(): EvolutionDef[] {
    const eligible: EvolutionDef[] = [];
    for (const wid of MVP_WEAPON_LIST) {
      if (this.evolutions[wid]) continue;
      const weaponLv = this.weapons[wid] ?? 0;
      if (weaponLv < WEAPONS[wid].maxLevel) continue;
      const evo = EVOLUTIONS[wid];
      const passiveLv = this.passives[evo.pairedPassiveId] ?? 0;
      if (passiveLv >= evo.minPassiveLevel) {
        eligible.push(evo);
      }
    }
    return eligible;
  }

  get moveSpeed(): number {
    const coffeeLv = this.passives.coffee_mug ?? 0;
    let speed = PLAYER_BASE_STATS.moveSpeed * (1 + coffeeLv * 0.1 + this.bonusMoveSpeedPct);
    if (this.coffeeBuffTimer > 0) {
      speed *= COFFEE_BUFF_SPEED_MULT;
    }
    if (this.slowTimer > 0) {
      speed *= 0.7; // Memory Leak puddle slows player 30%
    }
    return speed;
  }

  get areaMultiplier(): number {
    const monitorLv = this.passives.second_monitor ?? 0;
    return PLAYER_BASE_STATS.areaMultiplier * (1 + monitorLv * 0.12);
  }

  get damageMultiplier(): number {
    const hpLv = this.passives.headphones ?? 0;
    return PLAYER_BASE_STATS.damageMultiplier * (1 + hpLv * 0.1 + this.bonusDamagePct);
  }

  get cooldownMultiplier(): number {
    const standupLv = this.passives.standup_notes ?? 0;
    let raw = PLAYER_BASE_STATS.cooldownMultiplier * (1 - standupLv * 0.08);
    if (this.coffeeBuffTimer > 0) {
      raw *= COFFEE_BUFF_COOLDOWN_MULT;
    }
    return Math.max(PLAYER_BASE_STATS.cooldownFloor, raw);
  }

  get xpGainMultiplier(): number {
    const covLv = this.passives.test_coverage ?? 0;
    return 1 + covLv * 0.08;
  }

  get armor(): number {
    const duckLv = this.passives.rubber_duck ?? 0;
    return PLAYER_BASE_STATS.armor + duckLv * 1;
  }

  get healthRegen(): number {
    const drinkLv = this.passives.energy_drink ?? 0;
    return PLAYER_BASE_STATS.healthRegen + drinkLv * 0.5;
  }

  get pickupRadius(): number {
    return PLAYER_BASE_STATS.pickupRadius;
  }

  get projectileSpeedMultiplier(): number {
    return PLAYER_BASE_STATS.projectileSpeedMultiplier;
  }

  get critChance(): number {
    return PLAYER_BASE_STATS.critChance;
  }

  get critMultiplier(): number {
    return PLAYER_BASE_STATS.critMultiplier;
  }

  applyCoffeeBuff(): void {
    this.coffeeBuffTimer = COFFEE_BUFF_DURATION;
  }

  applySlow(duration = 2.0): void {
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  tickTimers(dt: number): void {
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.coffeeBuffTimer > 0) {
      this.coffeeBuffTimer = Math.max(0, this.coffeeBuffTimer - dt);
    }
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dt);
    }
    this.regen(dt);
  }

  addXp(rawAmount: number, applyMultiplier = true): number {
    const gained = applyMultiplier ? rawAmount * this.xpGainMultiplier : rawAmount;
    this.xp += gained;
    let leveled = 0;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = xpForNextLevel(this.level);
      this.pendingLevelUps += 1;
      leveled += 1;
    }
    return leveled;
  }

  takeDamage(rawDamage: number): boolean {
    if (this.godMode || this.invulnTimer > 0 || this.hp <= 0) {
      return false;
    }
    const reduced = Math.max(1, Math.round(rawDamage - this.armor));
    this.hp = Math.max(0, this.hp - reduced);
    this.invulnTimer = PLAYER_BASE_STATS.hitInvulnerability;
    return true;
  }

  regen(dt: number): void {
    const rate = this.healthRegen;
    if (rate > 0 && this.hp > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + rate * dt);
    }
  }

  applyHotfixChest(): string {
    const candidates: Array<{ kind: 'weapon'; id: WeaponId } | { kind: 'passive'; id: PassiveId }> = [];

    for (const wid of Object.keys(this.weapons) as WeaponId[]) {
      const lv = this.weapons[wid] ?? 0;
      if (lv > 0 && lv < WEAPONS[wid].maxLevel) {
        candidates.push({ kind: 'weapon', id: wid });
      }
    }
    for (const pid of Object.keys(this.passives) as PassiveId[]) {
      const lv = this.passives[pid] ?? 0;
      if (lv > 0 && lv < PASSIVES[pid].maxLevel) {
        candidates.push({ kind: 'passive', id: pid });
      }
    }

    if (candidates.length === 0) {
      this.hp = Math.min(this.maxHp, this.hp + 30);
      return 'HOTFIX CHEST: Restored 30 HP';
    }

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (pick.kind === 'weapon') {
      const nextLv = (this.weapons[pick.id] ?? 0) + 1;
      this.weapons[pick.id] = nextLv;
      return `HOTFIX CHEST: ${WEAPONS[pick.id].name} -> Lv ${nextLv}`;
    } else {
      const nextLv = (this.passives[pick.id] ?? 0) + 1;
      this.passives[pick.id] = nextLv;
      return `HOTFIX CHEST: ${PASSIVES[pick.id].name} -> Lv ${nextLv}`;
    }
  }

  applyChoice(choice: UpgradeChoice): void {
    if (choice.kind === 'evolution') {
      const wid = choice.id as WeaponId;
      this.evolutions[wid] = true;
    } else if (choice.kind === 'weapon') {
      const wid = choice.id as WeaponId;
      const cur = this.weapons[wid] ?? 0;
      const maxLv = WEAPONS[wid].maxLevel;
      this.weapons[wid] = Math.min(maxLv, cur + 1);
    } else if (choice.kind === 'passive') {
      const pid = choice.id as PassiveId;
      const cur = this.passives[pid] ?? 0;
      const maxLv = PASSIVES[pid].maxLevel;
      this.passives[pid] = Math.min(maxLv, cur + 1);
    } else if (choice.kind === 'heal') {
      if (choice.id === 'hotfix_heal') {
        this.maxHp += 15;
        this.bonusMaxHp += 15;
        this.hp = Math.min(this.maxHp, this.hp + 30);
      } else if (choice.id === 'overclock_dmg') {
        this.bonusDamagePct += 0.08;
      } else {
        this.bonusMoveSpeedPct += 0.06;
      }
    }
  }

  private formatWeaponNextDesc(wid: WeaponId, nextLv: number): string {
    const stats = WEAPONS[wid].levels[nextLv - 1];
    if (wid === 'code_brackets') {
      return `DMG ${stats.damage} | CD ${stats.cooldown}s | Proj ${stats.projectiles} | Pierce ${stats.pierce}`;
    }
    if (wid === 'palette_swirl') {
      return `Orbs ${stats.projectiles} | DMG ${stats.damage} | Orbit ${stats.radius}px`;
    }
    return `DMG ${stats.damage} | CD ${stats.cooldown}s | Radius ${stats.radius}px | KB ${stats.knockback ?? 40}px`;
  }

  rollUpgradeChoices(count = 3): UpgradeChoice[] {
    const pool: UpgradeChoice[] = [];
    const newItemPool: UpgradeChoice[] = [];

    const ownedWeapons = Object.keys(this.weapons) as WeaponId[];
    const hasWeaponRoom = ownedWeapons.length < MAX_WEAPONS;

    for (const wid of MVP_WEAPON_LIST) {
      const def = WEAPONS[wid];
      const curLv = this.weapons[wid] ?? 0;
      if (curLv >= def.maxLevel) continue;
      if (curLv === 0 && !hasWeaponRoom) continue;

      const nextLv = curLv + 1;
      const choice: UpgradeChoice = {
        kind: 'weapon',
        id: wid,
        title: def.name,
        subtitle: curLv === 0 ? 'NEW Weapon (Lv 1)' : `Weapon Lv ${curLv} -> Lv ${nextLv}`,
        description: this.formatWeaponNextDesc(wid, nextLv),
        accentColor: def.accentColor,
        iconKey: def.iconKey,
        currentLevel: curLv,
        nextLevel: nextLv,
      };
      pool.push(choice);
      if (curLv === 0) {
        newItemPool.push(choice);
      }
    }

    const ownedPassives = Object.keys(this.passives) as PassiveId[];
    const hasPassiveRoom = ownedPassives.length < MAX_PASSIVES;

    for (const pid of PASSIVE_LIST) {
      const def = PASSIVES[pid];
      const curLv = this.passives[pid] ?? 0;
      if (curLv >= def.maxLevel) continue;
      if (curLv === 0 && !hasPassiveRoom) continue;

      const choice: UpgradeChoice = {
        kind: 'passive',
        id: pid,
        title: def.name,
        subtitle: curLv === 0 ? 'NEW Passive (Lv 1)' : `Passive Lv ${curLv} -> Lv ${curLv + 1}`,
        description: `${def.perLevelLabel}. ${def.description}`,
        accentColor: def.accentColor,
        iconKey: def.iconKey,
        currentLevel: curLv,
        nextLevel: curLv + 1,
      };
      pool.push(choice);
      if (curLv === 0) {
        newItemPool.push(choice);
      }
    }

    const picked: UpgradeChoice[] = [];
    const pickedIds = new Set<string>();

    // Per DESIGN.md: if there is room, guarantee one slot is a new weapon or passive until slots fill
    if ((hasWeaponRoom || hasPassiveRoom) && newItemPool.length > 0) {
      const idx = Math.floor(Math.random() * newItemPool.length);
      const first = newItemPool[idx];
      picked.push(first);
      pickedIds.add(first.id);
    }

    // Shuffle remaining pool
    const remaining = pool.filter((c) => !pickedIds.has(c.id));
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = remaining[i];
      remaining[i] = remaining[j];
      remaining[j] = tmp;
    }

    for (const item of remaining) {
      if (picked.length >= count) break;
      picked.push(item);
      pickedIds.add(item.id);
    }

    // Fallback stat boosts if everything is maxed
    const fallbacks: UpgradeChoice[] = [
      {
        kind: 'heal',
        id: 'hotfix_heal',
        title: 'Hotfix Patch',
        subtitle: 'Stat Boost',
        description: '+15 Max HP and restore 30 HP.',
        accentColor: 0x6ef7b2,
        currentLevel: 0,
        nextLevel: 1,
      },
      {
        kind: 'heal',
        id: 'overclock_dmg',
        title: 'Overclocked Build',
        subtitle: 'Stat Boost',
        description: '+8% all weapon damage.',
        accentColor: 0xff7b89,
        currentLevel: 0,
        nextLevel: 1,
      },
      {
        kind: 'heal',
        id: 'sprint_boost',
        title: 'Sprint Velocity',
        subtitle: 'Stat Boost',
        description: '+6% Director move speed.',
        accentColor: 0xe6a15c,
        currentLevel: 0,
        nextLevel: 1,
      },
    ];

    for (const fb of fallbacks) {
      if (picked.length >= count) break;
      if (!pickedIds.has(fb.id)) {
        picked.push(fb);
        pickedIds.add(fb.id);
      }
    }

    // Per DESIGN.md: Evolution offered as a gold fourth card once weapon Lv5 + paired passive Lv3+
    const availableEvos = this.getAvailableEvolutions();
    if (availableEvos.length > 0) {
      const evo = availableEvos[Math.floor(Math.random() * availableEvos.length)];
      picked.push({
        kind: 'evolution',
        id: evo.weaponId,
        title: evo.name,
        subtitle: 'SHIPPED EVOLUTION',
        description: evo.description,
        accentColor: evo.accentColor,
        iconKey: evo.iconKey,
        currentLevel: 5,
        nextLevel: 6,
        isGold: true,
      });
    }

    return picked;
  }
}
