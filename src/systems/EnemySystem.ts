import Phaser from 'phaser';
import { BOSSES, MINI_BOSS_SCHEDULE, type BossDef, type BossKind } from '../data/bosses';
import { ENEMIES, type EnemyKind } from '../data/enemies';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/player';
import { getSpawnRateForTime, pickEnemyKindForTime } from '../data/waves';
import { SpatialHash, type SpatialItem } from './SpatialHash';

export interface EnemyEntity extends SpatialItem {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  bossKind: BossKind | null;
  displayName: string;
  hp: number;
  maxHp: number;
  speed: number;
  contactDamage: number;
  xpDrop: number;
  hitFlashTimer: number;
  // AI state
  aiTimer: number;
  aiPhase: number;
  aiDir: number;
  chargeState: 'telegraph' | 'charge' | 'pause';
  chargeVx: number;
  chargeVy: number;
  chargeTargetX: number;
  chargeTargetY: number;
  sprite: Phaser.GameObjects.Image;
}

interface LeakPuddle {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  sprite: Phaser.GameObjects.Image;
}

const RECYCLE_DISTANCE = 1400;
const RECYCLE_DIST_SQ = RECYCLE_DISTANCE * RECYCLE_DISTANCE;
const SPAWN_RING_PADDING = 50;
const HIT_FLASH_DURATION = 0.06;
const MAX_BOSS_POOL = 6;
const MAX_PUDDLES = 24;
const PUDDLE_RADIUS = 46;
const PUDDLE_DURATION = 7.0;

export class EnemySystem {
  private readonly scene: Phaser.Scene;
  private readonly pool: EnemyEntity[] = [];
  private readonly activeList: EnemyEntity[] = [];
  private readonly puddles: LeakPuddle[] = [];
  private readonly spatialHash = new SpatialHash<EnemyEntity>(96);
  private readonly bossGraphics: Phaser.GameObjects.Graphics;
  private readonly maxEnemies: number;

  private nextId = 1;
  private spawnAccumulator = 0;
  private spawnedScheduledBosses = new Set<BossKind>();
  private qaBossIndex = 0;

  constructor(scene: Phaser.Scene, isMobile: boolean) {
    this.scene = scene;
    this.maxEnemies = isMobile ? 250 : 400;
    this.bossGraphics = scene.add.graphics().setDepth(9);

    const totalPool = this.maxEnemies + MAX_BOSS_POOL + 16;
    for (let i = 0; i < totalPool; i++) {
      const sprite = scene.add.image(-9999, -9999, 'enemy_null_pointer');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(10);
      this.pool.push({
        id: 0,
        kind: 'null_pointer',
        isBoss: false,
        bossKind: null,
        displayName: 'Null Pointer',
        x: -9999,
        y: -9999,
        radius: 13,
        hp: 0,
        maxHp: 0,
        speed: 70,
        contactDamage: 8,
        xpDrop: 1,
        hitFlashTimer: 0,
        aiTimer: 0,
        aiPhase: 0,
        aiDir: 1,
        chargeState: 'pause',
        chargeVx: 0,
        chargeVy: 0,
        chargeTargetX: 0,
        chargeTargetY: 0,
        active: false,
        sprite,
      });
    }

    for (let i = 0; i < MAX_PUDDLES; i++) {
      const sprite = scene.add.image(-9999, -9999, 'hazard_leak_puddle');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(4);
      this.puddles.push({
        active: false,
        x: -9999,
        y: -9999,
        radius: PUDDLE_RADIUS,
        life: 0,
        maxLife: PUDDLE_DURATION,
        sprite,
      });
    }
  }

  get count(): number {
    return this.activeList.length;
  }

  private countNonBoss(): number {
    let n = 0;
    for (let i = 0; i < this.activeList.length; i++) {
      if (!this.activeList[i].isBoss) n++;
    }
    return n;
  }

  hasActiveBoss(): boolean {
    for (let i = 0; i < this.activeList.length; i++) {
      if (this.activeList[i].isBoss && this.activeList[i].active) return true;
    }
    return false;
  }

