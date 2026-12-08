import Phaser from 'phaser';
import {
  STUDIO_PICKUPS,
  STUDIO_PICKUP_DROP_CHANCE,
  STUDIO_PICKUP_POOL,
  type SpecialPickupKind,
} from '../data/pickups';
import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_BASE_STATS } from '../data/player';

interface ActiveSpecialPickup {
  active: boolean;
  kind: SpecialPickupKind;
  x: number;
  y: number;
  bobPhase: number;
  sprite: Phaser.GameObjects.Image;
}

const MAX_SPECIAL_PICKUPS = 16;
const PICKUP_COLLECT_RADIUS = PLAYER_BASE_STATS.hitboxRadius + 20;
const PICKUP_COLLECT_RADIUS_SQ = PICKUP_COLLECT_RADIUS * PICKUP_COLLECT_RADIUS;

export class PickupSystem {
  private readonly pool: ActiveSpecialPickup[] = [];
  private readonly activeList: ActiveSpecialPickup[] = [];

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < MAX_SPECIAL_PICKUPS; i++) {
      const sprite = scene.add.image(-9999, -9999, 'pickup_rubber_duck');
      sprite.setVisible(false);
      sprite.setActive(false);
      sprite.setDepth(8);
      this.pool.push({
        active: false,
        kind: 'rubber_duck',
        x: -9999,
        y: -9999,
        bobPhase: 0,
        sprite,
      });
    }
  }

  private hasActiveStudioPickupOnScreen(cam: Phaser.Cameras.Scene2D.Camera): boolean {
    const view = cam.worldView;
    const pad = 48;
    for (let i = 0; i < this.activeList.length; i++) {
      const p = this.activeList[i];
      if (!p.active || p.kind === 'hotfix_chest') continue;
      if (
        p.x >= view.left - pad &&
        p.x <= view.right + pad &&
        p.y >= view.top - pad &&
        p.y <= view.bottom + pad
      ) {
        return true;
      }
    }
    return false;
  }

  private getFreeSlot(): ActiveSpecialPickup | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    return null;
  }

  private deactivate(item: ActiveSpecialPickup, idx: number): void {
    item.active = false;
    item.sprite.setVisible(false);
    item.sprite.setActive(false);

    const last = this.activeList.length - 1;
    if (idx !== last) {
      this.activeList[idx] = this.activeList[last];
    }
    this.activeList.pop();
  }

  maybeDropStudioPickup(x: number, y: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    if (this.hasActiveStudioPickupOnScreen(cam)) return;
    if (Math.random() >= STUDIO_PICKUP_DROP_CHANCE) return;

    const kind = STUDIO_PICKUP_POOL[Math.floor(Math.random() * STUDIO_PICKUP_POOL.length)];
    this.spawn(kind, x, y);
  }

  spawnHotfixChest(x: number, y: number): void {
    this.spawn('hotfix_chest', x, y);
  }

  spawn(kind: SpecialPickupKind, x: number, y: number): void {
    const slot = this.getFreeSlot();
    if (!slot) return;

    const def = STUDIO_PICKUPS[kind];
    slot.active = true;
    slot.kind = kind;
    slot.x = Phaser.Math.Clamp(x, 28, ARENA_WIDTH - 28);
    slot.y = Phaser.Math.Clamp(y, 28, ARENA_HEIGHT - 28);
    slot.bobPhase = Math.random() * Math.PI * 2;

    slot.sprite.setTexture(def.textureKey);
    slot.sprite.setPosition(slot.x, slot.y);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);

    this.activeList.push(slot);
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    onCollected: (kind: SpecialPickupKind) => void
  ): void {
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const p = this.activeList[i];
      p.bobPhase += dt * 4.5;
      p.sprite.setPosition(p.x, p.y + Math.sin(p.bobPhase) * 3);

      const dx = playerX - p.x;
      const dy = playerY - p.y;
      if (dx * dx + dy * dy <= PICKUP_COLLECT_RADIUS_SQ) {
        const kind = p.kind;
        this.deactivate(p, i);
        onCollected(kind);
      }
    }
  }
}
