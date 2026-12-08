import Phaser from 'phaser';

interface DamageNumberItem {
  active: boolean;
  life: number;
  maxLife: number;
  vy: number;
  text: Phaser.GameObjects.Text;
}

const MAX_DAMAGE_NUMBERS = 30;

export class DamageNumberSystem {
  private readonly pool: DamageNumberItem[] = [];
  private cursor = 0;

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < MAX_DAMAGE_NUMBERS; i++) {
      const text = scene.add.text(-9999, -9999, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0e1416',
        strokeThickness: 3,
      });
      text.setOrigin(0.5, 0.5);
      text.setVisible(false);
      text.setDepth(25);
      this.pool.push({
        active: false,
        life: 0,
        maxLife: 0.45,
        vy: -42,
        text,
      });
    }
  }

  spawn(x: number, y: number, value: number, isCrit: boolean): void {
    const item = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_DAMAGE_NUMBERS;

    item.active = true;
    item.life = 0.45;
    item.maxLife = 0.45;
    item.vy = isCrit ? -58 : -42;

    item.text.setText(isCrit ? `${value}!` : `${value}`);
    item.text.setColor(isCrit ? '#ffe45e' : '#e6fff0');
    item.text.setFontSize(isCrit ? 18 : 14);
    item.text.setPosition(x + (Math.random() - 0.5) * 10, y);
    item.text.setAlpha(1);
    item.text.setVisible(true);
  }

  update(dt: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const item = this.pool[i];
      if (!item.active) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.active = false;
        item.text.setVisible(false);
        continue;
      }
      item.text.y += item.vy * dt;
      item.text.setAlpha(Math.min(1, item.life / (item.maxLife * 0.5)));
    }
  }
}
