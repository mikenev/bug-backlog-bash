import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import type { PlayerState, UpgradeChoice } from '../systems/PlayerState';
import { qaHook } from '../systems/QAHook';

interface LevelUpSceneData {
  playerState: PlayerState;
  onComplete: () => void;
}

export class LevelUpScene extends Phaser.Scene {
  private playerState!: PlayerState;
  private onComplete!: () => void;
  private choices: UpgradeChoice[] = [];
  private rerollUsed = false;
  private uiContainer?: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'LevelUp' });
  }

  init(data: LevelUpSceneData): void {
    this.playerState = data.playerState;
    this.onComplete = data.onComplete;
    this.rerollUsed = false;
  }

  create(): void {
    qaHook.setActiveScene('LevelUp');
    audioSystem.playLevelUp();
    this.choices = this.playerState.rollUpgradeChoices(3);
    this.renderOverlay();

    const kb = this.input.keyboard;
    kb?.on('keydown-ONE', this.onKey1, this);
    kb?.on('keydown-TWO', this.onKey2, this);
    kb?.on('keydown-THREE', this.onKey3, this);
    kb?.on('keydown-FOUR', this.onKey4, this);
    kb?.on('keydown-R', this.onKeyR, this);
    kb?.on('keydown-M', this.onKeyM, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.off('keydown-ONE', this.onKey1, this);
      kb?.off('keydown-TWO', this.onKey2, this);
      kb?.off('keydown-THREE', this.onKey3, this);
      kb?.off('keydown-FOUR', this.onKey4, this);
      kb?.off('keydown-R', this.onKeyR, this);
      kb?.off('keydown-M', this.onKeyM, this);
    });
  }

  private onKey1(): void {
    this.pickChoice(0);
  }
  private onKey2(): void {
    this.pickChoice(1);
  }
  private onKey3(): void {
    this.pickChoice(2);
  }
  private onKey4(): void {
    this.pickChoice(3);
  }
  private onKeyR(): void {
    this.handleReroll();
  }
  private onKeyM(): void {
    audioSystem.toggleMute();
  }

  private renderOverlay(): void {
    this.uiContainer?.destroy(true);

    const { width, height } = this.scale;
    const cx = width * 0.5;
    const cy = height * 0.5;

    const items: Phaser.GameObjects.GameObject[] = [];

    const scrim = this.add.rectangle(cx, cy, width, height, 0x050b0c, 0.78);
    items.push(scrim);

    const title = this.add
      .text(cx, Math.max(58, cy - 172), `LEVEL UP!  (LV ${this.playerState.level})`, {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#6ef7b2',
        stroke: '#07120e',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    items.push(title);

    const pendingNote =
      this.playerState.pendingLevelUps > 1
        ? `   (${this.playerState.pendingLevelUps} upgrades queued)`
        : '';
    const keysHint = this.choices.length > 3 ? '1 / 2 / 3 / 4' : '1 / 2 / 3';
    const subtitle = this.add
      .text(cx, Math.max(92, cy - 134), `Choose 1 upgrade: click a card or press ${keysHint}${pendingNote}`, {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '14px',
        color: '#b5d9ca',
      })
      .setOrigin(0.5);
    items.push(subtitle);

    const cardCount = this.choices.length;
    const gap = cardCount > 3 ? 16 : 20;
    const maxCardW = cardCount > 3 ? 236 : 250;
    const cardW = Math.min(maxCardW, Math.floor((width - 72 - gap * (cardCount - 1)) / cardCount));
    const cardH = 204;
    const totalW = cardW * cardCount + gap * (cardCount - 1);
    const startX = cx - totalW * 0.5 + cardW * 0.5;
    const cardY = cy + 6;

    this.choices.forEach((choice, idx) => {
      const x = startX + idx * (cardW + gap);
      const isGold = Boolean(choice.isGold);
      const hexColor = `#${choice.accentColor.toString(16).padStart(6, '0')}`;
      const baseFill = isGold ? 0x2b2310 : 0x132226;
      const hoverFill = isGold ? 0x3e3214 : 0x1c343a;

      const bg = this.add
        .rectangle(x, cardY, cardW, cardH, baseFill, 0.98)
        .setStrokeStyle(isGold ? 4 : 3, choice.accentColor)
        .setInteractive({ useHandCursor: true });

      bg.on('pointerover', () => bg.setFillStyle(hoverFill));
      bg.on('pointerout', () => bg.setFillStyle(baseFill));
      bg.on('pointerdown', () => this.pickChoice(idx));

      const keyBadge = this.add
        .text(x - cardW * 0.5 + 14, cardY - cardH * 0.5 + 12, `[${idx + 1}]`, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color: hexColor,
        })
        .setOrigin(0, 0);

      if (isGold) {
        const evoTag = this.add
          .text(x + cardW * 0.5 - 12, cardY - cardH * 0.5 + 12, '★ GOLD', {
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ffe878',
          })
          .setOrigin(1, 0);
        items.push(evoTag);
      }

      if (choice.iconKey) {
        const icon = this.add.image(x, cardY - 64, choice.iconKey).setScale(1.1);
        items.push(icon);
      }

      const cardTitle = this.add
        .text(x, cardY - 30, choice.title, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: hexColor,
          align: 'center',
          wordWrap: { width: cardW - 24 },
        })
        .setOrigin(0.5);

      const cardSub = this.add
        .text(x, cardY - 2, choice.subtitle, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#e6fff2',
        })
        .setOrigin(0.5);

      const cardDesc = this.add
        .text(x, cardY + 42, choice.description, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '12px',
          color: '#b8d7ca',
          align: 'center',
          wordWrap: { width: cardW - 24 },
        })
        .setOrigin(0.5);

      items.push(bg, keyBadge, cardTitle, cardSub, cardDesc);
    });

    // Reroll button (1 per level)
    const rerollY = Math.min(height - 52, cardY + cardH * 0.5 + 46);
    const rerollFill = this.rerollUsed ? 0x263236 : 0x224a42;
    const rerollStroke = this.rerollUsed ? 0x45585e : 0x6ef7b2;
    const rerollBtn = this.add
      .rectangle(cx, rerollY, 210, 40, rerollFill, 1)
      .setStrokeStyle(2, rerollStroke);

    if (!this.rerollUsed) {
      rerollBtn.setInteractive({ useHandCursor: true });
      rerollBtn.on('pointerover', () => rerollBtn.setFillStyle(0x2e6459));
      rerollBtn.on('pointerout', () => rerollBtn.setFillStyle(0x224a42));
      rerollBtn.on('pointerdown', () => this.handleReroll());
    }

    const rerollLabel = this.add
      .text(cx, rerollY, this.rerollUsed ? 'REROLL USED' : 'REROLL (R)', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: this.rerollUsed ? '#7d9298' : '#d8fff0',
      })
      .setOrigin(0.5);

    items.push(rerollBtn, rerollLabel);
    this.uiContainer = this.add.container(0, 0, items);
  }

  private handleReroll(): void {
    if (this.rerollUsed) return;
    audioSystem.playUiClick();
    this.rerollUsed = true;
    this.choices = this.playerState.rollUpgradeChoices(3);
    this.renderOverlay();
  }

  private pickChoice(index: number): void {
    const choice = this.choices[index];
    if (!choice) return;

    if (choice.kind === 'evolution') {
      audioSystem.playEvolution();
    } else {
      audioSystem.playUiClick();
    }

    this.playerState.applyChoice(choice);
    this.playerState.pendingLevelUps = Math.max(0, this.playerState.pendingLevelUps - 1);

    if (this.playerState.pendingLevelUps > 0) {
      // Multi-level-up in one frame: show next choice in sequence
      this.rerollUsed = false;
      this.choices = this.playerState.rollUpgradeChoices(3);
      this.renderOverlay();
    } else {
      const done = this.onComplete;
      this.scene.stop('LevelUp');
      done();
    }
  }
}
