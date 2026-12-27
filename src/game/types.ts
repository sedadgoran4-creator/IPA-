export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'sky_jump' | 'reflex_tap';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface RunStats {
  mode: GameMode;
  difficulty: Difficulty;
  score: number;
  stars: number;
  height: number;
  comboMax: number;
  avgReactionMs?: number;
  bestReactionMs?: number;
  accuracy?: number;
  hits?: number;
  misses?: number;
  timestamp: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: Difficulty;
  score: number;
  bestScore: number;
  stars: number;
  height: number;
  combo: number;
  fps: number;
  timeLeft: number; // for reflex_tap mode (seconds)
  avgReactionMs: number;
  bestReactionMs: number;
  hits: number;
  misses: number;
  lastRun: RunStats | null;
}

export interface StoredGameData {
  bestSkyJump: number;
  bestReflex: number;
  soundEnabled: boolean;
  showTouchControls: boolean;
  history: RunStats[];
}
