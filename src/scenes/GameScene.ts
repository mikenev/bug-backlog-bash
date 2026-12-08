import Phaser from 'phaser';
import type { BossDef } from '../data/bosses';
import { PASSIVES, type PassiveId } from '../data/passives';
import type { SpecialPickupKind } from '../data/pickups';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  MAX_PASSIVES,
  MAX_WEAPONS,
  PLAYER_BASE_STATS,
} from '../data/player';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { audioSystem } from '../systems/AudioSystem';
import { DamageNumberSystem } from '../systems/DamageNumberSystem';
import { EnemySystem, type EnemyEntity } from '../systems/EnemySystem';
import { PickupSystem } from '../systems/PickupSystem';
import { PlayerState } from '../systems/PlayerState';
import { qaHook, type QAStateSnapshot } from '../systems/QAHook';
import { WeaponSystem } from '../systems/WeaponSystem';
import { XpSystem } from '../systems/XpSystem';

interface GameSceneData {
  startingWeapon?: WeaponId;
}

interface HudSlot {
  box: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
  levelText: Phaser.GameObjects.Text;
}

const FIXED_DT = 1 / 60;
const MAX_STEPS_PER_FRAME = 10;
const JOYSTICK_MAX_DIST = 48;
const JOYSTICK_DEADZONE = 6;
const BOSS_BAR_WIDTH = 340;

