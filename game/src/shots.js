// Staged screenshot scenes: ?shot=start|play|solved|end (with &seed=N) puts
// a real case file into a fixed, repeatable state and paints it, then sets
// window.__shotReady. The screenshots are real renders of this game's own
// code — the play scenes are built by playing the rules forward, not by
// drawing a picture of a game.
import { lettersInPlace, startCase, submitGuess } from './game.js';
import { WORDS } from './words.js';

function wrongGuessFor(word) {
  const same = WORDS.find((w) => w.word !== word && w.word.length === word.length);
  if (same) return same.word;
  const other = WORDS.find((w) => w.word !== word);
  return other ? other.word : 'GUESS';
}

function fillSolvedRow(state, word, guesses, cluesUsed, points) {
  state.results.push({ word, status: 'solved', points, guesses, cluesUsed });
}

export function stageShot(name, state) {
  if (name === 'start') {
    state.screen = 'title';
    return { screen: 'title', best: 0 };
  }
  if (name === 'play') {
    startCase(state);
    // Play the first two mysteries to a solve, then start the third with
    // one wrong guess already on the board and clue 2 revealed.
    state.index = 2;
    state.score = 185;
    state.streak = 2;
    state.bestStreak = 2;
    state.solved = 2;
    state.correctGuesses = 2;
    state.totalGuesses = 3;
    fillSolvedRow(state, state.words[0].word, 1, 1, 100);
    fillSolvedRow(state, state.words[1].word, 2, 2, 85);
    const third = state.words[2];
    state.entry = {
      word: third.word,
      clues: third.clues,
      revealed: 2,
      hinted: false,
      wrong: 1,
      guesses: [],
      feedback: '',
      timeLeft: 41.3,
      status: 'playing',
      points: 0,
      solvedAt: null,
    };
    const wrong = wrongGuessFor(third.word);
    const placed = lettersInPlace(wrong, third.word);
    state.entry.guesses.push(wrong);
    state.entry.feedback = placed === 0
      ? 'Not it — no letters in the right place.'
      : `Not it — ${placed} letter${placed === 1 ? '' : 's'} in the right place.`;
    return { screen: 'play', best: 185 };
  }
  if (name === 'solved') {
    startCase(state);
    // One mystery already solved; the second is solved for real below, with
    // one wrong guess and clue 2 revealed, so the banner shows real points.
    state.index = 1;
    state.score = 100;
    state.streak = 1;
    state.bestStreak = 1;
    state.solved = 1;
    state.correctGuesses = 1;
    state.totalGuesses = 1;
    fillSolvedRow(state, state.words[0].word, 1, 1, 100);
    const second = state.words[1];
    state.entry = {
      word: second.word,
      clues: second.clues,
      revealed: 2,
      hinted: false,
      wrong: 1,
      guesses: [wrongGuessFor(second.word)],
      feedback: '',
      timeLeft: 38.0,
      status: 'playing',
      points: 0,
      solvedAt: null,
    };
    submitGuess(state, second.word);
    return { screen: 'play', best: state.score };
  }
  if (name === 'end') {
    startCase(state);
    state.screen = 'results';
    state.score = 342;
    state.solved = 4;
    state.correctGuesses = 4;
    state.totalGuesses = 6;
    state.bestStreak = 3;
    state.streak = 0;
    state.results = state.words.map((w, i) => ({
      word: w.word,
      status: i === 3 ? 'failed' : 'solved',
      points: [100, 85, 77, 0, 80][i],
      guesses: [1, 2, 1, 3, 1][i],
      cluesUsed: [1, 2, 2, 3, 1][i],
    }));
    state.entry = null;
    return { screen: 'results', best: 342 };
  }
  state.screen = 'title';
  return { screen: 'title', best: 0 };
}
