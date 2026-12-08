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

interface PaintOrbEntity {
  sprite: Phaser.GameObjects.Image;
  hitCooldowns: Map<number, number>;
}

interface SoundwaveRing {
  active: boolean;
  x: number;
  y: number;
  currentRadius: number;
  maxRadius: number;
  elapsed: number;
  duration: number;
  damage: number;
  knockback: number;
  hitIds: Set<number>;
}

const MAX_PROJECTILES = 200;
const PROJECTILE_LIFETIME = 2.4;
const TARGET_SEARCH_RADIUS = 720;
const MAX_PAINT_ORBS = 5;
const ORB_BASE_HIT_RADIUS = 13;
const PAINT_COLORS = [0xff5ca8, 0x56d8ff, 0xffe156, 0x6bff8b, 0xff8c52];
const MAX_PULSE_RINGS = 8;
const PULSE_EXPAND_DURATION = 0.34;

export class WeaponSystem {
  private readonly pool: ProjectileEntity[] = [];
  private readonly activeList: ProjectileEntity[] = [];
  private readonly queryBuffer: EnemyEntity[] = [];

  private codeBracketsTimer = 0;

  // Palette Swirl state
  private readonly paintOrbs: PaintOrbEntity[] = [];
  private orbitAngle = 0;
  private clock = 0;

  // Soundwave Pulse state
  private soundwaveTimer = 0.4;
  private readonly pulseRings: SoundwaveRing[] = [];
  private readonly pulseGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    // Code Brackets projectile pool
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

    // Palette Swirl orb pool
    for (let i = 0; i < MAX_PAINT_ORBS; i++) {
      const sprite = scene.add.image(-9999, -9999, 'proj_paint_orb');
      sprite.setTint(PAINT_COLORS[i % PAINT_COLORS.length]);
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(16);
      this.paintOrbs.push({
        sprite,
        hitCooldowns: new Map<number, number>(),
      });
    }

