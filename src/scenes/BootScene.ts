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
    this.generateEnemyTextures();
    this.generateBossTextures();
    this.generateWeaponTextures();
    this.generateXpTextures();
    this.generatePickupTextures();
    this.generateHudIcons();
    this.generateDecorTextures();
    this.generateJoystickTextures();

    this.scene.start('Title');
  }

  private generateFloorGrid(): void {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x0e1416, 1);
    g.fillRect(0, 0, 128, 128);

    g.lineStyle(1, 0x152220, 0.75);
    g.strokeRect(0, 0, 64, 64);
    g.strokeRect(64, 0, 64, 64);
    g.strokeRect(0, 64, 64, 64);
    g.strokeRect(64, 64, 64, 64);

    g.lineStyle(1, 0x1d342c, 0.9);
    g.strokeRect(0, 0, 128, 128);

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

  private drawTag(
    ctx: CanvasRenderingContext2D,
    cx: number,
    y: number,
    w: number,
    h: number,
    label: string,
    borderColor = '#090d0e',
    textColor = '#d7e2ec'
  ): void {
    ctx.fillStyle = '#182026';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, y, w, h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, y + h * 0.5 + 0.5);
  }

  private generateEnemyTextures(): void {
    // 1. Null Pointer (gray bug with "null" tag)
    {
      const tex = this.textures.createCanvas('enemy_null_pointer', 36, 36);
      if (tex) {
        const ctx = tex.getContext();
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
        ctx.beginPath();
        ctx.moveTo(14, 9);
        ctx.lineTo(11, 4);
        ctx.moveTo(22, 9);
        ctx.lineTo(25, 4);
        ctx.stroke();

        ctx.fillStyle = '#8e99a4';
        ctx.beginPath();
        ctx.ellipse(18, 17, 10, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ff6363';
        ctx.beginPath();
        ctx.arc(14.5, 14, 1.8, 0, Math.PI * 2);
        ctx.arc(21.5, 14, 1.8, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 18, 23, 26, 11, 'null');
        tex.refresh();
      }
    }

    // 2. Off-by-One (tiny yellow jittery bug with "+1" tag)
    {
      const tex = this.textures.createCanvas('enemy_off_by_one', 32, 32);
      if (tex) {
        const ctx = tex.getContext();
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2;
        // Spiky fast legs
        for (const y of [11, 16]) {
          ctx.beginPath();
          ctx.moveTo(4, y - 2);
          ctx.lineTo(10, y);
          ctx.moveTo(28, y - 2);
          ctx.lineTo(22, y);
          ctx.stroke();
        }
        // Triangle-ish yellow body
        ctx.fillStyle = '#e0c653';
        ctx.beginPath();
        ctx.moveTo(16, 4);
        ctx.lineTo(25, 18);
        ctx.lineTo(7, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#181c20';
        ctx.beginPath();
        ctx.arc(13.5, 13, 1.5, 0, Math.PI * 2);
        ctx.arc(18.5, 13, 1.5, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 16, 19, 20, 11, '+1', '#090d0e', '#ffe878');
        tex.refresh();
      }
    }

    // 3. Race Condition (two-tone orange bug with "race" tag)
    {
      const tex = this.textures.createCanvas('enemy_race_condition', 38, 38);
      if (tex) {
        const ctx = tex.getContext();
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2.4;
        // Swept chevron legs
        for (const y of [13, 19]) {
          ctx.beginPath();
          ctx.moveTo(4, y + 3);
          ctx.lineTo(10, y);
          ctx.moveTo(34, y + 3);
          ctx.lineTo(28, y);
          ctx.stroke();
        }
        // Left half orange, right half amber
        ctx.fillStyle = '#d96b38';
        ctx.beginPath();
        ctx.moveTo(19, 5);
        ctx.lineTo(8, 16);
        ctx.lineTo(12, 24);
        ctx.lineTo(19, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f2a84b';
        ctx.beginPath();
        ctx.moveTo(19, 5);
        ctx.lineTo(30, 16);
        ctx.lineTo(26, 24);
        ctx.lineTo(19, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(15, 15, 2, 0, Math.PI * 2);
        ctx.arc(23, 15, 2, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 19, 24, 28, 11, 'race', '#090d0e', '#ffc278');
        tex.refresh();
      }
    }

    // 4. Merge Conflict (split purple bug, two halves, "merge" tag)
    {
      const tex = this.textures.createCanvas('enemy_merge_conflict', 42, 42);
      if (tex) {
        const ctx = tex.getContext();
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2.5;
        // Left half
        ctx.fillStyle = '#9b64c9';
        ctx.beginPath();
        ctx.roundRect(5, 7, 15, 20, 5);
        ctx.fill();
        ctx.stroke();
        // Right half (offset slightly to look conflicted)
        ctx.fillStyle = '#7c4ba8';
        ctx.beginPath();
        ctx.roundRect(22, 9, 15, 20, 5);
        ctx.fill();
        ctx.stroke();

        // Jagged crack down the middle
        ctx.strokeStyle = '#f2b8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(21, 7);
        ctx.lineTo(19, 14);
        ctx.lineTo(23, 20);
        ctx.lineTo(20, 27);
        ctx.stroke();

        // Eyes
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(12, 15, 2.2, 0, Math.PI * 2);
        ctx.arc(29, 17, 2.2, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 21, 28, 34, 11, 'merge', '#090d0e', '#e5c2ff');
        tex.refresh();
      }
    }

    // 4b. Merge Conflict Half (split child)
    {
      const tex = this.textures.createCanvas('enemy_merge_conflict_half', 28, 28);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = '#ae79db';
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(6, 4, 16, 16, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(14, 11, 2, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 14, 16, 22, 10, '<<<', '#090d0e', '#e5c2ff');
        tex.refresh();
      }
    }

    // 5. Elite Null Pointer (larger, red outline, "NULL!" tag)
    {
      const tex = this.textures.createCanvas('enemy_elite_null_pointer', 46, 46);
      if (tex) {
        const ctx = tex.getContext();
        // Red aura ring
        ctx.strokeStyle = '#ff4c5b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(23, 21, 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2.8;
        ctx.fillStyle = '#737d87';
        ctx.beginPath();
        ctx.ellipse(23, 20, 14, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing red eyes
        ctx.fillStyle = '#ff3b4a';
        ctx.beginPath();
        ctx.arc(18, 17, 2.6, 0, Math.PI * 2);
        ctx.arc(28, 17, 2.6, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 23, 30, 34, 12, 'NULL!', '#ff4c5b', '#ff8e96');
        tex.refresh();
      }
    }
  }

  private generateBossTextures(): void {
    // 1. Memory Leak (huge oozing green-purple cube/blob)
    {
      const tex = this.textures.createCanvas('boss_memory_leak', 78, 78);
      if (tex) {
        const ctx = tex.getContext();
        // Ooze halo
        ctx.fillStyle = 'rgba(123, 224, 107, 0.25)';
        ctx.beginPath();
        ctx.arc(39, 39, 36, 0, Math.PI * 2);
        ctx.fill();

        // Main chunky RAM-chip blob
        ctx.fillStyle = '#4c8f52';
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(12, 10, 54, 48, 14);
        ctx.fill();
        ctx.stroke();

        // Dripping ooze teeth
        ctx.fillStyle = '#8ef57a';
        ctx.beginPath();
        ctx.arc(22, 56, 7, 0, Math.PI * 2);
        ctx.arc(39, 60, 8, 0, Math.PI * 2);
        ctx.arc(56, 55, 6, 0, Math.PI * 2);
        ctx.fill();

        // Glowing eyes
        ctx.fillStyle = '#ffef6b';
        ctx.beginPath();
        ctx.arc(28, 29, 5, 0, Math.PI * 2);
        ctx.arc(50, 29, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090d0e';
        ctx.beginPath();
        ctx.arc(28, 29, 2, 0, Math.PI * 2);
        ctx.arc(50, 29, 2, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 39, 43, 44, 14, 'LEAK', '#8ef57a', '#b6ffaa');
        tex.refresh();
      }
    }

    // Memory Leak puddle hazard
    {
      const tex = this.textures.createCanvas('hazard_leak_puddle', 96, 96);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(116, 224, 98, 0.28)';
        ctx.strokeStyle = 'rgba(148, 255, 130, 0.72)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(48, 48, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner bubbles
        ctx.fillStyle = 'rgba(182, 255, 168, 0.45)';
        ctx.beginPath();
        ctx.arc(34, 38, 7, 0, Math.PI * 2);
        ctx.arc(62, 54, 9, 0, Math.PI * 2);
        ctx.arc(44, 64, 5, 0, Math.PI * 2);
        ctx.fill();
        tex.refresh();
      }
    }

    // 2. Infinite Loop (spinning cyan/blue infinity ring boss)
    {
      const tex = this.textures.createCanvas('boss_infinite_loop', 72, 72);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(92, 200, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(36, 36, 33, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(24, 34, 13, 0, Math.PI * 2);
        ctx.arc(48, 34, 13, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#5cc8ff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(24, 34, 13, 0, Math.PI * 2);
        ctx.arc(48, 34, 13, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(24, 34, 4, 0, Math.PI * 2);
        ctx.arc(48, 34, 4, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 36, 52, 42, 14, 'LOOP', '#5cc8ff', '#cceeff');
        tex.refresh();
      }
    }

    // 3. Segmentation Fault (jagged crimson-black armored charger)
    {
      const tex = this.textures.createCanvas('boss_segmentation_fault', 76, 76);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(255, 94, 108, 0.24)';
        ctx.beginPath();
        ctx.arc(38, 38, 35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#c43b49';
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(38, 6);
        ctx.lineTo(66, 24);
        ctx.lineTo(60, 56);
        ctx.lineTo(16, 56);
        ctx.lineTo(10, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Fault lightning crack
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(38, 12);
        ctx.lineTo(31, 28);
        ctx.lineTo(43, 30);
        ctx.lineTo(36, 48);
        ctx.stroke();

        // Angry eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(26, 30, 4, 0, Math.PI * 2);
        ctx.arc(50, 30, 4, 0, Math.PI * 2);
        ctx.fill();

        this.drawTag(ctx, 38, 54, 56, 14, 'SEGFAULT', '#ff5e6c', '#ffd6da');
        tex.refresh();
      }
    }

    // 4. The Release Blocker (final boss at 8:00 — huge crimson/gold armored monolith bug)
    {
      const tex = this.textures.createCanvas('boss_release_blocker', 98, 98);
      if (tex) {
        const ctx = tex.getContext();
        // Danger halo
        ctx.fillStyle = 'rgba(255, 59, 92, 0.24)';
        ctx.beginPath();
        ctx.arc(49, 49, 46, 0, Math.PI * 2);
        ctx.fill();

        // Outer warning ring
        ctx.strokeStyle = '#ffd54a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(49, 49, 42, 0, Math.PI * 2);
        ctx.stroke();

        // Armored octagon carapace
        ctx.fillStyle = '#8f1b2e';
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(30, 12);
        ctx.lineTo(68, 12);
        ctx.lineTo(86, 30);
        ctx.lineTo(86, 62);
        ctx.lineTo(68, 80);
        ctx.lineTo(30, 80);
        ctx.lineTo(12, 62);
        ctx.lineTo(12, 30);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner hazard stripe visor
        ctx.fillStyle = '#1b0b10';
        ctx.fillRect(22, 28, 54, 20);
        ctx.strokeStyle = '#ff4c5b';
        ctx.lineWidth = 2;
        ctx.strokeRect(22, 28, 54, 20);

        // Glowing crimson-gold eyes
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(36, 38, 6, 0, Math.PI * 2);
        ctx.arc(62, 38, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2a4b';
        ctx.beginPath();
        ctx.arc(36, 38, 3, 0, Math.PI * 2);
        ctx.arc(62, 38, 3, 0, Math.PI * 2);
        ctx.fill();

        // Gold crown bolts
        ctx.fillStyle = '#ffd54a';
        ctx.fillRect(28, 15, 8, 6);
        ctx.fillRect(45, 13, 8, 8);
        ctx.fillRect(62, 15, 8, 6);

        this.drawTag(ctx, 49, 60, 62, 16, 'BLOCKER', '#ffd54a', '#fff0a6');
        tex.refresh();
      }
    }

    // Release Blocker Phase 3 error-message projectile
    {
      const tex = this.textures.createCanvas('proj_error_msg', 24, 24);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(255, 64, 86, 0.35)';
        ctx.beginPath();
        ctx.arc(12, 12, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff3b5c';
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(3, 4, 18, 16, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff5d6';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 12, 13);
        tex.refresh();
      }
    }
  }

  private generateWeaponTextures(): void {
    // Code Brackets projectile
    {
      const tex = this.textures.createCanvas('proj_code_brackets', 28, 28);
      if (tex) {
        const ctx = tex.getContext();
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
    }

    // Palette Swirl paint orb (white base so we can tint each orb a bright paint color)
    {
      const tex = this.textures.createCanvas('proj_paint_orb', 28, 28);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.arc(14, 14, 13, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#090d0e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(14, 14, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glossy specular dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(11, 11, 2.8, 0, Math.PI * 2);
        ctx.fill();
        tex.refresh();
      }
    }

    // Masterpiece evolution paint trail splat (white base for tinting)
    {
      const tex = this.textures.createCanvas('proj_paint_trail', 36, 36);
      if (tex) {
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(18, 18, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(15, 16, 7, 0, Math.PI * 2);
        ctx.arc(23, 21, 5, 0, Math.PI * 2);
        ctx.fill();
        tex.refresh();
      }
    }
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

  private generatePickupTextures(): void {
    const makeBadge = (
      key: string,
      bgHex: string,
      ringHex: string,
      glyph: string,
      glyphColor = '#090d0e'
    ) => {
      const tex = this.textures.createCanvas(key, 32, 32);
      if (!tex) return;
      const ctx = tex.getContext();
      ctx.fillStyle = bgHex;
      ctx.strokeStyle = ringHex;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(16, 16, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = glyphColor;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, 16, 17);
      tex.refresh();
    };

    makeBadge('pickup_rubber_duck', '#ffd24c', '#fff3b8', 'DUK', '#181408');
    makeBadge('pickup_coffee', '#d98c4a', '#ffe0b5', 'CUP', '#170d06');
    makeBadge('pickup_commit', '#4fbdf5', '#d4f3ff', 'GIT', '#071620');

    // Hotfix Chest (gold box with cross/star)
    const chest = this.textures.createCanvas('pickup_hotfix_chest', 36, 36);
    if (chest) {
      const ctx = chest.getContext();
      ctx.fillStyle = 'rgba(255, 213, 74, 0.28)';
      ctx.beginPath();
      ctx.arc(18, 18, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e6a82e';
      ctx.strokeStyle = '#090d0e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(6, 9, 24, 19, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff0a6';
      ctx.fillRect(6, 16, 24, 4);
      ctx.fillRect(15, 13, 6, 10);
      ctx.strokeRect(15, 13, 6, 10);
      chest.refresh();
    }
  }

  private generateHudIcons(): void {
    const makeIcon = (key: string, accent: string, glyph: string) => {
      const tex = this.textures.createCanvas(key, 28, 28);
      if (!tex) return;
      const ctx = tex.getContext();
      ctx.fillStyle = '#132226';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(2, 2, 24, 24, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, 14, 15);
      tex.refresh();
    };

    // Weapon icons
    makeIcon('icon_weapon_code_brackets', '#56f09f', '{}');
    makeIcon('icon_weapon_palette_swirl', '#ff77c8', 'O*');
    makeIcon('icon_weapon_soundwave_pulse', '#5cc8ff', '(())');

    // Passive icons
    makeIcon('icon_passive_coffee_mug', '#e6a15c', 'CF');
    makeIcon('icon_passive_second_monitor', '#73d8ff', '2M');
    makeIcon('icon_passive_headphones', '#ff7b89', 'HP');
    makeIcon('icon_passive_test_coverage', '#6ef7b2', 'TC');
    makeIcon('icon_passive_standup_notes', '#f7e06e', 'CD');
    makeIcon('icon_passive_rubber_duck', '#ffd24c', 'RD');
    makeIcon('icon_passive_energy_drink', '#7bff80', 'ED');

    // Sound on/off HUD icons
    const makeSpeaker = (key: string, muted: boolean) => {
      const tex = this.textures.createCanvas(key, 26, 26);
      if (!tex) return;
      const ctx = tex.getContext();
      ctx.fillStyle = muted ? '#7e9491' : '#6ef7b2';
      ctx.beginPath();
      ctx.moveTo(4, 10);
      ctx.lineTo(9, 10);
      ctx.lineTo(14, 5);
      ctx.lineTo(14, 21);
      ctx.lineTo(9, 16);
      ctx.lineTo(4, 16);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = muted ? '#ff6b78' : '#6ef7b2';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      if (muted) {
        ctx.beginPath();
        ctx.moveTo(17, 9);
        ctx.lineTo(23, 17);
        ctx.moveTo(23, 9);
        ctx.lineTo(17, 17);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(14, 13, 5, -0.35 * Math.PI, 0.35 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(14, 13, 8.5, -0.35 * Math.PI, 0.35 * Math.PI);
        ctx.stroke();
      }
      tex.refresh();
    };
    makeSpeaker('icon_sound_on', false);
    makeSpeaker('icon_sound_off', true);
  }

  private generateDecorTextures(): void {
    const desk = this.make.graphics({ x: 0, y: 0 });
    desk.fillStyle(0x1b272c, 1);
    desk.lineStyle(2, 0x2c4240, 1);
    desk.fillRoundedRect(2, 2, 116, 56, 6);
    desk.strokeRoundedRect(2, 2, 116, 56, 6);

    desk.fillStyle(0x0c191a, 1);
    desk.lineStyle(2, 0x3b6e5c, 1);
    desk.fillRect(14, 10, 40, 14);
    desk.strokeRect(14, 10, 40, 14);
    desk.fillRect(64, 10, 40, 14);
    desk.strokeRect(64, 10, 40, 14);

    desk.fillStyle(0x28383f, 1);
    desk.fillRect(34, 34, 48, 14);
    // Tiny glowing code lines on monitors & coffee mug
    desk.fillStyle(0x56f09f, 0.7);
    desk.fillRect(18, 14, 22, 2);
    desk.fillRect(18, 18, 15, 2);
    desk.fillStyle(0x5cc8ff, 0.7);
    desk.fillRect(68, 14, 26, 2);
    desk.fillRect(68, 18, 18, 2);
    desk.fillStyle(0xe6a15c, 0.9);
    desk.fillCircle(102, 40, 5);
    desk.generateTexture('deco_desk', 120, 60);
    desk.destroy();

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

    // Studio QA Monitor Rack / Blueprint Terminal
    const rack = this.make.graphics({ x: 0, y: 0 });
    rack.fillStyle(0x142024, 1);
    rack.lineStyle(2, 0x2d4d47, 1);
    rack.fillRoundedRect(2, 2, 76, 52, 6);
    rack.strokeRoundedRect(2, 2, 76, 52, 6);
    rack.fillStyle(0x0b1718, 1);
    rack.fillRect(8, 8, 64, 24);
    rack.lineStyle(1, 0x458070, 0.9);
    rack.strokeRect(8, 8, 64, 24);
    rack.fillStyle(0x6ef7b2, 0.8);
    rack.fillRect(13, 14, 30, 2);
    rack.fillStyle(0xffd54a, 0.8);
    rack.fillRect(13, 20, 44, 2);
    rack.fillStyle(0xff5e6c, 0.85);
    rack.fillCircle(16, 42, 3);
    rack.fillStyle(0x6ef7b2, 0.85);
    rack.fillCircle(28, 42, 3);
    rack.fillStyle(0x5cc8ff, 0.85);
    rack.fillCircle(40, 42, 3);
    rack.generateTexture('deco_monitor_rack', 80, 56);
    rack.destroy();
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
