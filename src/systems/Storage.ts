const STORAGE_KEY_BEST_TIME = 'bbb_best_time_sec';
const STORAGE_KEY_BEST_KILLS = 'bbb_best_kills';
const STORAGE_KEY_MUTED = 'bbb_muted';

export interface BestRecords {
  bestTime: number;
  bestKills: number;
}

export function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY_MUTED) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_MUTED, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function loadBestRecords(): BestRecords {
  try {
    const t = Number(window.localStorage.getItem(STORAGE_KEY_BEST_TIME) ?? '0');
    const k = Number(window.localStorage.getItem(STORAGE_KEY_BEST_KILLS) ?? '0');
    return {
      bestTime: Number.isFinite(t) && t > 0 ? t : 0,
      bestKills: Number.isFinite(k) && k > 0 ? k : 0,
    };
  } catch {
    return { bestTime: 0, bestKills: 0 };
  }
}

export function saveBestRecords(time: number, kills: number): BestRecords {
  const prev = loadBestRecords();
  const next: BestRecords = {
    bestTime: Math.max(prev.bestTime, Math.floor(time)),
    bestKills: Math.max(prev.bestKills, kills),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY_BEST_TIME, String(next.bestTime));
    window.localStorage.setItem(STORAGE_KEY_BEST_KILLS, String(next.bestKills));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return next;
}
