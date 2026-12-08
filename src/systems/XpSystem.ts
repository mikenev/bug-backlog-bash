import Phaser from 'phaser';
import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_BASE_STATS } from '../data/player';

interface XpPickup {
  active: boolean;
  x: number;
  y: number;
  xpValue: number;
  age: number;
  magnetized: boolean;
  speed: number;
  sprite: Phaser.GameObjects.Image;
}

const MAX_PICKUPS = 500;
const MERGE_AGE_SECONDS = 60;
const MAGNET_INITIAL_SPEED = 140;
const MAGNET_ACCEL = 720;
const MAGNET_MAX_SPEED = 560;

export class XpSystem {
  private readonly pool: XpPickup[] = [];
  private readonly activeList: XpPickup[] = [];

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const sprite = scene.add.image(-9999, -9999, 'xp_small');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(6);
      this.pool.push({
        active: false,
        x: -9999,
        y: -9999,
        xpValue: 1,
        age: 0,
        magnetized: false,
        speed: 0,
        sprite,
      });
    }
  }

  private textureForXp(xpValue: number): string {
    if (xpValue >= 20) return 'xp_large';
    if (xpValue >= 5) return 'xp_medium';
    return 'xp_small';
  }

  private getFreePickup(): XpPickup | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) {
        return this.pool[i];
      }
    }
    return null;
  }

  private deactivate(p: XpPickup, index: number): void {
    p.active = false;
    p.magnetized = false;
    p.sprite.setVisible(false);
    p.sprite.setActive(false);

    const last = this.activeList.length - 1;
    if (index !== last) {
      this.activeList[index] = this.activeList[last];
    }
    this.activeList.pop();
  }

  spawn(x: number, y: number, xpValue: number): void {
    const p = this.getFreePickup();
    if (!p) {
      // Pool full: merge into the oldest active pickup so XP is never lost
      if (this.activeList.length > 0) {
        const oldest = this.activeList[0];
        oldest.xpValue += xpValue;
        oldest.sprite.setTexture(this.textureForXp(oldest.xpValue));
      }
      return;
    }

    p.active = true;
    p.x = Phaser.Math.Clamp(x, 16, ARENA_WIDTH - 16);
    p.y = Phaser.Math.Clamp(y, 16, ARENA_HEIGHT - 16);
    p.xpValue = xpValue;
    p.age = 0;
    p.magnetized = false;
    p.speed = 0;

    p.sprite.setTexture(this.textureForXp(xpValue));
    p.sprite.setPosition(p.x, p.y);
    p.sprite.setVisible(true);
    p.sprite.setActive(true);

    this.activeList.push(p);
  }

  update(dt: number, playerX: number, playerY: number, pickupRadius: number): number {
    const pickupRadiusSq = pickupRadius * pickupRadius;
    const collectRadius = PLAYER_BASE_STATS.hitboxRadius + 10;
    const collectRadiusSq = collectRadius * collectRadius;

    let collectedXp = 0;
    let mergedOldXp = 0;

    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const p = this.activeList[i];
      p.age += dt;

      const dx = playerX - p.x;
      const dy = playerY - p.y;
      const distSq = dx * dx + dy * dy;

      if (!p.magnetized && p.age >= MERGE_AGE_SECONDS) {
        mergedOldXp += p.xpValue;
        this.deactivate(p, i);
        continue;
      }

      if (!p.magnetized && distSq <= pickupRadiusSq) {
        p.magnetized = true;
        p.speed = MAGNET_INITIAL_SPEED;
      }

      if (p.magnetized) {
        p.speed = Math.min(MAGNET_MAX_SPEED, p.speed + MAGNET_ACCEL * dt);
        if (distSq <= collectRadiusSq) {
          collectedXp += p.xpValue;
          this.deactivate(p, i);
          continue;
        }
        const invDist = 1 / Math.sqrt(distSq);
        p.x += dx * invDist * p.speed * dt;
        p.y += dy * invDist * p.speed * dt;
        p.sprite.setPosition(p.x, p.y);
      }
    }

    // Per DESIGN.md: pickups older than 60s merge into one larger pickup near the player
    if (mergedOldXp > 0) {
      const angle = Math.random() * Math.PI * 2;
      const dist = pickupRadius + 55;
      this.spawn(playerX + Math.cos(angle) * dist, playerY + Math.sin(angle) * dist, mergedOldXp);
    }

    return collectedXp;
  }

  magnetizeAll(): void {
    for (let i = 0; i < this.activeList.length; i++) {
      const p = this.activeList[i];
      if (!p.magnetized) {
        p.magnetized = true;
        p.speed = Math.max(p.speed, MAGNET_INITIAL_SPEED * 1.4);
      }
    }
  }
}
