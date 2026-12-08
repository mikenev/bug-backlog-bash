import Phaser from 'phaser';
import { MVP_WEAPON_LIST, WEAPONS, type WeaponId } from '../data/weapons';
import { audioSystem } from '../systems/AudioSystem';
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
    this.add.image(cx, Math.max(54, height * 0.1), 'director').setScale(1.6);

    // Title & subtitle
    this.add
      .text(cx, Math.max(104, height * 0.19), 'BUG BACKLOG BASH', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#6ef7b2',
        stroke: '#08120e',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, Math.max(140, height * 0.255), 'Auto-fire studio tools. Clear the QA backlog.', {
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
          Math.max(166, height * 0.3),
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
    const cardsY = Math.max(296, height * 0.52);
    this.add
      .text(cx, cardsY - 102, 'SELECT STARTING STUDIO TOOL', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#d8f5e3',
      })
      .setOrigin(0.5);

    this.cardBorders.clear();
    const cardW = Math.min(256, Math.floor((width - 96) / 3));
    const cardH = 160;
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

      // Weapon icon
      this.add.image(x, cardsY - 54, def.iconKey).setScale(1.15);

      this.add
        .text(x, cardsY - 24, def.name, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: `#${def.accentColor.toString(16).padStart(6, '0')}`,
        })
        .setOrigin(0.5);

      this.add
        .text(x, cardsY - 4, def.role, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '11px',
          color: '#9ec4b7',
        })
        .setOrigin(0.5);

      this.add
        .text(x, cardsY + 34, def.description, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          color: '#d6ebe2',
          align: 'center',
          wordWrap: { width: cardW - 22 },
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => this.selectWeapon(wid));
    });

    // Start button
    const btnY = Math.min(height - 74, cardsY + 132);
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
        'Move: WASD / Arrows / Touch Joystick   |   Pause: Esc / P   |   Mute: M   |   Level-Up: 1-4 & R Reroll',
        {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          color: '#7da397',
        }
      )
      .setOrigin(0.5);

    // Top-right Mute icon button
    const muteBtn = this.add
      .rectangle(width - 34, 28, 38, 34, 0x132226, 0.92)
      .setStrokeStyle(2, 0x457367)
      .setInteractive({ useHandCursor: true });
    const muteIcon = this.add.image(
      width - 34,
      28,
      audioSystem.isMuted ? 'icon_sound_off' : 'icon_sound_on'
    );
    muteBtn.on('pointerdown', () => audioSystem.toggleMute());
    const unsubMute = audioSystem.onMuteChange((muted) => {
      muteIcon.setTexture(muted ? 'icon_sound_off' : 'icon_sound_on');
    });

    const toggleMute = () => audioSystem.toggleMute();
    this.input.keyboard?.on('keydown-ENTER', this.startRun, this);
    this.input.keyboard?.on('keydown-SPACE', this.startRun, this);
    this.input.keyboard?.on('keydown-M', toggleMute);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubMute();
      this.input.keyboard?.off('keydown-ENTER', this.startRun, this);
      this.input.keyboard?.off('keydown-SPACE', this.startRun, this);
      this.input.keyboard?.off('keydown-M', toggleMute);
    });
  }

  private selectWeapon(wid: WeaponId): void {
    audioSystem.playUiClick();
    this.selectedWeapon = wid;
    for (const [id, rect] of this.cardBorders.entries()) {
      const def = WEAPONS[id];
      rect.setStrokeStyle(3, id === wid ? def.accentColor : 0x2b4540);
    }
  }

  private startRun(): void {
    audioSystem.playUiClick();
    this.scene.start('Game', { startingWeapon: this.selectedWeapon });
  }
}
