import Phaser from 'phaser';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/player';
import { WEAPONS } from '../data/weapons';
import { audioSystem } from './AudioSystem';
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
  color: number;
  hitCooldowns: Map<number, number>;
}

interface PaintTrailEntity {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  damage: number;
  sprite: Phaser.GameObjects.Image;
  hitCooldowns: Map<number, number>;
}

interface OrbitBracketEntity {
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
  stunDuration: number;
  isGold: boolean;
  hitIds: Set<number>;
}

const MAX_PROJECTILES = 200;
const PROJECTILE_LIFETIME = 2.4;
const TARGET_SEARCH_RADIUS = 720;
const MAX_PAINT_ORBS = 5;
const ORB_BASE_HIT_RADIUS = 13;
const PAINT_COLORS = [0xff5ca8, 0x56d8ff, 0xffe156, 0x6bff8b, 0xff8c52];
const MAX_PAINT_TRAILS = 48;
const PAINT_TRAIL_DURATION = 2.0;
const PAINT_TRAIL_TICK = 0.4;
const MAX_ORBIT_BRACKETS = 4;
const MAX_PULSE_RINGS = 10;
const PULSE_EXPAND_DURATION = 0.34;

export class WeaponSystem {
  private readonly pool: ProjectileEntity[] = [];
  private readonly activeList: ProjectileEntity[] = [];
  private readonly queryBuffer: EnemyEntity[] = [];

  private codeBracketsTimer = 0;

  // Recursive Refactor (Code Brackets evolution) orbiting ring
  private readonly orbitBrackets: OrbitBracketEntity[] = [];
  private bracketOrbitAngle = 0;

  // Palette Swirl state + Masterpiece paint trails
  private readonly paintOrbs: PaintOrbEntity[] = [];
  private readonly paintTrails: PaintTrailEntity[] = [];
  private paintTrailDropTimer = 0;
  private orbitAngle = 0;
  private clock = 0;

  // Soundwave Pulse state + Drop the Beat double beat
  private soundwaveTimer = 0.4;
  private secondBeatTimer = -1;
  private secondBeatRadius = 0;
  private secondBeatDamage = 0;
  private secondBeatKnockback = 0;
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

    // Recursive Refactor orbiting brackets
    for (let i = 0; i < MAX_ORBIT_BRACKETS; i++) {
      const sprite = scene.add.image(-9999, -9999, 'proj_code_brackets');
      sprite.setTint(0xffdf6b);
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(16);
      this.orbitBrackets.push({
        sprite,
        hitCooldowns: new Map<number, number>(),
      });
    }

    // Palette Swirl orb pool
    for (let i = 0; i < MAX_PAINT_ORBS; i++) {
      const color = PAINT_COLORS[i % PAINT_COLORS.length];
      const sprite = scene.add.image(-9999, -9999, 'proj_paint_orb');
      sprite.setTint(color);
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(16);
      this.paintOrbs.push({
        sprite,
        color,
        hitCooldowns: new Map<number, number>(),
      });
    }

