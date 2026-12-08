export interface QAStateSnapshot {
  scene: string;
  time: number;
  hp: number;
  level: number;
  xp: number;
  enemyCount: number;
  kills: number;
  weapons: Record<string, number>;
  passives: Record<string, number>;
  bossAlive: boolean;
  result: 'win' | 'lose' | null;
}

export interface QAGameBridge {
  getState: () => QAStateSnapshot;
  addXp: (n: number) => void;
  setTime: (seconds: number) => void;
  godMode: (enabled: boolean) => void;
  killAll: () => void;
  setHp: (n: number) => void;
  spawnBoss: () => void;
  timeScale: (n: number) => void;
}

declare global {
  interface Window {
    __bbb?: QAGameBridge;
  }
}

class QAHookManager {
  private activeScene = 'Boot';
  private lastResult: 'win' | 'lose' | null = null;
  private lastSnapshot: Omit<QAStateSnapshot, 'scene' | 'result'> = {
    time: 0,
    hp: 0,
    level: 1,
    xp: 0,
    enemyCount: 0,
    kills: 0,
    weapons: {},
    passives: {},
    bossAlive: false,
  };
  private gameBridge: Partial<QAGameBridge> | null = null;

  readonly enabled: boolean;

  constructor() {
    this.enabled =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('qa');

    if (this.enabled) {
      window.__bbb = {
        getState: () => this.getState(),
        addXp: (n: number) => this.gameBridge?.addXp?.(n),
        setTime: (seconds: number) => this.gameBridge?.setTime?.(seconds),
        godMode: (enabled: boolean) => this.gameBridge?.godMode?.(enabled),
        killAll: () => this.gameBridge?.killAll?.(),
        setHp: (n: number) => this.gameBridge?.setHp?.(n),
        spawnBoss: () => this.gameBridge?.spawnBoss?.(),
        timeScale: (n: number) => this.gameBridge?.timeScale?.(n),
      };
    }
  }

  setActiveScene(name: string): void {
    this.activeScene = name;
    if (name === 'Title') {
      this.lastResult = null;
    }
  }

  setResult(result: 'win' | 'lose' | null, snapshot?: Partial<QAStateSnapshot>): void {
    this.lastResult = result;
    if (snapshot) {
      this.lastSnapshot = {
        time: snapshot.time ?? this.lastSnapshot.time,
        hp: snapshot.hp ?? this.lastSnapshot.hp,
        level: snapshot.level ?? this.lastSnapshot.level,
        xp: snapshot.xp ?? this.lastSnapshot.xp,
        enemyCount: snapshot.enemyCount ?? this.lastSnapshot.enemyCount,
        kills: snapshot.kills ?? this.lastSnapshot.kills,
        weapons: snapshot.weapons ?? this.lastSnapshot.weapons,
        passives: snapshot.passives ?? this.lastSnapshot.passives,
        bossAlive: snapshot.bossAlive ?? false,
      };
    }
  }

  registerGameBridge(bridge: Partial<QAGameBridge> | null): void {
    this.gameBridge = bridge;
  }

  private getState(): QAStateSnapshot {
    if (this.gameBridge?.getState) {
      const live = this.gameBridge.getState();
      return {
        ...live,
        scene: this.activeScene,
        result: this.lastResult,
      };
    }
    return {
      scene: this.activeScene,
      ...this.lastSnapshot,
      result: this.lastResult,
    };
  }
}

export const qaHook = new QAHookManager();
