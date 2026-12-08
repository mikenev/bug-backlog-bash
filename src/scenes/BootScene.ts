import Phaser from 'phaser';
import { qaHook } from '../systems/QAHook';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Boot' });
  }

  create(): void {
    qaHook.setActiveScene('Boot');
    this.generateFloorGrid();
    this.generateDirectorTexture();
    this.generateNullPointerTexture();
    this.generateCodeBracketsTexture();
    this.generateXpTextures();
    this.generateDecorTextures();
    this.generateJoystickTextures();

    this.scene.start('Title');
  }

  private generateFloorGrid(): void {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x0e1416, 1);
    g.fillRect(0, 0, 128, 128);

    // Subtle secondary grid
    g.lineStyle(1, 0x152220, 0.75);
    g.strokeRect(0, 0, 64, 64);
    g.strokeRect(64, 0, 64, 64);
    g.strokeRect(0, 64, 64, 64);
    g.strokeRect(64, 64, 64, 64);

    // Primary terminal-green grid line
    g.lineStyle(1, 0x1d342c, 0.9);
    g.strokeRect(0, 0, 128, 128);

    // Blueprint crosshair tick
    g.lineStyle(1, 0x26483b, 0.9);
    g.beginPath();
    g.moveTo(60, 64);
    g.lineTo(68, 64);
    g.moveTo(64, 60);
    g.lineTo(64, 68);
    g.strokePath();

    g.generateTexture('floor_grid', 128, 128);
    g.destroy();
  }

  private generateDirectorTexture(): void {
    const tex = this.textures.createCanvas('director', 44, 44);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 44, 44);

    // Clipboard cape behind body
    ctx.fillStyle = '#c8a363';
    ctx.strokeStyle = '#090d0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(8, 22, 28, 18, 4);
    ctx.fill();
    ctx.stroke();

    // Clipboard metal clip
    ctx.fillStyle = '#d4e2dc';
    ctx.fillRect(16, 20, 12, 5);
    ctx.strokeRect(16, 20, 12, 5);

    // Antenna
    ctx.strokeStyle = '#6ef7b2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, 9);
    ctx.lineTo(22, 3);
    ctx.stroke();
    ctx.fillStyle = '#6ef7b2';
    ctx.beginPath();
    ctx.arc(22, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Round monitor head
    ctx.fillStyle = '#33e89a';
    ctx.strokeStyle = '#090d0e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(22, 20, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner monitor screen
    ctx.fillStyle = '#0c2119';
    ctx.beginPath();
    ctx.arc(22, 20, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Simple smiley on monitor
    ctx.fillStyle = '#82ffc2';
    ctx.beginPath();
    ctx.arc(18.5, 18, 1.7, 0, Math.PI * 2);
    ctx.arc(25.5, 18, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#82ffc2';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(22, 20.5, 4.2, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();

    tex.refresh();
  }

  private generateNullPointerTexture(): void {
    const tex = this.textures.createCanvas('enemy_null_pointer', 36, 36);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 36, 36);

    // Bug legs
    ctx.strokeStyle = '#090d0e';
    ctx.lineWidth = 2.5;
    for (const y of [13, 18, 23]) {
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.lineTo(11, y);
      ctx.moveTo(25, y);
      ctx.lineTo(30, y);
      ctx.stroke();
    }

    // Antennae
    ctx.beginPath();
    ctx.moveTo(14, 9);
    ctx.lineTo(11, 4);
    ctx.moveTo(22, 9);
    ctx.lineTo(25, 4);
    ctx.stroke();

    // Chunky gray bug body
    ctx.fillStyle = '#8e99a4';
    ctx.strokeStyle = '#090d0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(18, 17, 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#ff6363';
    ctx.beginPath();
    ctx.arc(14.5, 14, 1.8, 0, Math.PI * 2);
    ctx.arc(21.5, 14, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Tiny "null" label tag
    ctx.fillStyle = '#182026';
    ctx.strokeStyle = '#090d0e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(5, 23, 26, 11, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d7e2ec';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('null', 18, 29);

    tex.refresh();
  }

  private generateCodeBracketsTexture(): void {
    const tex = this.textures.createCanvas('proj_code_brackets', 28, 28);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 28, 28);

    // Subtle neon glow backing
    ctx.fillStyle = 'rgba(86, 240, 159, 0.22)';
    ctx.beginPath();
    ctx.arc(14, 14, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#081710';
    ctx.strokeText('{}', 14, 15);
    ctx.fillStyle = '#6ef7b2';
    ctx.fillText('{}', 14, 15);

    tex.refresh();
  }

  private generateXpTextures(): void {
    const makeGem = (key: string, size: number, fill: number, highlight: number) => {
      const g = this.make.graphics({ x: 0, y: 0 });
      const mid = size / 2;
      g.fillStyle(fill, 1);
      g.lineStyle(2, 0x09120e, 1);
      g.beginPath();
      g.moveTo(mid, 2);
      g.lineTo(size - 2, mid);
      g.lineTo(mid, size - 2);
      g.lineTo(2, mid);
      g.closePath();
      g.fillPath();
      g.strokePath();

      g.fillStyle(highlight, 0.9);
      g.fillRect(mid - 2, mid - 2, 4, 4);

      g.generateTexture(key, size, size);
      g.destroy();
    };

    makeGem('xp_small', 14, 0x4ff59a, 0xc9ffe1);
    makeGem('xp_medium', 18, 0x52c2ff, 0xd4f0ff);
    makeGem('xp_large', 24, 0xffd54a, 0xfff5c2);
  }

  private generateDecorTextures(): void {
    // Top-down studio desk with dual monitors
    const desk = this.make.graphics({ x: 0, y: 0 });
    desk.fillStyle(0x1b272c, 1);
    desk.lineStyle(2, 0x2c4240, 1);
    desk.fillRoundedRect(2, 2, 116, 56, 6);
    desk.strokeRoundedRect(2, 2, 116, 56, 6);

    // Dual monitors
    desk.fillStyle(0x0c191a, 1);
    desk.lineStyle(2, 0x3b6e5c, 1);
    desk.fillRect(14, 10, 40, 14);
    desk.strokeRect(14, 10, 40, 14);
    desk.fillRect(64, 10, 40, 14);
    desk.strokeRect(64, 10, 40, 14);

    // Keyboard
    desk.fillStyle(0x28383f, 1);
    desk.fillRect(34, 34, 48, 14);
    desk.generateTexture('deco_desk', 120, 60);
    desk.destroy();

    // Sticky-note kanban wall
    const wall = this.make.graphics({ x: 0, y: 0 });
    wall.fillStyle(0x162225, 1);
    wall.lineStyle(2, 0x2a453f, 1);
    wall.fillRoundedRect(2, 2, 106, 36, 4);
    wall.strokeRoundedRect(2, 2, 106, 36, 4);

    const noteColors = [0xe0c85c, 0x62d49a, 0xe07b6b, 0x6cb8e6];
    for (let i = 0; i < 8; i++) {
      wall.fillStyle(noteColors[i % noteColors.length], 0.85);
      const nx = 8 + (i % 4) * 24;
      const ny = 7 + Math.floor(i / 4) * 14;
      wall.fillRect(nx, ny, 16, 10);
    }
    wall.generateTexture('deco_sticky_wall', 110, 40);
    wall.destroy();
  }

  private generateJoystickTextures(): void {
    const base = this.make.graphics({ x: 0, y: 0 });
    base.fillStyle(0x6ef7b2, 0.14);
    base.lineStyle(2, 0x6ef7b2, 0.45);
    base.fillCircle(56, 56, 52);
    base.strokeCircle(56, 56, 52);
    base.generateTexture('joy_base', 112, 112);
    base.destroy();

    const thumb = this.make.graphics({ x: 0, y: 0 });
    thumb.fillStyle(0x6ef7b2, 0.55);
    thumb.lineStyle(2, 0xd8fff0, 0.8);
    thumb.fillCircle(24, 24, 21);
    thumb.strokeCircle(24, 24, 21);
    thumb.generateTexture('joy_thumb', 48, 48);
    thumb.destroy();
  }
}
