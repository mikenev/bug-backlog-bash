import Phaser from 'phaser';
import { ENEMIES, type EnemyKind } from '../data/enemies';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/player';
import { getSpawnRateForTime } from '../data/waves';
import { SpatialHash, type SpatialItem } from './SpatialHash';

export interface EnemyEntity extends SpatialItem {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  speed: number;
  contactDamage: number;
  xpDrop: number;
  hitFlashTimer: number;
  sprite: Phaser.GameObjects.Image;
}

const RECYCLE_DISTANCE = 1400;
const RECYCLE_DIST_SQ = RECYCLE_DISTANCE * RECYCLE_DISTANCE;
const SPAWN_RING_PADDING = 50;
const HIT_FLASH_DURATION = 0.06;

export class EnemySystem {
  private readonly scene: Phaser.Scene;
  private readonly pool: EnemyEntity[] = [];
  private readonly activeList: EnemyEntity[] = [];
  private readonly spatialHash = new SpatialHash<EnemyEntity>(96);
  private readonly maxEnemies: number;
  private nextId = 1;
  private spawnAccumulator = 0;

  constructor(scene: Phaser.Scene, isMobile: boolean) {
    this.scene = scene;
    this.maxEnemies = isMobile ? 250 : 400;

    for (let i = 0; i < this.maxEnemies; i++) {
      const sprite = scene.add.image(-9999, -9999, 'enemy_null_pointer');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(10);
      this.pool.push({
        id: 0,
        kind: 'null_pointer',
        x: -9999,
        y: -9999,
        radius: 13,
        hp: 0,
        maxHp: 0,
        speed: 70,
        contactDamage: 8,
        xpDrop: 1,
        hitFlashTimer: 0,
        active: false,
        sprite,
      });
    }
  }

  get count(): number {
    return this.activeList.length;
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

    // Fallback: clamp inside arena on the side facing arena center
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

  spawnEnemy(kind: EnemyKind, playerX: number, playerY: number): EnemyEntity | null {
    if (this.activeList.length >= this.maxEnemies) return null;
    const entity = this.getFreeEntity();
    if (!entity) return null;

    const def = ENEMIES[kind];
    const pos = this.pickSpawnPosition(playerX, playerY);

    entity.id = this.nextId++;
    entity.kind = kind;
    entity.x = pos.x;
    entity.y = pos.y;
    entity.radius = def.radius;
    entity.hp = def.hp;
    entity.maxHp = def.hp;
    entity.speed = def.speed;
    entity.contactDamage = def.contactDamage;
    entity.xpDrop = def.xpDrop;
    entity.hitFlashTimer = 0;
    entity.active = true;

    entity.sprite.setTexture(def.textureKey);
    entity.sprite.clearTint();
    entity.sprite.setPosition(pos.x, pos.y);
    entity.sprite.setVisible(true);
    entity.sprite.setActive(true);

    this.activeList.push(entity);
    return entity;
  }

  update(dt: number, elapsedSeconds: number, playerX: number, playerY: number): void {
    // Spawning
    const rate = getSpawnRateForTime(elapsedSeconds);
    this.spawnAccumulator += rate * dt;
    while (this.spawnAccumulator >= 1) {
      this.spawnAccumulator -= 1;
      if (this.activeList.length < this.maxEnemies) {
        // M1 spawns Null Pointer bugs
        this.spawnEnemy('null_pointer', playerX, playerY);
      }
    }

    // Move & rebuild spatial hash
    this.spatialHash.clear();
    for (let i = 0; i < this.activeList.length; i++) {
      const e = this.activeList[i];
      const dx = playerX - e.x;
      const dy = playerY - e.y;
      const distSq = dx * dx + dy * dy;

      if (distSq > RECYCLE_DIST_SQ) {
        const pos = this.pickSpawnPosition(playerX, playerY);
        e.x = pos.x;
        e.y = pos.y;
      } else if (distSq > 0.001) {
        const invDist = 1 / Math.sqrt(distSq);
        e.x += dx * invDist * e.speed * dt;
        e.y += dy * invDist * e.speed * dt;
        e.x = Phaser.Math.Clamp(e.x, 16, ARENA_WIDTH - 16);
        e.y = Phaser.Math.Clamp(e.y, 16, ARENA_HEIGHT - 16);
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

  damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    onKilled: (enemy: EnemyEntity) => void
  ): void {
    if (!enemy.active) return;
    enemy.hp -= amount;
    if (enemy.hp <= 0) {
      this.deactivateEnemy(enemy);
      onKilled(enemy);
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
