// CLUEHOUND's rules, as pure state: no DOM, no sound. A case file is five
// mysteries. Each mystery hides one word behind three clues: the first is
// free, the second and third cost 20 points each. A wrong guess costs 10 and
// tells you how many letters sit in the right place. A first-letter hint
// costs 15. Three wrong guesses, or the 60-second clock running out, gives
// the word away for nothing. Solving banks what is left of the 100 points,
// plus 5 per step of your current streak.
import {
  BASE_POINTS, CASE_SIZE, CLUE_COST, HINT_COST, MAX_WRONG, STREAK_BONUS,
  WORD_SECONDS, WRONG_COST,
} from './config.js';
import { shuffle } from './random.js';
import { WORDS } from './words.js';

export const EVENT_SOLVE = 1;
export const EVENT_WRONG = 2;
export const EVENT_FAIL = 4;
export const EVENT_CLUE = 8;
export const EVENT_HINT = 16;
export const EVENT_TICK = 32;

export function lettersInPlace(guess, word) {
  let count = 0;
  for (let i = 0; i < Math.min(guess.length, word.length); i += 1) {
    if (guess[i] === word[i]) count += 1;
  }
  return count;
}

export function wordPoints(entry) {
  const cost = CLUE_COST * (entry.revealed - 1)
    + (entry.hinted ? HINT_COST : 0)
    + WRONG_COST * entry.wrong;
  return Math.max(0, BASE_POINTS - cost);
}

export function createCase(random) {
  const picked = shuffle(WORDS, random).slice(0, CASE_SIZE);
  return {
    screen: 'title',
    words: picked,
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    solved: 0,
    correctGuesses: 0,
    totalGuesses: 0,
    results: [],
    entry: null,
  };
}

function freshEntry(word) {
  return {
    word: word.word,
    clues: word.clues,
    revealed: 1,
    hinted: false,
    wrong: 0,
    guesses: [],
    feedback: '',
    timeLeft: WORD_SECONDS,
    status: 'playing',
    points: 0,
    solvedAt: null,
  };
}

export function startCase(state) {
  state.screen = 'play';
  state.index = 0;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.solved = 0;
  state.correctGuesses = 0;
  state.totalGuesses = 0;
  state.results = [];
  state.entry = freshEntry(state.words[0]);
}

function closeWord(state, solved) {
  const entry = state.entry;
  entry.status = solved ? 'solved' : 'failed';
  if (solved) {
    entry.points = wordPoints(entry) + STREAK_BONUS * state.streak;
    state.score += entry.points;
    state.solved += 1;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
  } else {
    entry.points = 0;
    state.streak = 0;
  }
  state.results.push({
    word: entry.word,
    status: entry.status,
    points: entry.points,
    guesses: entry.guesses.length,
    cluesUsed: entry.revealed,
  });
}

export function nextWord(state) {
  state.index += 1;
  if (state.index >= state.words.length) {
    state.screen = 'results';
    state.entry = null;
    return;
  }
  state.entry = freshEntry(state.words[state.index]);
}

export function submitGuess(state, raw) {
  const entry = state.entry;
  if (!entry || entry.status !== 'playing') return 0;
  const guess = raw.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (guess.length === 0) return 0;
  state.totalGuesses += 1;
  entry.guesses.push(guess);
  if (guess === entry.word) {
    state.correctGuesses += 1;
    closeWord(state, true);
    return EVENT_SOLVE;
  }
  entry.wrong += 1;
  const placed = lettersInPlace(guess, entry.word);
  entry.feedback = placed === 0
    ? `Not it — no letters in the right place.`
    : `Not it — ${placed} letter${placed === 1 ? '' : 's'} in the right place.`;
  if (entry.wrong >= MAX_WRONG) {
    closeWord(state, false);
    return EVENT_WRONG | EVENT_FAIL;
  }
  return EVENT_WRONG;
}

export function revealClue(state) {
  const entry = state.entry;
  if (!entry || entry.status !== 'playing' || entry.revealed >= 3) return 0;
  entry.revealed += 1;
  entry.feedback = `Clue ${entry.revealed} revealed (−${CLUE_COST} pts).`;
  return EVENT_CLUE;
}

export function takeHint(state) {
  const entry = state.entry;
  if (!entry || entry.status !== 'playing' || entry.hinted) return 0;
  entry.hinted = true;
  entry.feedback = `First letter: ${entry.word[0]} (−${HINT_COST} pts).`;
  return EVENT_HINT;
}

export function giveUp(state) {
  const entry = state.entry;
  if (!entry || entry.status !== 'playing') return 0;
  entry.feedback = 'You gave the word away.';
  closeWord(state, false);
  return EVENT_FAIL;
}

export function tick(state, dt) {
  const entry = state.entry;
  if (!entry || entry.status !== 'playing' || state.screen !== 'play') return 0;
  entry.timeLeft -= dt;
  if (entry.timeLeft <= 0) {
    entry.timeLeft = 0;
    entry.feedback = 'Out of time — the word got away.';
    closeWord(state, false);
    return EVENT_FAIL | EVENT_TICK;
  }
  return 0;
}

export function accuracy(state) {
  if (state.totalGuesses === 0) return 0;
  return Math.round((100 * state.correctGuesses) / state.totalGuesses);
}