  getActiveBoss(): EnemyEntity | null {
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      if (this.activeList[i].isBoss && this.activeList[i].active) {
        return this.activeList[i];
      }
    }
    return null;
  }

  private getFreeEntity(): EnemyEntity | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) {
        return this.pool[i];
      }
    }
    return null;
  }

  private pickSpawnPosition(playerX: number, playerY: number): { x: number; y: number } {
    const cam = this.scene.cameras.main;
    const halfW = cam.width * 0.5;
    const halfH = cam.height * 0.5;
    const ringRadius = Math.hypot(halfW, halfH) + SPAWN_RING_PADDING;

    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const sx = playerX + Math.cos(angle) * ringRadius;
      const sy = playerY + Math.sin(angle) * ringRadius;
      if (sx >= 24 && sx <= ARENA_WIDTH - 24 && sy >= 24 && sy <= ARENA_HEIGHT - 24) {
        return { x: sx, y: sy };
      }
    }

    const toCenterAngle = Math.atan2(ARENA_HEIGHT * 0.5 - playerY, ARENA_WIDTH * 0.5 - playerX);
    const jitter = (Math.random() - 0.5) * 1.4;
    const sx = Phaser.Math.Clamp(
      playerX + Math.cos(toCenterAngle + jitter) * ringRadius,
      24,
      ARENA_WIDTH - 24
    );
    const sy = Phaser.Math.Clamp(
      playerY + Math.sin(toCenterAngle + jitter) * ringRadius,
      24,
      ARENA_HEIGHT - 24
    );
    return { x: sx, y: sy };
  }

  spawnEnemy(
    kind: EnemyKind,
    playerX: number,
    playerY: number,
    atPos?: { x: number; y: number },
    ignoreCap = false
  ): EnemyEntity | null {
    if (!ignoreCap && this.countNonBoss() >= this.maxEnemies) return null;
    const entity = this.getFreeEntity();
    if (!entity) return null;

    const def = ENEMIES[kind];
    const pos = atPos
      ? {
          x: Phaser.Math.Clamp(atPos.x, 20, ARENA_WIDTH - 20),
          y: Phaser.Math.Clamp(atPos.y, 20, ARENA_HEIGHT - 20),
        }
      : this.pickSpawnPosition(playerX, playerY);

    entity.id = this.nextId++;
    entity.kind = kind;
    entity.isBoss = false;
    entity.bossKind = null;
    entity.displayName = def.name;
    entity.x = pos.x;
    entity.y = pos.y;
    entity.radius = def.radius;
    entity.hp = def.hp;
    entity.maxHp = def.hp;
    entity.speed = def.speed;
    entity.contactDamage = def.contactDamage;
    entity.xpDrop = def.xpDrop;
    entity.hitFlashTimer = 0;
    entity.aiTimer = kind === 'race_condition' ? 0.8 : 0;
    entity.aiPhase = Math.random() * Math.PI * 2;
    entity.aiDir = Math.random() < 0.5 ? 1 : -1;
    entity.chargeState = 'pause';
    entity.active = true;

    entity.sprite.setTexture(def.textureKey);
    entity.sprite.clearTint();
    entity.sprite.setScale(1);
    entity.sprite.setDepth(10);
    entity.sprite.setPosition(pos.x, pos.y);
    entity.sprite.setVisible(true);
    entity.sprite.setActive(true);

    this.activeList.push(entity);
    return entity;
  }

  spawnBoss(
    bossKind: BossKind,
    playerX: number,
    playerY: number,
    onBossSpawned?: (def: BossDef) => void
  ): EnemyEntity | null {
    const entity = this.getFreeEntity();
    if (!entity) return null;

    const def = BOSSES[bossKind];
    const pos = this.pickSpawnPosition(playerX, playerY);

    entity.id = this.nextId++;
    entity.kind = 'null_pointer';
    entity.isBoss = true;
    entity.bossKind = bossKind;
    entity.displayName = def.name;
    entity.x = pos.x;
    entity.y = pos.y;
    entity.radius = def.radius;
    entity.hp = def.hp;
    entity.maxHp = def.hp;
    entity.speed = def.speed;
    entity.contactDamage = def.contactDamage;
    entity.xpDrop = def.xpDrop;
    entity.hitFlashTimer = 0;
    entity.aiPhase = Math.atan2(pos.y - playerY, pos.x - playerX);
    entity.aiDir = 1;
    entity.chargeVx = 0;
    entity.chargeVy = 0;
    entity.chargeTargetX = playerX;
    entity.chargeTargetY = playerY;
    entity.active = true;

    if (bossKind === 'memory_leak') {
      entity.aiTimer = 2.0; // first puddle after 2s, then every 3s
    } else if (bossKind === 'infinite_loop') {
      entity.aiTimer = 3.5; // first summon soon, then every 5s
    } else {
      entity.chargeState = 'pause';
      entity.aiTimer = 1.2; // brief pause before first telegraph
    }

    entity.sprite.setTexture(def.textureKey);
    entity.sprite.clearTint();
    entity.sprite.setScale(1);
    entity.sprite.setDepth(13);
    entity.sprite.setPosition(pos.x, pos.y);
    entity.sprite.setVisible(true);
    entity.sprite.setActive(true);

    this.activeList.push(entity);
    onBossSpawned?.(def);
    return entity;
  }

  spawnNextBossForQA(
    playerX: number,
    playerY: number,
    onBossSpawned?: (def: BossDef) => void
  ): EnemyEntity | null {
    const bossKind = MINI_BOSS_SCHEDULE[this.qaBossIndex % MINI_BOSS_SCHEDULE.length];
    this.qaBossIndex += 1;
    return this.spawnBoss(bossKind, playerX, playerY, onBossSpawned);
  }

  private spawnPuddle(x: number, y: number): void {
    let slot: LeakPuddle | null = null;
    for (let i = 0; i < this.puddles.length; i++) {
      if (!this.puddles[i].active) {
        slot = this.puddles[i];
        break;
      }
    }
    if (!slot) {
      // Recycle oldest puddle
      slot = this.puddles[0];
      for (let i = 1; i < this.puddles.length; i++) {
        if (this.puddles[i].life < slot.life) slot = this.puddles[i];
      }
    }

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = PUDDLE_RADIUS;
    slot.life = PUDDLE_DURATION;
    slot.maxLife = PUDDLE_DURATION;
    slot.sprite.setPosition(x, y);
    slot.sprite.setAlpha(0.85);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
  }

  isPlayerInPuddle(playerX: number, playerY: number, playerRadius: number): boolean {
    for (let i = 0; i < this.puddles.length; i++) {
      const p = this.puddles[i];
      if (!p.active) continue;
      const dx = playerX - p.x;
      const dy = playerY - p.y;
      const r = p.radius + playerRadius;
      if (dx * dx + dy * dy <= r * r) {
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    elapsedSeconds: number,
    playerX: number,
    playerY: number,
    onBossSpawned?: (def: BossDef) => void
  ): void {
    // 1. Check scheduled mini-bosses (2:00, 4:00, 6:00)
    for (let i = 0; i < MINI_BOSS_SCHEDULE.length; i++) {
      const bKind = MINI_BOSS_SCHEDULE[i];
      if (
        !this.spawnedScheduledBosses.has(bKind) &&
        elapsedSeconds >= BOSSES[bKind].appearTimeSeconds
      ) {
        this.spawnedScheduledBosses.add(bKind);
        this.spawnBoss(bKind, playerX, playerY, onBossSpawned);
      }
    }

    // 2. Regular bug spawning per wave timeline
    const rate = getSpawnRateForTime(elapsedSeconds);
    this.spawnAccumulator += rate * dt;
    while (this.spawnAccumulator >= 1) {
      this.spawnAccumulator -= 1;
      if (this.countNonBoss() < this.maxEnemies) {
        const kind = pickEnemyKindForTime(elapsedSeconds);
        this.spawnEnemy(kind, playerX, playerY);
      }
    }

    // 3. Update Memory Leak puddles
    for (let i = 0; i < this.puddles.length; i++) {
      const p = this.puddles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.setVisible(false);
        p.sprite.setActive(false);
      } else if (p.life < 1.2) {
        p.sprite.setAlpha((p.life / 1.2) * 0.85);
      }
    }

    // 4. Move enemies & bosses, draw telegraphs, rebuild spatial hash
    this.bossGraphics.clear();
    this.spatialHash.clear();

    for (let i = 0; i < this.activeList.length; i++) {
      const e = this.activeList[i];
      if (!e.active) continue;

      if (e.isBoss) {
        this.updateBossBehavior(e, dt, playerX, playerY);
      } else {
        this.updateRegularEnemyBehavior(e, dt, playerX, playerY);
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          e.hitFlashTimer = 0;
          e.sprite.clearTint();
        }
      }

      e.sprite.setPosition(e.x, e.y);
      this.spatialHash.insert(e);
    }
  }

  private updateRegularEnemyBehavior(
    e: EnemyEntity,
    dt: number,
    playerX: number,
    playerY: number
  ): void {
    const dx = playerX - e.x;
    const dy = playerY - e.y;
    const distSq = dx * dx + dy * dy;

    if (distSq > RECYCLE_DIST_SQ) {
      const pos = this.pickSpawnPosition(playerX, playerY);
      e.x = pos.x;
      e.y = pos.y;
      return;
    }

    if (distSq <= 0.001) return;

    const invDist = 1 / Math.sqrt(distSq);
    const nx = dx * invDist;
    const ny = dy * invDist;
    // Perpendicular vector
    const px = -ny;
    const py = nx;

    let vx = nx * e.speed;
    let vy = ny * e.speed;

    if (e.kind === 'off_by_one') {
      // Fast chase with slight jittery wobble
      e.aiPhase += dt * 10;
      const wobble = Math.sin(e.aiPhase) * 36;
      vx += px * wobble;
      vy += py * wobble;
    } else if (e.kind === 'race_condition') {
      // Zigzag: changes direction every 0.8s
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 0.8;
        e.aiDir *= -1;
      }
      const angle = Math.atan2(ny, nx) + e.aiDir * 0.72; // ~41 deg zigzag
      vx = Math.cos(angle) * e.speed;
      vy = Math.sin(angle) * e.speed;
    }

    e.x = Phaser.Math.Clamp(e.x + vx * dt, 16, ARENA_WIDTH - 16);
    e.y = Phaser.Math.Clamp(e.y + vy * dt, 16, ARENA_HEIGHT - 16);
  }

  private updateBossBehavior(
    e: EnemyEntity,
    dt: number,
    playerX: number,
    playerY: number
  ): void {
    const dx = playerX - e.x;
    const dy = playerY - e.y;
    const dist = Math.hypot(dx, dy);

    if (e.bossKind === 'memory_leak') {
      // Slow straight chase; drops slowing puddle every 3s
      if (dist > 1) {
        e.x = Phaser.Math.Clamp(e.x + (dx / dist) * e.speed * dt, 36, ARENA_WIDTH - 36);
        e.y = Phaser.Math.Clamp(e.y + (dy / dist) * e.speed * dt, 36, ARENA_HEIGHT - 36);
      }
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 3.0;
        this.spawnPuddle(e.x, e.y);
      }
    } else if (e.bossKind === 'infinite_loop') {
      // Circles the player at 250 px radius, summoning 6 Off-by-Ones every 5s
      const orbitR = 250;
      const angularSpeed = e.speed / orbitR;
      e.aiPhase += angularSpeed * dt;
      const targetX = Phaser.Math.Clamp(
        playerX + Math.cos(e.aiPhase) * orbitR,
        40,
        ARENA_WIDTH - 40
      );
      const targetY = Phaser.Math.Clamp(
        playerY + Math.sin(e.aiPhase) * orbitR,
        40,
        ARENA_HEIGHT - 40
      );
      const tdx = targetX - e.x;
      const tdy = targetY - e.y;
      const tDist = Math.hypot(tdx, tdy);
      if (tDist > 2) {
        const moveStep = Math.min(tDist, e.speed * 1.6 * dt);
        e.x = Phaser.Math.Clamp(e.x + (tdx / tDist) * moveStep, 36, ARENA_WIDTH - 36);
        e.y = Phaser.Math.Clamp(e.y + (tdy / tDist) * moveStep, 36, ARENA_HEIGHT - 36);
      }

      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 5.0;
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI * 2) / 6;
          this.spawnEnemy(
            'off_by_one',
            playerX,
            playerY,
            { x: e.x + Math.cos(ang) * 44, y: e.y + Math.sin(ang) * 44 },
            true
          );
        }
      }
    } else if (e.bossKind === 'segmentation_fault') {
      // Charges in straight lines (telegraph 0.8s), then pauses 1.5s
      e.aiTimer -= dt;
      if (e.chargeState === 'pause') {
        if (e.aiTimer <= 0) {
          e.chargeState = 'telegraph';
          e.aiTimer = 0.8;
          const angle = Math.atan2(playerY - e.y, playerX - e.x);
          const chargeSpeed = 390;
          e.chargeVx = Math.cos(angle) * chargeSpeed;
          e.chargeVy = Math.sin(angle) * chargeSpeed;
          e.chargeTargetX = e.x + Math.cos(angle) * 320;
          e.chargeTargetY = e.y + Math.sin(angle) * 320;
        }
      } else if (e.chargeState === 'telegraph') {
        // Draw glowing red telegraph line
        this.bossGraphics.lineStyle(5, 0xff4c5b, 0.35);
        this.bossGraphics.beginPath();
        this.bossGraphics.moveTo(e.x, e.y);
        this.bossGraphics.lineTo(e.chargeTargetX, e.chargeTargetY);
        this.bossGraphics.strokePath();

        this.bossGraphics.lineStyle(2, 0xffb3ba, 0.85);
        this.bossGraphics.beginPath();
        this.bossGraphics.moveTo(e.x, e.y);
        this.bossGraphics.lineTo(e.chargeTargetX, e.chargeTargetY);
        this.bossGraphics.strokePath();

        if (e.aiTimer <= 0) {
          e.chargeState = 'charge';
          e.aiTimer = 0.72;
        }
      } else if (e.chargeState === 'charge') {
        e.x = Phaser.Math.Clamp(e.x + e.chargeVx * dt, 36, ARENA_WIDTH - 36);
        e.y = Phaser.Math.Clamp(e.y + e.chargeVy * dt, 36, ARENA_HEIGHT - 36);
        if (e.aiTimer <= 0) {
          e.chargeState = 'pause';
          e.aiTimer = 1.5;
        }
      }
    }
  }

  applyKnockback(enemy: EnemyEntity, fromX: number, fromY: number, distance: number): void {
    if (!enemy.active || distance <= 0) return;
    const dx = enemy.x - fromX;
    const dy = enemy.y - fromY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return;
    enemy.x = Phaser.Math.Clamp(enemy.x + (dx / dist) * distance, 20, ARENA_WIDTH - 20);
    enemy.y = Phaser.Math.Clamp(enemy.y + (dy / dist) * distance, 20, ARENA_HEIGHT - 20);
    enemy.sprite.setPosition(enemy.x, enemy.y);
  }

  damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    onKilled: (enemy: EnemyEntity) => void
  ): void {
    if (!enemy.active) return;
    enemy.hp -= amount;
    if (enemy.hp <= 0) {
      const deadX = enemy.x;
      const deadY = enemy.y;
      const shouldSplit = !enemy.isBoss && enemy.kind === 'merge_conflict';

      this.deactivateEnemy(enemy);
      onKilled(enemy);

      if (shouldSplit) {
        // Merge Conflict splits into 2 half-bugs (10 HP each) on death
        this.spawnEnemy('merge_conflict_half', deadX, deadY, { x: deadX - 16, y: deadY }, true);
        this.spawnEnemy('merge_conflict_half', deadX, deadY, { x: deadX + 16, y: deadY }, true);
      }
    } else {
      enemy.hitFlashTimer = HIT_FLASH_DURATION;
      enemy.sprite.setTintFill(0xffffff);
    }
  }

  private deactivateEnemy(enemy: EnemyEntity): void {
    enemy.active = false;
    enemy.hitFlashTimer = 0;
    enemy.sprite.clearTint();
    enemy.sprite.setVisible(false);
    enemy.sprite.setActive(false);

    const idx = this.activeList.indexOf(enemy);
    if (idx !== -1) {
      const last = this.activeList.length - 1;
      if (idx !== last) {
        this.activeList[idx] = this.activeList[last];
      }
      this.activeList.pop();
    }
  }

  killAllNonBossOnScreen(
    cam: Phaser.Cameras.Scene2D.Camera,
    onKilled: (enemy: EnemyEntity) => void
  ): number {
    const view = cam.worldView;
    const pad = 40;
    let killed = 0;
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const enemy = this.activeList[i];
      if (!enemy.active || enemy.isBoss) continue;
      if (
        enemy.x >= view.left - pad &&
        enemy.x <= view.right + pad &&
        enemy.y >= view.top - pad &&
        enemy.y <= view.bottom + pad
      ) {
        this.deactivateEnemy(enemy);
        onKilled(enemy);
        killed += 1;
      }
    }
    return killed;
  }

  killAll(onKilled: (enemy: EnemyEntity) => void): void {
    while (this.activeList.length > 0) {
      const enemy = this.activeList[this.activeList.length - 1];
      this.deactivateEnemy(enemy);
      onKilled(enemy);
    }
    this.spatialHash.clear();
  }

  queryRadius(x: number, y: number, radius: number, out: EnemyEntity[]): EnemyEntity[] {
    return this.spatialHash.queryRadius(x, y, radius, out);
  }

  findNearest(x: number, y: number, maxRadius: number): EnemyEntity | null {
    return this.spatialHash.findNearest(x, y, maxRadius);
  }
}
