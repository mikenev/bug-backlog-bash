import Phaser from 'phaser';
import { MVP_WEAPON_LIST, WEAPONS, type WeaponId } from '../data/weapons';
import { qaHook } from '../systems/QAHook';
import { loadBestRecords } from '../systems/Storage';

function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export class TitleScene extends Phaser.Scene {
  private selectedWeapon: WeaponId = 'code_brackets';
  private cardBorders = new Map<WeaponId, Phaser.GameObjects.Rectangle>();
  private noteText?: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'Title' });
  }

  create(): void {
    qaHook.setActiveScene('Title');
    qaHook.registerGameBridge(null);

    const { width, height } = this.scale;
    const cx = width * 0.5;

    // Background grid
    this.add.tileSprite(0, 0, width, height, 'floor_grid').setOrigin(0, 0);

    // Director preview icon
    this.add.image(cx, Math.max(58, height * 0.11), 'director').setScale(1.6);

    // Title & subtitle
    this.add
      .text(cx, Math.max(108, height * 0.2), 'BUG BACKLOG BASH', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#6ef7b2',
        stroke: '#08120e',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, Math.max(144, height * 0.265), 'Auto-fire studio tools. Clear the QA backlog.', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        color: '#a8cfc0',
      })
      .setOrigin(0.5);

    // Best records if present
    const best = loadBestRecords();
    if (best.bestTime > 0 || best.bestKills > 0) {
      this.add
        .text(
          cx,
          Math.max(170, height * 0.31),
          `BEST RUN: ${formatTime(best.bestTime)}   |   MOST BUGS CLOSED: ${best.bestKills}`,
          {
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: '13px',
            color: '#ffe27a',
          }
        )
        .setOrigin(0.5);
    }

    // Starting weapon picker
    const cardsY = Math.max(295, height * 0.52);
    this.add
      .text(cx, cardsY - 96, 'SELECT STARTING STUDIO TOOL', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#d8f5e3',
      })
      .setOrigin(0.5);

    this.cardBorders.clear();
    const cardW = Math.min(250, Math.floor((width - 96) / 3));
    const cardH = 148;
    const gap = 20;
    const totalW = cardW * 3 + gap * 2;
    const startX = cx - totalW * 0.5 + cardW * 0.5;

    MVP_WEAPON_LIST.forEach((wid, idx) => {
      const def = WEAPONS[wid];
      const x = startX + idx * (cardW + gap);

      const bg = this.add
        .rectangle(x, cardsY, cardW, cardH, 0x132024, 0.95)
        .setStrokeStyle(3, wid === this.selectedWeapon ? def.accentColor : 0x2b4540)
        .setInteractive({ useHandCursor: true });

      this.cardBorders.set(wid, bg);

      this.add
        .text(x, cardsY - 46, def.name, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '17px',
          fontStyle: 'bold',
          color: `#${def.accentColor.toString(16).padStart(6, '0')}`,
        })
        .setOrigin(0.5);

      this.add
        .text(x, cardsY - 22, def.role, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          color: '#9ec4b7',
        })
        .setOrigin(0.5);

      this.add
        .text(x, cardsY + 14, def.description, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          color: '#d6ebe2',
          align: 'center',
          wordWrap: { width: cardW - 22 },
        })
        .setOrigin(0.5);

      const badgeLabel = def.implementedInM1 ? 'READY (M1)' : 'COMING IN M2';
      const badgeColor = def.implementedInM1 ? '#6ef7b2' : '#96a9a3';
      this.add
        .text(x, cardsY + 54, badgeLabel, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: badgeColor,
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => this.selectWeapon(wid));
    });

    this.noteText = this.add
      .text(cx, cardsY + 94, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '12px',
        color: '#ffd86b',
      })
      .setOrigin(0.5);

    // Start button
    const btnY = Math.min(height - 78, cardsY + 142);
    const startBtn = this.add
      .rectangle(cx, btnY, 240, 50, 0x26b873, 1)
      .setStrokeStyle(3, 0x8effc8)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(cx, btnY, 'START RUN', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#071710',
      })
      .setOrigin(0.5);

    startBtn.on('pointerover', () => startBtn.setFillStyle(0x3ce092));
    startBtn.on('pointerout', () => startBtn.setFillStyle(0x26b873));
    startBtn.on('pointerdown', () => this.startRun());

    // Controls footer
    this.add
      .text(
        cx,
        height - 24,
        'Move: WASD / Arrows / Touch Joystick   |   Pause: Esc / P   |   Level-Up: 1 / 2 / 3 & R Reroll',
        {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          color: '#7da397',
        }
      )
      .setOrigin(0.5);

    this.input.keyboard?.on('keydown-ENTER', this.startRun, this);
    this.input.keyboard?.on('keydown-SPACE', this.startRun, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ENTER', this.startRun, this);
      this.input.keyboard?.off('keydown-SPACE', this.startRun, this);
    });
  }

  private selectWeapon(wid: WeaponId): void {
    this.selectedWeapon = wid;
    for (const [id, rect] of this.cardBorders.entries()) {
      const def = WEAPONS[id];
      rect.setStrokeStyle(3, id === wid ? def.accentColor : 0x2b4540);
    }
    if (!WEAPONS[wid].implementedInM1) {
      this.noteText?.setText(
        `${WEAPONS[wid].name} arrives in M2 — M1 runs start with Code Brackets.`
      );
    } else {
      this.noteText?.setText('');
    }
  }

  private startRun(): void {
    this.scene.start('Game', { startingWeapon: this.selectedWeapon });
  }
}
