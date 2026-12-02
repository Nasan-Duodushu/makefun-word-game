// Tuning for CLUEHOUND: one case file is five mysteries. Each mystery is
// worth 100 points before costs; every cost is a real trade-off against the
// score, so the player decides how much help a word is worth.
export const CASE_SIZE = 5;
export const WORD_SECONDS = 60;
export const BASE_POINTS = 100;
export const CLUE_COST = 20;
export const HINT_COST = 15;
export const WRONG_COST = 10;
export const STREAK_BONUS = 5;
export const MAX_WRONG = 3;
export const BEST_KEY = 'cluehound-best';
export const STEP = 1 / 60;

export const PALETTE = {
  paper: '#f7f1e3',
  ink: '#2b2620',
  accent: '#8a5a2b',
  clue: '#fffdf6',
  good: '#2e7d32',
  bad: '#b3261e',
  gold: '#c9962e',
};
