import Phaser from 'phaser';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/player';
import { WEAPONS } from '../data/weapons';
import type { DamageNumberSystem } from './DamageNumberSystem';
import type { EnemyEntity, EnemySystem } from './EnemySystem';
import type { PlayerState } from './PlayerState';

interface ProjectileEntity {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  pierceLeft: number;
  lifetime: number;
  hitIds: Set<number>;
  sprite: Phaser.GameObjects.Image;
}

const MAX_PROJECTILES = 200;
const PROJECTILE_LIFETIME = 2.4;
const TARGET_SEARCH_RADIUS = 720;

export class WeaponSystem {
  private readonly pool: ProjectileEntity[] = [];
  private readonly activeList: ProjectileEntity[] = [];
  private readonly queryBuffer: EnemyEntity[] = [];
  private codeBracketsTimer = 0;

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const sprite = scene.add.image(-9999, -9999, 'proj_code_brackets');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(15);
      this.pool.push({
        active: false,
        x: -9999,
        y: -9999,
        vx: 0,
        vy: 0,
        radius: 11,
        damage: 10,
        isCrit: false,
        pierceLeft: 0,
        lifetime: 0,
        hitIds: new Set<number>(),
        sprite,
      });
    }
  }

  private getFreeProjectile(): ProjectileEntity | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) {
        return this.pool[i];
      }
    }
    return null;
  }

  private deactivate(proj: ProjectileEntity, indexInActive: number): void {
    proj.active = false;
    proj.hitIds.clear();
    proj.sprite.setVisible(false);
    proj.sprite.setActive(false);

    const last = this.activeList.length - 1;
    if (indexInActive !== last) {
      this.activeList[indexInActive] = this.activeList[last];
    }
    this.activeList.pop();
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    playerState: PlayerState,
    enemySystem: EnemySystem,
    damageNumbers: DamageNumberSystem,
    onEnemyKilled: (enemy: EnemyEntity) => void
  ): void {
    // 1. Auto-fire Code Brackets
    const cbLevel = playerState.weapons.code_brackets ?? 0;
    if (cbLevel > 0) {
      this.codeBracketsTimer -= dt;
      if (this.codeBracketsTimer <= 0) {
        const target = enemySystem.findNearest(playerX, playerY, TARGET_SEARCH_RADIUS);
        if (target) {
          const stats = WEAPONS.code_brackets.levels[cbLevel - 1];
          const cd = stats.cooldown * playerState.cooldownMultiplier;
          this.codeBracketsTimer = cd;
          this.fireCodeBrackets(playerX, playerY, target.x, target.y, playerState, cbLevel);
        } else {
          // Check again shortly once an enemy enters range
          this.codeBracketsTimer = 0.08;
        }
      }
    }

    // 2. Move projectiles and test hits via spatial hash
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const p = this.activeList[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.lifetime -= dt;

      if (
        p.lifetime <= 0 ||
        p.x < -64 ||
        p.x > ARENA_WIDTH + 64 ||
        p.y < -64 ||
        p.y > ARENA_HEIGHT + 64
      ) {
        this.deactivate(p, i);
        continue;
      }

      p.sprite.setPosition(p.x, p.y);

      const hits = enemySystem.queryRadius(p.x, p.y, p.radius, this.queryBuffer);
      let consumed = false;
      for (let h = 0; h < hits.length; h++) {
        const enemy = hits[h];
        if (!enemy.active || p.hitIds.has(enemy.id)) continue;

        p.hitIds.add(enemy.id);
        damageNumbers.spawn(enemy.x, enemy.y - enemy.radius, p.damage, p.isCrit);
        enemySystem.damageEnemy(enemy, p.damage, onEnemyKilled);

        if (p.pierceLeft > 0) {
          p.pierceLeft -= 1;
        } else {
          consumed = true;
          break;
        }
      }

      if (consumed) {
        this.deactivate(p, i);
      }
    }
  }

  private fireCodeBrackets(
    px: number,
    py: number,
    tx: number,
    ty: number,
    playerState: PlayerState,
    level: number
  ): void {
    const stats = WEAPONS.code_brackets.levels[level - 1];
    const baseAngle = Math.atan2(ty - py, tx - px);
    const count = stats.projectiles;
    const spreadStep = 0.16; // ~9 degrees between multi-projectiles
    const speed = stats.speed * playerState.projectileSpeedMultiplier;
    const areaScale = playerState.areaMultiplier;

    for (let i = 0; i < count; i++) {
      const proj = this.getFreeProjectile();
      if (!proj) break;

      const offset = (i - (count - 1) * 0.5) * spreadStep;
      const angle = baseAngle + offset;
      const isCrit = Math.random() < playerState.critChance;
      const dmg = Math.round(
        stats.damage * playerState.damageMultiplier * (isCrit ? playerState.critMultiplier : 1)
      );

      proj.active = true;
      proj.x = px;
      proj.y = py;
      proj.vx = Math.cos(angle) * speed;
      proj.vy = Math.sin(angle) * speed;
      proj.radius = stats.radius * areaScale;
      proj.damage = dmg;
      proj.isCrit = isCrit;
      proj.pierceLeft = stats.pierce;
      proj.lifetime = PROJECTILE_LIFETIME;
      proj.hitIds.clear();

      proj.sprite.setPosition(px, py);
      proj.sprite.setRotation(angle);
      proj.sprite.setScale(areaScale);
      proj.sprite.setVisible(true);
      proj.sprite.setActive(true);

      this.activeList.push(proj);
    }
  }
}