    // Soundwave Pulse ring pool & graphics layer
    this.pulseGraphics = scene.add.graphics().setDepth(14);
    for (let i = 0; i < MAX_PULSE_RINGS; i++) {
      this.pulseRings.push({
        active: false,
        x: 0,
        y: 0,
        currentRadius: 0,
        maxRadius: 120,
        elapsed: 0,
        duration: PULSE_EXPAND_DURATION,
        damage: 12,
        knockback: 40,
        hitIds: new Set<number>(),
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

  private rollDamage(baseDamage: number, playerState: PlayerState): { damage: number; isCrit: boolean } {
    const isCrit = Math.random() < playerState.critChance;
    const damage = Math.round(
      baseDamage * playerState.damageMultiplier * (isCrit ? playerState.critMultiplier : 1)
    );
    return { damage, isCrit };
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    playerState: PlayerState,
    enemySystem: EnemySystem,
    damageNumbers: DamageNumberSystem,
    onEnemyKilled: (enemy: EnemyEntity) => void,
    onBossHit?: () => void
  ): void {
    this.clock += dt;

    // 1. Code Brackets
    this.updateCodeBrackets(
      dt,
      playerX,
      playerY,
      playerState,
      enemySystem,
      damageNumbers,
      onEnemyKilled,
      onBossHit
    );

    // 2. Palette Swirl
    this.updatePaletteSwirl(
      dt,
      playerX,
      playerY,
      playerState,
      enemySystem,
      damageNumbers,
      onEnemyKilled,
      onBossHit
    );

    // 3. Soundwave Pulse
    this.updateSoundwavePulse(
      dt,
      playerX,
      playerY,
      playerState,
      enemySystem,
      damageNumbers,
      onEnemyKilled,
      onBossHit
    );
  }

  private updateCodeBrackets(
    dt: number,
    playerX: number,
    playerY: number,
    playerState: PlayerState,
    enemySystem: EnemySystem,
    damageNumbers: DamageNumberSystem,
    onEnemyKilled: (enemy: EnemyEntity) => void,
    onBossHit?: () => void
  ): void {
    const cbLevel = playerState.weapons.code_brackets ?? 0;
    if (cbLevel > 0) {
      this.codeBracketsTimer -= dt;
      if (this.codeBracketsTimer <= 0) {
        const target = enemySystem.findNearest(playerX, playerY, TARGET_SEARCH_RADIUS);
        if (target) {
          const stats = WEAPONS.code_brackets.levels[cbLevel - 1];
          this.codeBracketsTimer = stats.cooldown * playerState.cooldownMultiplier;
          this.fireCodeBrackets(playerX, playerY, target.x, target.y, playerState, cbLevel);
        } else {
          this.codeBracketsTimer = 0.08;
        }
      }
    }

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
        if (enemy.isBoss) onBossHit?.();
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
    const spreadStep = 0.16;
    const speed = stats.speed * playerState.projectileSpeedMultiplier;
    const areaScale = playerState.areaMultiplier;

    for (let i = 0; i < count; i++) {
      const proj = this.getFreeProjectile();
      if (!proj) break;

      const offset = (i - (count - 1) * 0.5) * spreadStep;
      const angle = baseAngle + offset;
      const { damage, isCrit } = this.rollDamage(stats.damage, playerState);

      proj.active = true;
      proj.x = px;
      proj.y = py;
      proj.vx = Math.cos(angle) * speed;
      proj.vy = Math.sin(angle) * speed;
      proj.radius = stats.radius * areaScale;
      proj.damage = damage;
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

  private updatePaletteSwirl(
    dt: number,
    playerX: number,
    playerY: number,
    playerState: PlayerState,
    enemySystem: EnemySystem,
    damageNumbers: DamageNumberSystem,
    onEnemyKilled: (enemy: EnemyEntity) => void,
    onBossHit?: () => void
  ): void {
    const psLevel = playerState.weapons.palette_swirl ?? 0;
    if (psLevel <= 0) {
      for (let i = 0; i < this.paintOrbs.length; i++) {
        this.paintOrbs[i].sprite.setVisible(false);
      }
      return;
    }

    const stats = WEAPONS.palette_swirl.levels[psLevel - 1];
    const orbCount = Math.min(MAX_PAINT_ORBS, stats.projectiles);
    const areaScale = playerState.areaMultiplier;
    const orbitRadius = stats.radius * areaScale;
    const hitRadius = ORB_BASE_HIT_RADIUS * areaScale;
    const perOrbCooldown = stats.cooldown * playerState.cooldownMultiplier;

    this.orbitAngle += stats.speed * playerState.projectileSpeedMultiplier * dt;

    for (let i = 0; i < this.paintOrbs.length; i++) {
      const orb = this.paintOrbs[i];
      if (i >= orbCount) {
        orb.sprite.setVisible(false);
        continue;
      }

      const angle = this.orbitAngle + (i * Math.PI * 2) / orbCount;
      const ox = playerX + Math.cos(angle) * orbitRadius;
      const oy = playerY + Math.sin(angle) * orbitRadius;

      orb.sprite.setPosition(ox, oy);
      orb.sprite.setScale(areaScale);
      orb.sprite.setVisible(true);
      orb.sprite.setActive(true);

      // Periodically prune expired cooldown entries if map grows
      if (orb.hitCooldowns.size > 48) {
        for (const [eid, readyAt] of orb.hitCooldowns.entries()) {
          if (readyAt <= this.clock) {
            orb.hitCooldowns.delete(eid);
          }
        }
      }

      const hits = enemySystem.queryRadius(ox, oy, hitRadius, this.queryBuffer);
      for (let h = 0; h < hits.length; h++) {
        const enemy = hits[h];
        if (!enemy.active) continue;

        const readyAt = orb.hitCooldowns.get(enemy.id) ?? 0;
        if (this.clock < readyAt) continue;

        orb.hitCooldowns.set(enemy.id, this.clock + perOrbCooldown);
        const { damage, isCrit } = this.rollDamage(stats.damage, playerState);
        damageNumbers.spawn(enemy.x, enemy.y - enemy.radius, damage, isCrit);
        if (enemy.isBoss) onBossHit?.();
        enemySystem.damageEnemy(enemy, damage, onEnemyKilled);
      }
    }
  }

  private updateSoundwavePulse(
    dt: number,
    playerX: number,
    playerY: number,
    playerState: PlayerState,
    enemySystem: EnemySystem,
    damageNumbers: DamageNumberSystem,
    onEnemyKilled: (enemy: EnemyEntity) => void,
    onBossHit?: () => void
  ): void {
    const swLevel = playerState.weapons.soundwave_pulse ?? 0;
    if (swLevel > 0) {
      this.soundwaveTimer -= dt;
      if (this.soundwaveTimer <= 0) {
        const stats = WEAPONS.soundwave_pulse.levels[swLevel - 1];
        this.soundwaveTimer = stats.cooldown * playerState.cooldownMultiplier;
        this.spawnPulseRing(
          playerX,
          playerY,
          stats.radius * playerState.areaMultiplier,
          stats.damage,
          stats.knockback ?? 40
        );
      }
    }

    this.pulseGraphics.clear();
    for (let i = 0; i < this.pulseRings.length; i++) {
      const ring = this.pulseRings[i];
      if (!ring.active) continue;

      ring.elapsed += dt;
      const progress = Math.min(1, ring.elapsed / ring.duration);
      ring.currentRadius = 16 + (ring.maxRadius - 16) * progress;

      // Damage and knock back enemies caught inside the expanding ring
      const hits = enemySystem.queryRadius(ring.x, ring.y, ring.currentRadius, this.queryBuffer);
      for (let h = 0; h < hits.length; h++) {
        const enemy = hits[h];
        if (!enemy.active || ring.hitIds.has(enemy.id)) continue;

        ring.hitIds.add(enemy.id);
        const { damage, isCrit } = this.rollDamage(ring.damage, playerState);
        damageNumbers.spawn(enemy.x, enemy.y - enemy.radius, damage, isCrit);
        if (enemy.isBoss) onBossHit?.();

        const kbMult = enemy.isBoss ? 0.25 : 1.0;
        enemySystem.applyKnockback(enemy, ring.x, ring.y, ring.knockback * kbMult);
        enemySystem.damageEnemy(enemy, damage, onEnemyKilled);
      }

      // Draw expanding acoustic ring
      const alpha = Math.max(0, 1 - progress);
      this.pulseGraphics.lineStyle(4 * (1 - progress * 0.4), 0x5cc8ff, alpha * 0.9);
      this.pulseGraphics.strokeCircle(ring.x, ring.y, ring.currentRadius);
      this.pulseGraphics.lineStyle(2, 0xb8ebff, alpha * 0.55);
      this.pulseGraphics.strokeCircle(ring.x, ring.y, Math.max(4, ring.currentRadius - 8));

      if (progress >= 1) {
        ring.active = false;
        ring.hitIds.clear();
      }
    }
  }

  private spawnPulseRing(
    x: number,
    y: number,
    maxRadius: number,
    damage: number,
    knockback: number
  ): void {
    for (let i = 0; i < this.pulseRings.length; i++) {
      const ring = this.pulseRings[i];
      if (!ring.active) {
        ring.active = true;
        ring.x = x;
        ring.y = y;
        ring.currentRadius = 16;
        ring.maxRadius = maxRadius;
        ring.elapsed = 0;
        ring.duration = PULSE_EXPAND_DURATION;
        ring.damage = damage;
        ring.knockback = knockback;
        ring.hitIds.clear();
        return;
      }
    }
  }
}
