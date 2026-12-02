// Boot and the one loop for CLUEHOUND: the title screen, a case of five
// mysteries, and the results screen. The clock ticks on requestAnimationFrame
// while a mystery is live; after a word is solved or lost, the next mystery
// opens on its own after a short beat, or when the player clicks NEXT.
//
// ?seed=N fixes the case file. ?shot=start|play|solved|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createCase, EVENT_CLUE, EVENT_FAIL, EVENT_HINT, EVENT_SOLVE, EVENT_WRONG,
  giveUp, nextWord, revealClue, startCase, submitGuess, takeHint, tick,
} from './game.js';
import {
  ACTION_AGAIN, ACTION_GIVEUP, ACTION_HINT, ACTION_NEXT, ACTION_REVEAL,
  ACTION_START, createInput,
} from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** Seconds a solved or lost word stays on screen before the next mystery. */
const ADVANCE_AFTER = 2.4;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const root = document.getElementById('app');
const status = document.getElementById('status');
const state = createCase(createRandom(seed));
const renderer = createRenderer(root);
const input = createInput(root);
const audio = createAudio();
let best = readBest();
let advanceAt = 0;

// Exposed for the playtest script: window.__game.state, .screen, .best.
window.__game = { state, get screen() { return state.screen; }, get best() { return best; } };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function soundFor(events) {
  if (events & EVENT_SOLVE) audio.solve();
  else if (events & EVENT_FAIL) audio.fail();
  else if (events & EVENT_WRONG) audio.wrong();
  else if (events & EVENT_CLUE) audio.clue();
  else if (events & EVENT_HINT) audio.clue();
}

function runShot(name) {
  const scene = stageShot(name, state);
  if (scene.screen === 'results' && state.score > best) best = state.score;
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let last = performance.now();
  let accumulator = 0;

  function openCase() {
    startCase(state);
    screen = SCREEN_PLAY;
    advanceAt = 0;
    audio.unlock();
    announce(`Case opened. Mystery 1 of ${state.words.length}. ${state.entry.word.length} letters.`);
  }

  function closeCase() {
    screen = SCREEN_RESULTS;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`Case closed. ${state.score} points, ${state.solved} of ${state.words.length} words caught.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_START && screen === SCREEN_TITLE) { audio.click(); openCase(); }
    else if (actions & ACTION_AGAIN && screen === SCREEN_RESULTS) { audio.click(); openCase(); }
    else if (actions & ACTION_NEXT && screen === SCREEN_PLAY && state.entry && state.entry.status !== 'playing') {
      audio.click();
      advanceAt = 0;
      nextWord(state);
      if (state.screen === 'results') closeCase();
      else announce(`Mystery ${state.index + 1}. ${state.entry.word.length} letters.`);
    }
    if (screen !== SCREEN_PLAY || !state.entry || state.entry.status !== 'playing') return;
    if (actions & ACTION_REVEAL) {
      const events = revealClue(state);
      if (events) { audio.clue(); renderer.forceRedraw(); }
    }
    if (actions & ACTION_HINT) {
      const events = takeHint(state);
      if (events) { audio.clue(); renderer.forceRedraw(); }
    }
    if (actions & ACTION_GIVEUP) {
      const events = giveUp(state);
      if (events) { audio.fail(); advanceAt = performance.now() / 1000 + ADVANCE_AFTER; announce(`The word was ${state.entry.word}.`); renderer.forceRedraw(); }
    }
    const guess = input.takeGuess();
    if (guess) {
      const events = submitGuess(state, guess);
      if (events) {
        soundFor(events);
        if (events & EVENT_SOLVE) {
          advanceAt = performance.now() / 1000 + ADVANCE_AFTER;
          announce(`Solved! ${state.entry.word}, ${state.entry.points} points.`);
        } else if (events & EVENT_FAIL) {
          advanceAt = performance.now() / 1000 + ADVANCE_AFTER;
          announce(`The word was ${state.entry.word}.`);
        } else {
          announce(state.entry.feedback);
        }
        renderer.forceRedraw();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY && state.entry && state.entry.status === 'playing') {
      accumulator += dt;
      while (accumulator >= STEP) {
        const events = tick(state, STEP);
        if (events & EVENT_FAIL) {
          audio.fail();
          advanceAt = now / 1000 + ADVANCE_AFTER;
          announce(`Out of time. The word was ${state.entry.word}.`);
          renderer.forceRedraw();
          accumulator = 0;
          break;
        }
        accumulator -= STEP;
      }
      renderer.updateTimer(state);
    } else if (screen === SCREEN_PLAY && state.entry && advanceAt > 0 && now / 1000 >= advanceAt) {
      advanceAt = 0;
      nextWord(state);
      if (state.screen === 'results') closeCase();
      else announce(`Mystery ${state.index + 1}. ${state.entry.word.length} letters.`);
    }
    renderer.draw(state, screen, best);
  }

  announce('Cluehound. The definition detective. Press Enter or click to open the case file.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
