import { loadMuted, saveMuted } from './Storage';

type MuteListener = (muted: boolean) => void;

const STEP_DURATION_SEC = 60 / 124 / 4; // 124 BPM, 16th notes (~0.121s)
const LOOKAHEAD_SEC = 0.14;

// Original chiptune-electro scale/patterns (A minor pentatonic / Dorian)
const BASS_PATTERN = [
  55.0, 0, 55.0, 0, 65.41, 0, 73.42, 0,
  55.0, 0, 55.0, 0, 82.41, 0, 73.42, 65.41,
  49.0, 0, 49.0, 0, 55.0, 0, 65.41, 0,
  73.42, 0, 65.41, 0, 55.0, 0, 49.0, 0,
];

const LEAD_PATTERN = [
  440, 0, 523.25, 0, 587.33, 0, 659.25, 587.33,
  523.25, 0, 440, 0, 392.0, 0, 440, 0,
  329.63, 0, 392.0, 0, 440, 0, 523.25, 440,
  587.33, 0, 523.25, 0, 440, 0, 0, 0,
];

const BOSS_PATTERN = [
  110, 110, 0, 130.81, 110, 0, 146.83, 130.81,
  110, 110, 0, 164.81, 146.83, 0, 130.81, 116.54,
];

class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private unlocked = false;
  private muted = loadMuted();
  private musicActive = false;
  private musicPaused = false;
  private bossMode = false;
  private intensity = 0; // 0..7 minute progression

  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  // SFX rate limiting & pickup combo
  private lastShootAt = 0;
  private lastHitAt = 0;
  private lastPickupAt = 0;
  private pickupCombo = 0;

  private readonly muteListeners = new Set<MuteListener>();

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockHandler = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  onMuteChange(listener: MuteListener): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    saveMuted(muted);
    this.applyMasterGain();
    for (const listener of this.muteListeners) {
      listener(this.muted);
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.gain.value = 0.28;
        this.sfxGain.gain.value = 0.65;

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        this.applyMasterGain();
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Ignore autoplay resume errors
        });
      }

      this.unlocked = true;
      if (this.musicActive && !this.musicPaused && this.schedulerId === null) {
        this.beginScheduler();
      }
    } catch {
      // Gracefully ignore audio init errors in restricted environments
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0 : 0.38;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.015);
  }

  startMusic(): void {
    this.musicActive = true;
    this.musicPaused = false;
    if (this.unlocked && this.ctx && this.schedulerId === null) {
      this.beginScheduler();
    }
  }

  stopMusic(): void {
    this.musicActive = false;
    this.musicPaused = false;
    this.bossMode = false;
    this.stopScheduler();
  }

  setMusicPaused(paused: boolean): void {
    this.musicPaused = paused;
    if (paused) {
      this.stopScheduler();
    } else if (this.musicActive && this.unlocked && this.ctx && this.schedulerId === null) {
      this.beginScheduler();
    }
  }

  setBossMode(active: boolean): void {
    this.bossMode = active;
  }

  setIntensity(minute: number): void {
    this.intensity = Math.max(0, Math.min(8, Math.floor(minute)));
  }

  private beginScheduler(): void {
    if (!this.ctx || this.schedulerId !== null) return;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.schedulerId = window.setInterval(() => this.tickScheduler(), 40);
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private tickScheduler(): void {
    if (!this.ctx || !this.musicActive || this.musicPaused || this.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    if (this.nextStepTime < now - 0.25) {
      this.nextStepTime = now + 0.04;
    }

    while (this.nextStepTime < now + LOOKAHEAD_SEC) {
      this.scheduleMusicStep(this.stepIndex, this.nextStepTime);
      this.nextStepTime += STEP_DURATION_SEC;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  private scheduleMusicStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;

    // 1. Kick on 0, 4, 8, 12...
    if (step % 4 === 0) {
      this.scheduleKick(time, this.bossMode ? 0.42 : 0.3);
    }

    // 2. Hi-hat on offbeats (and 16ths in boss mode or minute 4+)
    if (step % 4 === 2 || ((this.bossMode || this.intensity >= 4) && step % 2 === 1)) {
      this.scheduleHat(time, step % 4 === 2 ? 0.1 : 0.055);
    }

    // 3. Bassline
    const bassFreq = BASS_PATTERN[step % BASS_PATTERN.length];
    if (bassFreq > 0) {
      this.scheduleTone(
        this.musicGain,
        bassFreq,
        time,
        STEP_DURATION_SEC * 1.4,
        'triangle',
        0.24
      );
    }

    // 4. Lead chiptune melody (enters gently at start, brighter as intensity grows)
    const leadFreq = LEAD_PATTERN[step % LEAD_PATTERN.length];
    if (leadFreq > 0 && (step % 2 === 0 || this.intensity >= 1 || this.bossMode)) {
      this.scheduleTone(
        this.musicGain,
        leadFreq,
        time,
        STEP_DURATION_SEC * 0.85,
        'square',
        this.bossMode ? 0.08 : 0.11
      );
    }

    // 5. Boss layer: gritty octave riff
    if (this.bossMode) {
      const bossFreq = BOSS_PATTERN[step % BOSS_PATTERN.length];
      if (bossFreq > 0) {
        this.scheduleTone(
          this.musicGain,
          bossFreq,
          time,
          STEP_DURATION_SEC * 0.8,
          'sawtooth',
          0.16
        );
      }
    }
  }

  private scheduleKick(time: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.09);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  private scheduleHat(time: number, volume: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.04);
  }

  private scheduleTone(
    dest: AudioNode,
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), time + duration);
    }

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }

  private canPlaySfx(): boolean {
    return this.unlocked && !this.muted && this.ctx !== null && this.sfxGain !== null;
  }

  playShoot(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShootAt < 0.055) return;
    this.lastShootAt = now;
    this.scheduleTone(this.sfxGain, 760, now, 0.05, 'square', 0.11, 320);
  }

  playPulse(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.scheduleTone(this.sfxGain, 210, now, 0.22, 'sine', 0.22, 68);
    this.scheduleTone(this.sfxGain, 420, now, 0.14, 'triangle', 0.1, 140);
  }

  playHit(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHitAt < 0.045) return;
    this.lastHitAt = now;
    const pitch = 190 + Math.random() * 80;
    this.scheduleTone(this.sfxGain, pitch, now, 0.045, 'sawtooth', 0.08, 90);
  }

  playPlayerHurt(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.scheduleTone(this.sfxGain, 180, now, 0.14, 'sawtooth', 0.25, 65);
    this.scheduleTone(this.sfxGain, 120, now + 0.04, 0.12, 'square', 0.18, 55);
  }

  playPickup(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPickupAt < 0.04) return;

    if (now - this.lastPickupAt < 0.65) {
      this.pickupCombo = Math.min(10, this.pickupCombo + 1);
    } else {
      this.pickupCombo = 0;
    }
    this.lastPickupAt = now;

    const baseFreq = 520 + this.pickupCombo * 48;
    this.scheduleTone(this.sfxGain, baseFreq, now, 0.065, 'triangle', 0.16, baseFreq * 1.25);
  }

  playSpecialPickup(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.scheduleTone(this.sfxGain!, f, now + idx * 0.055, 0.12, 'triangle', 0.2);
    });
  }

  playLevelUp(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      this.scheduleTone(this.sfxGain!, f, now + idx * 0.065, 0.15, 'square', 0.15);
    });
  }

  playEvolution(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.scheduleTone(this.sfxGain!, f, now + idx * 0.07, 0.2, 'square', 0.18);
    });
  }

  playBossSpawn(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.scheduleTone(this.sfxGain, 260, now, 0.35, 'sawtooth', 0.24, 58);
    this.scheduleTone(this.sfxGain, 195, now + 0.12, 0.32, 'square', 0.18, 48);
  }

  playWin(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0, d: 0.12 },
      { f: 659.25, t: 0.12, d: 0.12 },
      { f: 783.99, t: 0.24, d: 0.12 },
      { f: 1046.5, t: 0.38, d: 0.38 },
      { f: 783.99, t: 0.78, d: 0.12 },
      { f: 1046.5, t: 0.92, d: 0.45 },
    ];
    for (const n of melody) {
      this.scheduleTone(this.sfxGain, n.f, now + n.t, n.d, 'square', 0.17);
      this.scheduleTone(this.sfxGain, n.f * 0.5, now + n.t, n.d, 'triangle', 0.14);
    }
  }

  playLose(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [330, 293.66, 246.94, 174.61];
    notes.forEach((f, idx) => {
      this.scheduleTone(this.sfxGain!, f, now + idx * 0.14, 0.22, 'sawtooth', 0.18, f * 0.88);
    });
  }

  playUiClick(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.scheduleTone(this.sfxGain, 660, now, 0.04, 'triangle', 0.14, 880);
  }
}

export const audioSystem = new AudioSystem();