function formatTimer(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class GameScene extends Phaser.Scene {
  private playerState!: PlayerState;
  private playerSprite!: Phaser.GameObjects.Image;
  private enemySystem!: EnemySystem;
  private weaponSystem!: WeaponSystem;
  private xpSystem!: XpSystem;
  private pickupSystem!: PickupSystem;
  private damageNumbers!: DamageNumberSystem;

  private readonly contactBuffer: EnemyEntity[] = [];

  private elapsedTime = 0;
  private accumulator = 0;
  private simTimeScale = 1;
  private isPaused = false;
  private isLevelUpOpen = false;
  private isGameOver = false;
  private runResult: 'win' | 'lose' | null = null;
  private startingWeapon: WeaponId = 'code_brackets';
  private bossShakeCooldown = 0;
  private hurtFlashAlpha = 0;
  private toastTimer = 0;
  private unsubMute?: () => void;

  // Keyboard inputs
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  // Virtual touch joystick
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyVecX = 0;
  private joyVecY = 0;
  private joyBase!: Phaser.GameObjects.Image;
  private joyThumb!: Phaser.GameObjects.Image;

  // HUD elements
  private hpBarFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private xpBarFill!: Phaser.GameObjects.Rectangle;
  private xpText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private killsText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private weaponSlots: HudSlot[] = [];
  private passiveSlots: HudSlot[] = [];
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private bossBarLabel!: Phaser.GameObjects.Text;
  private muteIcon!: Phaser.GameObjects.Image;
  private hurtFlashRect!: Phaser.GameObjects.Rectangle;
  private pauseOverlay!: Phaser.GameObjects.Container;

  // DOM blur / orientation listeners
  private onWindowBlur = () => {
    if (!this.isPaused && !this.isLevelUpOpen && !this.isGameOver) {
      this.setPaused(true);
    }
  };
  private onVisibilityChange = () => {
    if (document.hidden && !this.isPaused && !this.isLevelUpOpen && !this.isGameOver) {
      this.setPaused(true);
    }
  };
  private onWindowResize = () => {
    const isCoarse =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)').matches;
    if (
      isCoarse &&
      window.innerHeight > window.innerWidth &&
      !this.isPaused &&
      !this.isLevelUpOpen &&
      !this.isGameOver
    ) {
      this.setPaused(true);
    }
  };

  constructor() {
    super({ key: 'Game' });
  }

  init(data?: GameSceneData): void {
    this.startingWeapon = data?.startingWeapon ?? 'code_brackets';
    this.elapsedTime = 0;
    this.accumulator = 0;
    this.simTimeScale = 1;
    this.isPaused = false;
    this.isLevelUpOpen = false;
    this.isGameOver = false;
    this.runResult = null;
    this.bossShakeCooldown = 0;
    this.hurtFlashAlpha = 0;
    this.toastTimer = 0;
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.weaponSlots = [];
    this.passiveSlots = [];
  }

  create(): void {
    qaHook.setActiveScene('Game');
    qaHook.setResult(null);

    this.playerState = new PlayerState(this.startingWeapon);

    // 1. Studio floor arena
    this.buildArena();

    // 2. Player (The Director)
    this.playerSprite = this.add
      .image(ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.5, 'director')
      .setDepth(20);

    // 3. Camera
    this.cameras.main.setBounds(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    this.cameras.main.startFollow(this.playerSprite, true, 0.14, 0.14);

    // 4. Gameplay systems
    const isMobile = this.sys.game.device.os.android || this.sys.game.device.os.iOS;
    this.enemySystem = new EnemySystem(this, isMobile);
    this.weaponSystem = new WeaponSystem(this);
    this.xpSystem = new XpSystem(this);
    this.pickupSystem = new PickupSystem(this);
    this.damageNumbers = new DamageNumberSystem(this);

    // 5. Controls
    this.setupInputs();
    this.setupVirtualJoystick();

    // 6. HUD & Pause overlay
    this.buildHud();
    this.buildPauseOverlay();
    this.updateHud();

    // 7. Blur-pause & orientation listeners + audio
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onWindowResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.game.events.on(Phaser.Core.Events.BLUR, this.onWindowBlur);

    audioSystem.startMusic();
    audioSystem.setBossMode(false);
    audioSystem.setIntensity(0);
    this.unsubMute = audioSystem.onMuteChange((muted) => {
      this.muteIcon?.setTexture(muted ? 'icon_sound_off' : 'icon_sound_on');
    });

    // 8. Register QA hook bridge
    this.registerQaBridge();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', this.onWindowBlur);
      window.removeEventListener('resize', this.onWindowResize);
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.game.events.off(Phaser.Core.Events.BLUR, this.onWindowBlur);
      this.unsubMute?.();
      this.unsubMute = undefined;
      audioSystem.stopMusic();
      qaHook.registerGameBridge(null);
    });
  }

  private buildArena(): void {
    this.add
      .tileSprite(0, 0, ARENA_WIDTH, ARENA_HEIGHT, 'floor_grid')
      .setOrigin(0, 0)
      .setDepth(0);

    const border = this.add.graphics().setDepth(3);
    border.lineStyle(6, 0x3bf09c, 0.6);
    border.strokeRect(4, 4, ARENA_WIDTH - 8, ARENA_HEIGHT - 8);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 54; i++) {
      const dx = 160 + rand() * (ARENA_WIDTH - 320);
      const dy = 160 + rand() * (ARENA_HEIGHT - 320);
      if (Math.hypot(dx - ARENA_WIDTH * 0.5, dy - ARENA_HEIGHT * 0.5) < 160) continue;

      const mod = i % 4;
      const key =
        mod === 0 ? 'deco_sticky_wall' : mod === 1 ? 'deco_monitor_rack' : 'deco_desk';
      this.add.image(dx, dy, key).setDepth(2).setAlpha(0.52);
    }
  }

  private setupInputs(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    this.cursors = kb.createCursorKeys();
    this.keys = {
      W: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };

    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown-M', () => {
      audioSystem.toggleMute();
      this.showToast(audioSystem.isMuted ? 'AUDIO MUTED' : 'AUDIO UNMUTED', '#a8cfc0');
    });
  }

  private setupVirtualJoystick(): void {
    this.joyBase = this.add
      .image(0, 0, 'joy_base')
      .setScrollFactor(0)
      .setDepth(120)
      .setVisible(false);
    this.joyThumb = this.add
      .image(0, 0, 'joy_thumb')
      .setScrollFactor(0)
      .setDepth(121)
      .setVisible(false);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isPaused || this.isLevelUpOpen || this.isGameOver) return;
      if (this.joyPointerId === null && pointer.x < this.scale.width * 0.5 && pointer.y > 60) {
        this.joyPointerId = pointer.id;
        this.joyOriginX = pointer.x;
        this.joyOriginY = pointer.y;
        this.joyVecX = 0;
        this.joyVecY = 0;
        this.joyBase.setPosition(pointer.x, pointer.y).setVisible(true);
        this.joyThumb.setPosition(pointer.x, pointer.y).setVisible(true);
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      const dx = pointer.x - this.joyOriginX;
      const dy = pointer.y - this.joyOriginY;
      const dist = Math.hypot(dx, dy);

      if (dist < JOYSTICK_DEADZONE) {
        this.joyVecX = 0;
        this.joyVecY = 0;
        this.joyThumb.setPosition(this.joyOriginX, this.joyOriginY);
      } else {
        const clamped = Math.min(dist, JOYSTICK_MAX_DIST);
        const nx = dx / dist;
        const ny = dy / dist;
        this.joyVecX = nx;
        this.joyVecY = ny;
        this.joyThumb.setPosition(
          this.joyOriginX + nx * clamped,
          this.joyOriginY + ny * clamped
        );
      }
    });

    const releaseJoy = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      this.resetJoystick();
    };
    this.input.on('pointerup', releaseJoy);
    this.input.on('pointerupoutside', releaseJoy);
  }

  private resetJoystick(): void {
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyBase.setVisible(false);
    this.joyThumb.setVisible(false);
  }

  private createHudSlotRow(
    startX: number,
    startY: number,
    count: number,
    borderColor: number
  ): HudSlot[] {
    const slots: HudSlot[] = [];
    const slotSize = 32;
    const gap = 6;
    for (let i = 0; i < count; i++) {
      const cx = startX + i * (slotSize + gap) + slotSize * 0.5;
      const cy = startY + slotSize * 0.5;
      const box = this.add
        .rectangle(cx, cy, slotSize, slotSize, 0x0f1a1d, 0.86)
        .setStrokeStyle(1.5, borderColor)
        .setScrollFactor(0)
        .setDepth(100);
      const icon = this.add
        .image(cx, cy - 2, 'icon_weapon_code_brackets')
        .setScale(0.86)
        .setScrollFactor(0)
        .setDepth(101)
        .setVisible(false);
      const levelText = this.add
        .text(cx + slotSize * 0.5 - 2, cy + slotSize * 0.5 - 1, '', {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#07100d',
          strokeThickness: 3,
        })
        .setOrigin(1, 1)
        .setScrollFactor(0)
        .setDepth(102)
        .setVisible(false);

      slots.push({ box, icon, levelText });
    }
    return slots;
  }

  private buildHud(): void {
    const { width, height } = this.scale;

    // Top-left HP bar
    const hpX = 18;
    const hpY = 16;
    const hpW = 200;
    const hpH = 20;

    this.add
      .rectangle(hpX, hpY, hpW, hpH, 0x101c1f, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x2f4d45)
      .setScrollFactor(0)
      .setDepth(100);

    this.hpBarFill = this.add
      .rectangle(hpX + 2, hpY + 2, hpW - 4, hpH - 4, 0x3ce08c, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(101);

    this.hpText = this.add
      .text(hpX + hpW * 0.5, hpY + hpH * 0.5, 'HP 100/100', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#07100d',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(102);

    this.levelText = this.add
      .text(hpX, hpY + 26, 'LV 1', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#6ef7b2',
        stroke: '#07100d',
        strokeThickness: 3,
      })
      .setScrollFactor(0)
      .setDepth(102);

    this.statusText = this.add
      .text(hpX + 60, hpY + 28, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd86b',
        stroke: '#07100d',
        strokeThickness: 3,
      })
      .setScrollFactor(0)
      .setDepth(102);

    // Weapon slots (4) and Passive slots (4)
    this.weaponSlots = this.createHudSlotRow(hpX, hpY + 48, MAX_WEAPONS, 0x3f7062);
    this.passiveSlots = this.createHudSlotRow(hpX, hpY + 86, MAX_PASSIVES, 0x355466);

    // Top-center Timer
    this.timerText = this.add
      .text(width * 0.5, 16, '00:00', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#e5fff2',
        stroke: '#07100d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(102);

    // Boss health bar (top-center, below timer)
    const bossY = 54;
    const bossBg = this.add
      .rectangle(width * 0.5, bossY, BOSS_BAR_WIDTH, 18, 0x160d10, 0.92)
      .setStrokeStyle(2, 0xff5e6c)
      .setScrollFactor(0);
    this.bossBarFill = this.add
      .rectangle(width * 0.5 - (BOSS_BAR_WIDTH - 4) * 0.5, bossY, BOSS_BAR_WIDTH - 4, 14, 0xff4c5b, 1)
      .setOrigin(0, 0.5)
      .setScrollFactor(0);
    this.bossBarLabel = this.add
      .text(width * 0.5, bossY, 'BOSS', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#090909',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.bossBarContainer = this.add
      .container(0, 0, [bossBg, this.bossBarFill, this.bossBarLabel])
      .setDepth(104)
      .setVisible(false);

    // Floating event toast banner
    this.toastText = this.add
      .text(width * 0.5, 80, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffe27a',
        stroke: '#07100d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(105)
      .setVisible(false);

    // Top-right Kills, Mute button & Pause button
    const pauseBtn = this.add
      .rectangle(width - 34, 28, 36, 32, 0x132226, 0.9)
      .setStrokeStyle(2, 0x457367)
      .setScrollFactor(0)
      .setDepth(102)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(width - 34, 28, 'II', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#d8f5e3',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(103);

    pauseBtn.on('pointerdown', () => {
      audioSystem.playUiClick();
      this.togglePause();
    });

    const muteBtn = this.add
      .rectangle(width - 78, 28, 36, 32, 0x132226, 0.9)
      .setStrokeStyle(2, 0x457367)
      .setScrollFactor(0)
      .setDepth(102)
      .setInteractive({ useHandCursor: true });

    this.muteIcon = this.add
      .image(width - 78, 28, audioSystem.isMuted ? 'icon_sound_off' : 'icon_sound_on')
      .setScrollFactor(0)
      .setDepth(103);

    muteBtn.on('pointerdown', () => {
      audioSystem.toggleMute();
      this.showToast(audioSystem.isMuted ? 'AUDIO MUTED' : 'AUDIO UNMUTED', '#a8cfc0');
    });

    this.killsText = this.add
      .text(width - 110, 20, 'BUGS: 0', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#d8f5e3',
        stroke: '#07100d',
        strokeThickness: 3,
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(102);

    // Subtle red screen hurt flash overlay
    this.hurtFlashRect = this.add
      .rectangle(width * 0.5, height * 0.5, width, height, 0xff2a4b, 0)
      .setScrollFactor(0)
      .setDepth(95);

    // Bottom XP bar
    const xpH = 14;
    const xpY = height - xpH - 8;
    const xpW = width - 24;

    this.add
      .rectangle(12, xpY, xpW, xpH, 0x101c1f, 0.92)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x2b4a42)
      .setScrollFactor(0)
      .setDepth(100);

    this.xpBarFill = this.add
      .rectangle(14, xpY + 2, 0, xpH - 4, 0x56f09f, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(101);

    this.xpText = this.add
      .text(width * 0.5, xpY + xpH * 0.5, 'XP 0 / 10', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#07100d',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(102);
  }

  private showToast(message: string, color = '#ffe27a'): void {
    this.toastText.setText(message);
    this.toastText.setColor(color);
    this.toastText.setAlpha(1);
    this.toastText.setVisible(true);
    this.toastTimer = 2.6;
  }

  private buildPauseOverlay(): void {
    const { width, height } = this.scale;
    const cx = width * 0.5;
    const cy = height * 0.5;

    const scrim = this.add
      .rectangle(cx, cy, width, height, 0x050a0b, 0.72)
      .setScrollFactor(0);
    const panel = this.add
      .rectangle(cx, cy, 320, 230, 0x132024, 0.98)
      .setStrokeStyle(3, 0x6ef7b2)
      .setScrollFactor(0);
    const title = this.add
      .text(cx, cy - 72, 'PAUSED', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#6ef7b2',
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    const makeBtn = (y: number, label: string, fill: number, onClick: () => void) => {
      const rect = this.add
        .rectangle(cx, y, 220, 40, fill, 1)
        .setStrokeStyle(2, 0x8effc8)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(cx, y, label, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#071710',
        })
        .setOrigin(0.5)
        .setScrollFactor(0);
      rect.on('pointerdown', onClick);
      return [rect, txt];
    };

    const resumeBtn = makeBtn(cy - 10, 'RESUME (Esc/P)', 0x3ce092, () => this.setPaused(false));
    const restartBtn = makeBtn(cy + 42, 'RESTART RUN', 0x5cc8ff, () => {
      this.scene.restart({ startingWeapon: this.startingWeapon });
    });
    const titleBtn = makeBtn(cy + 94, 'TITLE SCREEN', 0x9aa4ad, () => {
      this.scene.start('Title');
    });

    this.pauseOverlay = this.add
      .container(0, 0, [scrim, panel, title, ...resumeBtn, ...restartBtn, ...titleBtn])
      .setDepth(200)
      .setVisible(false);
  }

  private togglePause(): void {
    if (this.isLevelUpOpen || this.isGameOver) return;
    this.setPaused(!this.isPaused);
  }

  private setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.pauseOverlay.setVisible(paused);
    audioSystem.setMusicPaused(paused);
    if (paused) {
      this.resetJoystick();
    }
  }

  update(_time: number, delta: number): void {
    if (this.isPaused || this.isLevelUpOpen || this.isGameOver) {
      return;
    }

    const dtSeconds = Math.min(delta / 1000, 0.1) * this.simTimeScale;
    this.accumulator += dtSeconds;

    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      this.accumulator -= FIXED_DT;
      this.fixedUpdate(FIXED_DT);
      steps += 1;
      if (this.isLevelUpOpen || this.isGameOver) {
        this.accumulator = 0;
        break;
      }
    }

    this.updateHud();
  }

  private fixedUpdate(dt: number): void {
    this.elapsedTime += dt;

    if (this.bossShakeCooldown > 0) {
      this.bossShakeCooldown = Math.max(0, this.bossShakeCooldown - dt);
    }
    if (this.hurtFlashAlpha > 0) {
      this.hurtFlashAlpha = Math.max(0, this.hurtFlashAlpha - dt * 1.4);
      this.hurtFlashRect.setFillStyle(0xff2a4b, this.hurtFlashAlpha);
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText.setVisible(false);
      } else if (this.toastTimer < 0.6) {
        this.toastText.setAlpha(this.toastTimer / 0.6);
      }
    }

    // Update music intensity & boss layer
    audioSystem.setIntensity(this.elapsedTime / 60);
    audioSystem.setBossMode(this.enemySystem.hasActiveBoss());

    // 1. Player timers (invuln, coffee buff, slow, regen)
    this.playerState.tickTimers(dt);

    // 2. Player movement (WASD / Arrows / Touch Joystick, normalized diagonal)
    let moveX = 0;
    let moveY = 0;

    if (this.cursors?.left.isDown || this.keys?.A.isDown) moveX -= 1;
    if (this.cursors?.right.isDown || this.keys?.D.isDown) moveX += 1;
    if (this.cursors?.up.isDown || this.keys?.W.isDown) moveY -= 1;
    if (this.cursors?.down.isDown || this.keys?.S.isDown) moveY += 1;

    if (moveX === 0 && moveY === 0 && (this.joyVecX !== 0 || this.joyVecY !== 0)) {
      moveX = this.joyVecX;
      moveY = this.joyVecY;
    }

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      const speed = this.playerState.moveSpeed;
      const nx = (moveX / len) * speed * dt;
      const ny = (moveY / len) * speed * dt;
      this.playerSprite.x = Phaser.Math.Clamp(this.playerSprite.x + nx, 22, ARENA_WIDTH - 22);
      this.playerSprite.y = Phaser.Math.Clamp(this.playerSprite.y + ny, 22, ARENA_HEIGHT - 22);
    }

    // Visual blink on invuln or tint on slow/coffee
    if (this.playerState.invulnTimer > 0) {
      const blink = Math.floor(this.playerState.invulnTimer * 20) % 2 === 0;
      this.playerSprite.setAlpha(blink ? 0.45 : 1);
    } else if (this.playerSprite.alpha !== 1) {
      this.playerSprite.setAlpha(1);
    }

    if (this.playerState.slowTimer > 0) {
      this.playerSprite.setTint(0x9df58c);
    } else if (this.playerState.coffeeBuffTimer > 0) {
      this.playerSprite.setTint(0xffe194);
    } else {
      this.playerSprite.clearTint();
    }

    // 3. Enemies & bosses update + spatial hash rebuild
    const px = this.playerSprite.x;
    const py = this.playerSprite.y;
    let projectileHitDamage = 0;
    this.enemySystem.update(
      dt,
      this.elapsedTime,
      px,
      py,
      (bossDef: BossDef) => this.handleBossSpawned(bossDef),
      (_boss: EnemyEntity, phase: number) => this.handleBossPhaseChange(phase),
      (dmg: number) => {
        projectileHitDamage = Math.max(projectileHitDamage, dmg);
      }
    );

    // Memory Leak puddle slow check
    if (this.enemySystem.isPlayerInPuddle(px, py, PLAYER_BASE_STATS.hitboxRadius)) {
      this.playerState.applySlow(2.0);
    }

    // 4. Player contact & enemy projectile damage
    if (projectileHitDamage > 0 && this.playerState.invulnTimer <= 0) {
      if (this.applyPlayerDamage(projectileHitDamage)) {
        return;
      }
    }

    const touching = this.enemySystem.queryRadius(
      px,
      py,
      PLAYER_BASE_STATS.hitboxRadius,
      this.contactBuffer
    );
    if (touching.length > 0 && this.playerState.invulnTimer <= 0) {
      if (this.applyPlayerDamage(touching[0].contactDamage)) {
        return;
      }
    }

    // 5. Auto-fire weapons & collisions
    this.weaponSystem.update(
      dt,
      px,
      py,
      this.playerState,
      this.enemySystem,
      this.damageNumbers,
      (enemy) => this.handleEnemyKilled(enemy),
      () => this.handleBossHit()
    );
    if (this.isGameOver) return;

    // 6. XP pickups magnet & collection
    const collectedXp = this.xpSystem.update(dt, px, py, this.playerState.pickupRadius);
    if (collectedXp > 0) {
      audioSystem.playPickup();
      this.playerState.addXp(collectedXp);
    }

    // 7. Studio pickups & Hotfix Chests
    this.pickupSystem.update(dt, px, py, (kind) => this.handleSpecialPickup(kind));

    // 8. Damage numbers
    this.damageNumbers.update(dt);

    // 9. Trigger level-up screen if pending
    if (this.playerState.pendingLevelUps > 0) {
      this.openLevelUp();
    }
  }

  private applyPlayerDamage(rawDamage: number): boolean {
    const hit = this.playerState.takeDamage(rawDamage);
    if (!hit) return false;
    audioSystem.playPlayerHurt();
    this.hurtFlashAlpha = 0.28;
    this.hurtFlashRect.setFillStyle(0xff2a4b, this.hurtFlashAlpha);
    this.cameras.main.shake(90, 0.004);
    if (this.playerState.hp <= 0) {
      this.triggerLose();
      return true;
    }
    return false;
  }

  private handleBossSpawned(bossDef: BossDef): void {
    audioSystem.playBossSpawn();
    this.cameras.main.shake(180, 0.005);
    if (bossDef.isFinalBoss) {
      this.showToast(`FINAL BOSS: ${bossDef.name.toUpperCase()} APPEARED!`, '#ffd54a');
    } else {
      this.showToast(`WARNING: MINI-BOSS ${bossDef.name.toUpperCase()} APPEARED!`, '#ff7b89');
    }
  }

  private handleBossPhaseChange(phase: number): void {
    audioSystem.playBossSpawn();
    this.cameras.main.shake(160, 0.005);
    if (phase === 2) {
      this.showToast('RELEASE BLOCKER PHASE 2: MEMORY LEAKS SUMMONED!', '#ffb347');
    } else if (phase === 3) {
      this.showToast('RELEASE BLOCKER PHASE 3: ERROR STORM!', '#ff4c5b');
    }
  }

  private handleBossHit(): void {
    if (this.bossShakeCooldown <= 0) {
      this.bossShakeCooldown = 0.14;
      this.cameras.main.shake(65, 0.0025);
    }
  }

  private handleEnemyKilled(enemy: EnemyEntity): void {
    this.playerState.kills += 1;
    this.xpSystem.spawn(enemy.x, enemy.y, enemy.xpDrop);

    if (enemy.isFinalBoss) {
      this.triggerWin();
      return;
    }

    if (enemy.isBoss) {
      this.pickupSystem.spawnHotfixChest(enemy.x + 18, enemy.y);
      this.showToast(`DEFEATED ${enemy.displayName.toUpperCase()}! Grab the Hotfix Chest!`, '#6ef7b2');
    } else {
      this.pickupSystem.maybeDropStudioPickup(enemy.x, enemy.y, this.cameras.main);
    }
  }

  private handleSpecialPickup(kind: SpecialPickupKind): void {
    audioSystem.playSpecialPickup();
    if (kind === 'rubber_duck') {
      const cleared = this.enemySystem.killAllNonBossOnScreen(this.cameras.main, (enemy) =>
        this.handleEnemyKilled(enemy)
      );
      this.cameras.main.shake(120, 0.004);
      this.showToast(`RUBBER DUCK! Debugged ${cleared} bugs on screen!`, '#ffd24c');
    } else if (kind === 'coffee') {
      this.playerState.applyCoffeeBuff();
      this.showToast('STUDIO COFFEE! +50% Speed & -30% Cooldowns (8s)', '#ffbe78');
    } else if (kind === 'commit') {
      this.xpSystem.magnetizeAll();
      this.showToast('GIT COMMIT! Pulling all log lines!', '#73d8ff');
    } else if (kind === 'hotfix_chest') {
      const msg = this.playerState.applyHotfixChest();
      this.showToast(msg, '#ffe27a');
    }
  }

  private openLevelUp(): void {
    if (this.isLevelUpOpen || this.isGameOver) return;
    this.isLevelUpOpen = true;
    this.resetJoystick();
    this.updateHud();
    audioSystem.setMusicPaused(true);

    this.scene.pause('Game');
    this.scene.launch('LevelUp', {
      playerState: this.playerState,
      onComplete: () => {
        this.isLevelUpOpen = false;
        qaHook.setActiveScene('Game');
        this.updateHud();
        audioSystem.setMusicPaused(false);
        this.scene.resume('Game');
      },
    });
  }

  private triggerWin(): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.runResult = 'win';
    this.isLevelUpOpen = false;
    this.resetJoystick();
    this.updateHud();
    audioSystem.stopMusic();
    audioSystem.playWin();

    if (this.scene.isActive('LevelUp')) {
      this.scene.stop('LevelUp');
    }

    const snapshot = this.getSnapshot();
    qaHook.setResult('win', snapshot);

    this.scene.start('Results', {
      result: 'win',
      time: this.elapsedTime,
      kills: this.playerState.kills,
      level: this.playerState.level,
      startingWeapon: this.startingWeapon,
      weapons: { ...this.playerState.weapons },
      passives: { ...this.playerState.passives },
    });
  }

  private triggerLose(): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.runResult = 'lose';
    this.isLevelUpOpen = false;
    this.resetJoystick();
    this.updateHud();
    audioSystem.stopMusic();
    audioSystem.playLose();

    if (this.scene.isActive('LevelUp')) {
      this.scene.stop('LevelUp');
    }

    const snapshot = this.getSnapshot();
    qaHook.setResult('lose', snapshot);

    this.scene.start('Results', {
      result: 'lose',
      time: this.elapsedTime,
      kills: this.playerState.kills,
      level: this.playerState.level,
      startingWeapon: this.startingWeapon,
      weapons: { ...this.playerState.weapons },
      passives: { ...this.playerState.passives },
    });
  }

  private updateHud(): void {
    const { width } = this.scale;
    const hpRatio = Phaser.Math.Clamp(this.playerState.hp / this.playerState.maxHp, 0, 1);
    this.hpBarFill.width = Math.max(0, 196 * hpRatio);
    this.hpBarFill.setFillStyle(hpRatio > 0.35 ? 0x3ce08c : 0xff5e6c);
    this.hpText.setText(
      `HP ${Math.ceil(this.playerState.hp)}/${Math.round(this.playerState.maxHp)}`
    );

    const xpRatio = Phaser.Math.Clamp(this.playerState.xp / this.playerState.xpToNext, 0, 1);
    this.xpBarFill.width = Math.max(0, (width - 28) * xpRatio);
    this.xpText.setText(
      `XP ${Math.floor(this.playerState.xp)} / ${this.playerState.xpToNext}`
    );

    this.levelText.setText(`LV ${this.playerState.level}`);
    this.timerText.setText(formatTimer(this.elapsedTime));
    this.killsText.setText(`BUGS: ${this.playerState.kills}`);

    // Status buff/debuff readout
    const statuses: string[] = [];
    if (this.playerState.coffeeBuffTimer > 0) {
      statuses.push(`COFFEE ${this.playerState.coffeeBuffTimer.toFixed(1)}s`);
    }
    if (this.playerState.slowTimer > 0) {
      statuses.push(`SLOW ${this.playerState.slowTimer.toFixed(1)}s`);
    }
    this.statusText.setText(statuses.join('  '));

    // Weapon slots
    const ownedWeapons = Object.entries(this.playerState.weapons).filter(
      ([, lv]) => typeof lv === 'number' && lv > 0
    ) as Array<[WeaponId, number]>;
    for (let i = 0; i < this.weaponSlots.length; i++) {
      const slot = this.weaponSlots[i];
      if (i < ownedWeapons.length) {
        const [wid, lv] = ownedWeapons[i];
        const def = WEAPONS[wid];
        const evolved = this.playerState.isEvolved(wid);
        slot.box.setStrokeStyle(evolved ? 2.5 : 1.5, evolved ? 0xffd54a : def.accentColor);
        slot.icon.setTexture(def.iconKey).setVisible(true);
        slot.levelText
          .setText(evolved ? 'EVO' : `L${lv}`)
          .setColor(evolved ? '#ffe45e' : '#ffffff')
          .setVisible(true);
      } else {
        slot.box.setStrokeStyle(1.5, 0x2a4540);
        slot.icon.setVisible(false);
        slot.levelText.setVisible(false);
      }
    }

    // Passive slots
    const ownedPassives = Object.entries(this.playerState.passives).filter(
      ([, lv]) => typeof lv === 'number' && lv > 0
    ) as Array<[PassiveId, number]>;
    for (let i = 0; i < this.passiveSlots.length; i++) {
      const slot = this.passiveSlots[i];
      if (i < ownedPassives.length) {
        const [pid, lv] = ownedPassives[i];
        const def = PASSIVES[pid];
        slot.box.setStrokeStyle(1.5, def.accentColor);
        slot.icon.setTexture(def.iconKey).setVisible(true);
        slot.levelText.setText(`L${lv}`).setVisible(true);
      } else {
        slot.box.setStrokeStyle(1.5, 0x263b47);
        slot.icon.setVisible(false);
        slot.levelText.setVisible(false);
      }
    }

    // Boss health bar
    const boss = this.enemySystem.getActiveBoss();
    if (boss) {
      this.bossBarContainer.setVisible(true);
      const ratio = Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
      this.bossBarFill.width = Math.max(0, (BOSS_BAR_WIDTH - 4) * ratio);
      const phaseTag = boss.isFinalBoss ? ` [P${boss.bossStage}]` : '';
      this.bossBarLabel.setText(
        `${boss.displayName.toUpperCase()}${phaseTag}  ${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`
      );
    } else {
      this.bossBarContainer.setVisible(false);
    }
  }

  private getSnapshot(): QAStateSnapshot {
    const weapons: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.playerState.weapons)) {
      if (typeof v === 'number') weapons[k] = v;
    }
    const passives: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.playerState.passives)) {
      if (typeof v === 'number') passives[k] = v;
    }
    return {
      scene: this.isLevelUpOpen ? 'LevelUp' : 'Game',
      time: Number(this.elapsedTime.toFixed(2)),
      hp: Math.round(this.playerState.hp),
      level: this.playerState.level,
      xp: Math.floor(this.playerState.xp),
      enemyCount: this.enemySystem.count,
      kills: this.playerState.kills,
      weapons,
      passives,
      bossAlive: this.enemySystem.hasActiveBoss(),
      result: this.runResult,
    };
  }

  private registerQaBridge(): void {
    qaHook.registerGameBridge({
      getState: () => this.getSnapshot(),
      addXp: (n: number) => {
        if (this.isGameOver || !Number.isFinite(n) || n <= 0) return;
        this.playerState.addXp(n, false);
        this.updateHud();
        if (this.playerState.pendingLevelUps > 0 && !this.isLevelUpOpen) {
          this.openLevelUp();
        }
      },
      setTime: (seconds: number) => {
        if (!Number.isFinite(seconds)) return;
        this.elapsedTime = Math.max(0, seconds);
        this.updateHud();
      },
      godMode: (enabled: boolean) => {
        this.playerState.godMode = Boolean(enabled);
      },
      killAll: () => {
        this.enemySystem.killAll((enemy) => this.handleEnemyKilled(enemy));
        this.updateHud();
      },
      setHp: (n: number) => {
        if (!Number.isFinite(n)) return;
        this.playerState.hp = Phaser.Math.Clamp(n, 0, this.playerState.maxHp);
        this.updateHud();
        if (this.playerState.hp <= 0) {
          this.triggerLose();
        }
      },
      spawnBoss: () => {
        if (this.isGameOver) return;
        const explicitFinal = this.elapsedTime >= 480 ? 'release_blocker' : undefined;
        this.enemySystem.spawnNextBossForQA(
          this.playerSprite.x,
          this.playerSprite.y,
          (bossDef: BossDef) => this.handleBossSpawned(bossDef),
          explicitFinal
        );
        this.updateHud();
      },
      timeScale: (n: number) => {
        if (!Number.isFinite(n) || n <= 0) return;
        this.simTimeScale = Phaser.Math.Clamp(n, 0.1, 10);
      },
    });
  }
}
