import type { RunStats, StoredGameData } from './types';

const STORAGE_KEY = 'bazdani_asman_test_game_v1';

const DEFAULT_DATA: StoredGameData = {
  bestSkyJump: 0,
  bestReflex: 0,
  soundEnabled: true,
  showTouchControls: true,
  history: [],
};

export function loadGameData(): StoredGameData {
  if (typeof window === 'undefined') return { ...DEFAULT_DATA };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA };
    const parsed = JSON.parse(raw) as Partial<StoredGameData>;
    return {
      bestSkyJump: typeof parsed.bestSkyJump === 'number' ? parsed.bestSkyJump : 0,
      bestReflex: typeof parsed.bestReflex === 'number' ? parsed.bestReflex : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      showTouchControls:
        typeof parsed.showTouchControls === 'boolean' ? parsed.showTouchControls : true,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 8) : [],
    };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

export function saveGameData(data: StoredGameData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function recordRun(current: StoredGameData, run: RunStats): StoredGameData {
  const next: StoredGameData = {
    ...current,
    bestSkyJump:
      run.mode === 'sky_jump' ? Math.max(current.bestSkyJump, run.score) : current.bestSkyJump,
    bestReflex:
      run.mode === 'reflex_tap' ? Math.max(current.bestReflex, run.score) : current.bestReflex,
    history: [run, ...current.history].slice(0, 8),
  };
  saveGameData(next);
  return next;
}

export function clearHistory(current: StoredGameData): StoredGameData {
  const next: StoredGameData = {
    ...current,
    bestSkyJump: 0,
    bestReflex: 0,
    history: [],
  };
  saveGameData(next);
  return next;
}