    // Masterpiece paint trail pool
    for (let i = 0; i < MAX_PAINT_TRAILS; i++) {
      const sprite = scene.add.image(-9999, -9999, 'proj_paint_trail');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(5);
      this.paintTrails.push({
        active: false,
        x: -9999,
        y: -9999,
        radius: 18,
        life: 0,
        maxLife: PAINT_TRAIL_DURATION,
        damage: 10,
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
        stunDuration: 0,
        isGold: false,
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
    const cbEvolved = playerState.isEvolved('code_brackets');
    if (cbLevel > 0) {
      this.codeBracketsTimer -= dt;
      if (this.codeBracketsTimer <= 0) {
        const target = enemySystem.findNearest(playerX, playerY, TARGET_SEARCH_RADIUS);
        if (target) {
          const stats = WEAPONS.code_brackets.levels[cbLevel - 1];
          this.codeBracketsTimer = stats.cooldown * playerState.cooldownMultiplier;
          this.fireCodeBrackets(playerX, playerY, target.x, target.y, playerState, cbLevel, cbEvolved);
          audioSystem.playShoot();
        } else {
          this.codeBracketsTimer = 0.08;
        }
      }
    }

    // Recursive Refactor evolution: 4 orbiting brackets around the Director
    if (cbLevel > 0 && cbEvolved) {
      const stats = WEAPONS.code_brackets.levels[cbLevel - 1];
      const areaScale = playerState.areaMultiplier;
      const orbitR = 64 * areaScale;
      const hitR = 15 * areaScale;
      const hitCd = 0.35 * playerState.cooldownMultiplier;
      this.bracketOrbitAngle -= 3.2 * playerState.projectileSpeedMultiplier * dt;

      for (let i = 0; i < this.orbitBrackets.length; i++) {
        const ob = this.orbitBrackets[i];
        const ang = this.bracketOrbitAngle + (i * Math.PI * 2) / MAX_ORBIT_BRACKETS;
        const bx = playerX + Math.cos(ang) * orbitR;
        const by = playerY + Math.sin(ang) * orbitR;
        ob.sprite.setPosition(bx, by);
        ob.sprite.setRotation(ang + Math.PI * 0.5);
        ob.sprite.setScale(areaScale * 1.05);
        ob.sprite.setVisible(true);
        ob.sprite.setActive(true);

        if (ob.hitCooldowns.size > 48) {
          for (const [eid, readyAt] of ob.hitCooldowns.entries()) {
            if (readyAt <= this.clock) ob.hitCooldowns.delete(eid);
          }
        }

        const hits = enemySystem.queryRadius(bx, by, hitR, this.queryBuffer);
        for (let h = 0; h < hits.length; h++) {
          const enemy = hits[h];
          if (!enemy.active) continue;
          const readyAt = ob.hitCooldowns.get(enemy.id) ?? 0;
          if (this.clock < readyAt) continue;

          ob.hitCooldowns.set(enemy.id, this.clock + hitCd);
          const { damage, isCrit } = this.rollDamage(stats.damage * 0.85, playerState);
          damageNumbers.spawn(enemy.x, enemy.y - enemy.radius, damage, isCrit);
          if (enemy.isBoss) onBossHit?.();
          audioSystem.playHit();
          enemySystem.damageEnemy(enemy, damage, onEnemyKilled);
        }
      }
    } else {
      for (let i = 0; i < this.orbitBrackets.length; i++) {
        this.orbitBrackets[i].sprite.setVisible(false);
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
        audioSystem.playHit();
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
    level: number,
    evolved: boolean
  ): void {
    const stats = WEAPONS.code_brackets.levels[level - 1];
    const baseAngle = Math.atan2(ty - py, tx - px);
    const count = stats.projectiles;
    const spreadStep = 0.16;
    const speed = stats.speed * playerState.projectileSpeedMultiplier;
    const areaScale = playerState.areaMultiplier;
    const baseDmg = evolved ? stats.damage * 1.2 : stats.damage;

    for (let i = 0; i < count; i++) {
      const proj = this.getFreeProjectile();
      if (!proj) break;

      const offset = (i - (count - 1) * 0.5) * spreadStep;
      const angle = baseAngle + offset;
      const { damage, isCrit } = this.rollDamage(baseDmg, playerState);

      proj.active = true;
      proj.x = px;
      proj.y = py;
      proj.vx = Math.cos(angle) * speed;
      proj.vy = Math.sin(angle) * speed;
      proj.radius = stats.radius * areaScale;
      proj.damage = damage;
      proj.isCrit = isCrit;
      proj.pierceLeft = evolved ? stats.pierce + 1 : stats.pierce;
      proj.lifetime = PROJECTILE_LIFETIME;
      proj.hitIds.clear();

      if (evolved) {
        proj.sprite.setTint(0xffdf6b);
      } else {
        proj.sprite.clearTint();
      }
      proj.sprite.setPosition(px, py);
      proj.sprite.setRotation(angle);
      proj.sprite.setScale(areaScale);
      proj.sprite.setVisible(true);
      proj.sprite.setActive(true);

      this.activeList.push(proj);
    }
  }

  private spawnPaintTrail(x: number, y: number, color: number, radius: number, damage: number): void {
    let slot: PaintTrailEntity | null = null;
    for (let i = 0; i < this.paintTrails.length; i++) {
      if (!this.paintTrails[i].active) {
        slot = this.paintTrails[i];
        break;
      }
    }
    if (!slot) {
      slot = this.paintTrails[0];
      for (let i = 1; i < this.paintTrails.length; i++) {
        if (this.paintTrails[i].life < slot.life) slot = this.paintTrails[i];
      }
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.life = PAINT_TRAIL_DURATION;
    slot.maxLife = PAINT_TRAIL_DURATION;
    slot.damage = damage;
    slot.hitCooldowns.clear();
    slot.sprite.setTint(color);
    slot.sprite.setPosition(x, y);
    slot.sprite.setScale(radius / 16);
    slot.sprite.setAlpha(0.65);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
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
    const psEvolved = playerState.isEvolved('palette_swirl');

    // Update Masterpiece paint trails (even if fading out)
    for (let i = 0; i < this.paintTrails.length; i++) {
      const tr = this.paintTrails[i];
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.hitCooldowns.clear();
        tr.sprite.setVisible(false);
        tr.sprite.setActive(false);
        continue;
      }
      tr.sprite.setAlpha((tr.life / tr.maxLife) * 0.65);

      const hits = enemySystem.queryRadius(tr.x, tr.y, tr.radius, this.queryBuffer);
      for (let h = 0; h < hits.length; h++) {
        const enemy = hits[h];
        if (!enemy.active) continue;
        const readyAt = tr.hitCooldowns.get(enemy.id) ?? 0;
        if (this.clock < readyAt) continue;

        tr.hitCooldowns.set(enemy.id, this.clock + PAINT_TRAIL_TICK);
        const { damage, isCrit } = this.rollDamage(tr.damage, playerState);
        damageNumbers.spawn(enemy.x, enemy.y - enemy.radius, damage, isCrit);
        if (enemy.isBoss) onBossHit?.();
        enemySystem.damageEnemy(enemy, damage, onEnemyKilled);
      }
    }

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

    let dropTrailNow = false;
    if (psEvolved) {
      this.paintTrailDropTimer -= dt;
      if (this.paintTrailDropTimer <= 0) {
        this.paintTrailDropTimer = 0.22;
        dropTrailNow = true;
      }
    }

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

      if (dropTrailNow) {
        this.spawnPaintTrail(ox, oy, orb.color, 18 * areaScale, stats.damage * 0.65);
      }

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
        audioSystem.playHit();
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
    const swEvolved = playerState.isEvolved('soundwave_pulse');

    if (swLevel > 0) {
      this.soundwaveTimer -= dt;
      if (this.soundwaveTimer <= 0) {
        const stats = WEAPONS.soundwave_pulse.levels[swLevel - 1];
        const radius = stats.radius * playerState.areaMultiplier;
        const knockback = stats.knockback ?? 40;
        this.soundwaveTimer = stats.cooldown * playerState.cooldownMultiplier;

        this.spawnPulseRing(
          playerX,
          playerY,
          radius,
          stats.damage,
          knockback,
          swEvolved ? 0.3 : 0,
          swEvolved
        );
        audioSystem.playPulse();

        // Drop the Beat evolution: queue a second follow-up beat 0.22s later
        if (swEvolved) {
          this.secondBeatTimer = 0.22;
          this.secondBeatRadius = radius * 1.1;
          this.secondBeatDamage = stats.damage * 0.9;
          this.secondBeatKnockback = knockback * 1.1;
        }
      }

      if (this.secondBeatTimer > 0) {
        this.secondBeatTimer -= dt;
        if (this.secondBeatTimer <= 0) {
          this.secondBeatTimer = -1;
          this.spawnPulseRing(
            playerX,
            playerY,
            this.secondBeatRadius,
            this.secondBeatDamage,
            this.secondBeatKnockback,
            0.3,
            true
          );
          audioSystem.playPulse();
        }
      }
    }

    this.pulseGraphics.clear();
    for (let i = 0; i < this.pulseRings.length; i++) {
      const ring = this.pulseRings[i];
      if (!ring.active) continue;

      ring.elapsed += dt;
      const progress = Math.min(1, ring.elapsed / ring.duration);
      ring.currentRadius = 16 + (ring.maxRadius - 16) * progress;

      // Damage, knock back, and (if evolved) stun enemies caught inside the expanding ring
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
        if (ring.stunDuration > 0) {
          enemySystem.applyStun(enemy, ring.stunDuration);
        }
        enemySystem.damageEnemy(enemy, damage, onEnemyKilled);
      }

      // Draw expanding acoustic ring
      const alpha = Math.max(0, 1 - progress);
      const outerColor = ring.isGold ? 0xffd54a : 0x5cc8ff;
      const innerColor = ring.isGold ? 0xfff3b8 : 0xb8ebff;
      this.pulseGraphics.lineStyle(4 * (1 - progress * 0.4), outerColor, alpha * 0.9);
      this.pulseGraphics.strokeCircle(ring.x, ring.y, ring.currentRadius);
      this.pulseGraphics.lineStyle(2, innerColor, alpha * 0.55);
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
    knockback: number,
    stunDuration = 0,
    isGold = false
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
        ring.stunDuration = stunDuration;
        ring.isGold = isGold;
        ring.hitIds.clear();
        return;
      }
    }
  }
}
