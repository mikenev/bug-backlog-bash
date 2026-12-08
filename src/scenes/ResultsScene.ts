import Phaser from 'phaser';
import type { WeaponId } from '../data/weapons';
import { audioSystem } from '../systems/AudioSystem';
import { qaHook } from '../systems/QAHook';
import { loadBestRecords, saveBestRecords } from '../systems/Storage';

interface ResultsSceneData {
  result: 'win' | 'lose';
  time: number;
  kills: number;
  level: number;
  startingWeapon?: WeaponId;
  weapons?: Record<string, number>;
  passives?: Record<string, number>;
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class ResultsScene extends Phaser.Scene {
  private dataPayload: ResultsSceneData = {
    result: 'lose',
    time: 0,
    kills: 0,
    level: 1,
  };

  constructor() {
    super({ key: 'Results' });
  }

  init(data?: ResultsSceneData): void {
    this.dataPayload = data ?? { result: 'lose', time: 0, kills: 0, level: 1 };
  }

  create(): void {
    const { result, time, kills, level, weapons, passives } = this.dataPayload;
    qaHook.setActiveScene('Results');
    qaHook.registerGameBridge(null);
    qaHook.setResult(result, {
      time: Number(time.toFixed(2)),
      hp: result === 'win' ? 1 : 0,
      level,
      xp: 0,
      enemyCount: 0,
      kills,
      weapons: weapons ?? {},
      passives: passives ?? {},
      bossAlive: false,
    });

    const prevBest = loadBestRecords();
    const isNewBestTime = Math.floor(time) > prevBest.bestTime && Math.floor(time) > 0;
    const isNewBestKills = kills > prevBest.bestKills && kills > 0;
    const best = saveBestRecords(time, kills);
    const { width, height } = this.scale;
    const cx = width * 0.5;
    const cy = height * 0.5;

    this.add.tileSprite(0, 0, width, height, 'floor_grid').setOrigin(0, 0);

    const isWin = result === 'win';
    const accent = isWin ? 0x6ef7b2 : 0xff6b78;
    const accentHex = isWin ? '#6ef7b2' : '#ff6b78';
    const heading = isWin ? 'BUILD SHIPPED! (v1.0)' : 'BUILD BROKEN: stack trace';
    const subheading = isWin
      ? 'QA REPORT CARD  //  STATUS: PASSED — RELEASE BLOCKER CLOSED'
      : 'QA REPORT CARD  //  STATUS: FAILED — OVERWHELMED BY BACKLOG';

    this.add
      .rectangle(cx, cy, Math.min(580, width - 48), 380, 0x121f23, 0.96)
      .setStrokeStyle(3, accent);

    this.add
      .text(cx, cy - 144, heading, {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '28px',
        fontStyle: 'bold',
        color: accentHex,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy - 110, subheading, {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '11px',
        color: '#9fc4b6',
      })
      .setOrigin(0.5);

    const rows = [
      `TIME SURVIVED : ${formatTime(time)}`,
      `BUGS CLOSED   : ${kills}`,
      `LEVEL REACHED : ${level}`,
      `BUILD VERSION : ${isWin ? 'v1.0.0-shipped' : 'v1.0.0-rc1'}`,
      `BEST TIME     : ${formatTime(best.bestTime)}${isNewBestTime ? '  ★ NEW BEST!' : ''}`,
      `MOST CLOSED   : ${best.bestKills}${isNewBestKills ? '  ★ NEW BEST!' : ''}`,
    ];

    this.add
      .text(cx, cy - 4, rows.join('\n'), {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '16px',
        color: '#d8f5e3',
        lineSpacing: 9,
      })
      .setOrigin(0.5);

    const restartBtn = this.add
      .rectangle(cx - 108, cy + 136, 196, 44, 0x26b873, 1)
      .setStrokeStyle(2, 0x8effc8)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(cx - 108, cy + 136, 'RESTART (Enter)', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#071710',
      })
      .setOrigin(0.5);

    const titleBtn = this.add
      .rectangle(cx + 108, cy + 136, 160, 44, 0x26383e, 1)
      .setStrokeStyle(2, 0x7ca69a)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(cx + 108, cy + 136, 'TITLE', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#d8f5e3',
      })
      .setOrigin(0.5);

    const restart = () => {
      audioSystem.playUiClick();
      this.scene.start('Game', {
        startingWeapon: this.dataPayload.startingWeapon ?? 'code_brackets',
      });
    };
    const goTitle = () => {
      audioSystem.playUiClick();
      this.scene.start('Title');
    };
    const toggleMute = () => audioSystem.toggleMute();

    restartBtn.on('pointerdown', restart);
    titleBtn.on('pointerdown', goTitle);

    this.input.keyboard?.on('keydown-ENTER', restart);
    this.input.keyboard?.on('keydown-M', toggleMute);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ENTER', restart);
      this.input.keyboard?.off('keydown-M', toggleMute);
    });
  }
}
