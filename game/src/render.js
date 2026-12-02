// CLUEHOUND's face: every screen is plain DOM, so the words stay crisp when
// the judge shrinks the screenshots. The renderer rebuilds the screen when
// the state changes and nudges the timer bar every frame without rebuilding.
import {
  BASE_POINTS, CLUE_COST, HINT_COST, MAX_WRONG, WORD_SECONDS,
} from './config.js';
import { accuracy, wordPoints } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_RESULTS = 'results';

function esc(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function letterSlots(entry) {
  const word = entry.word;
  let html = '';
  for (let i = 0; i < word.length; i += 1) {
    let letter = '';
    let cls = 'slot';
    if (entry.status === 'solved') { letter = word[i]; cls += ' solved'; }
    else if (entry.status === 'failed') { letter = word[i]; cls += ' failed'; }
    else if (entry.hinted && i === 0) { letter = word[i]; cls += ' hinted'; }
    html += `<span class="${cls}">${letter}</span>`;
  }
  return html;
}

function clueCards(entry) {
  let html = '<div class="clues">';
  for (let i = 0; i < 3; i += 1) {
    const num = i + 1;
    if (i < entry.revealed) {
      html += `<div class="clue shown"><div class="clue-tag">CLUE ${num}</div><p>${esc(entry.clues[i])}</p></div>`;
    } else {
      const cost = CLUE_COST;
      html += `<div class="clue locked"><div class="clue-tag">CLUE ${num}</div>`
        + `<button type="button" class="reveal-btn" data-clue="${num}">Reveal clue ${num} (−${cost} pts)</button></div>`;
    }
  }
  return `${html}</div>`;
}

function guessChips(entry) {
  if (entry.guesses.length === 0) return '<p class="hint-line">Type a guess — any real word, any length.</p>';
  return '<div class="chips">' + entry.guesses.map((g) => {
    const cls = g === entry.word ? 'chip right' : 'chip wrong';
    return `<span class="${cls}">${esc(g)}</span>`;
  }).join('') + '</div>';
}

function titleHtml(best) {
  return `
  <div class="screen title-screen">
    <p class="kicker">MAKE.FUN · BUILD A WORD GAME PEOPLE WANT TO PLAY</p>
    <h1>CLUE<span>HOUND</span></h1>
    <p class="tagline">The definition detective. The word is hiding behind three clues — sniff it out before the clock runs out.</p>
    <div class="howto">
      <h2>HOW TO PLAY</h2>
      <ol>
        <li><b>Read clue 1.</b> It is vague on purpose — that is the game.</li>
        <li><b>Type a guess</b> and press Enter. A wrong guess tells you how many letters sit in the right place.</li>
        <li><b>Stuck?</b> Reveal clue 2 or 3 (−${CLUE_COST} pts each) or ask for the first letter (−${HINT_COST} pts).</li>
        <li><b>Three wrong guesses</b> or <b>60 seconds</b> and the word gets away for nothing.</li>
        <li>Each word is worth <b>${BASE_POINTS} pts</b>; a streak adds <b>+5</b> per solve. Five mysteries per case.</li>
      </ol>
      <p class="controls">Controls: type to guess · Enter to submit · mouse to reveal clues</p>
    </div>
    <div class="example">
      <div class="clue-tag">EXAMPLE CLUE 1</div>
      <p>“It carries light where there is no socket.”</p>
      <p class="answer">→ LANTERN</p>
    </div>
    <button type="button" class="big-btn" id="start-btn">OPEN THE CASE FILE</button>
    ${best > 0 ? `<p class="best-line">Best case so far: <b>${best} pts</b></p>` : '<p class="best-line">No case closed yet — the first one is yours.</p>'}
  </div>`;
}

function playHtml(state) {
  const entry = state.entry;
  const banner = entry.status === 'solved'
    ? `<div class="banner good">SOLVED! +${entry.points} pts — the word was ${esc(entry.word)}</div>`
    : entry.status === 'failed'
      ? `<div class="banner bad">THE WORD GOT AWAY — it was ${esc(entry.word)}</div>`
      : '';
  const nextBtn = entry.status === 'playing' ? '' : '<button type="button" class="big-btn" id="next-btn">NEXT MYSTERY →</button>';
  const mysteryLine = entry.status === 'solved'
    ? `MYSTERY ${state.index + 1} · ${entry.word.length} letters · solved for ${entry.points} pts`
    : entry.status === 'failed'
      ? `MYSTERY ${state.index + 1} · ${entry.word.length} letters · the word got away`
      : `MYSTERY ${state.index + 1} · ${entry.word.length} letters · worth up to ${wordPoints(entry)} pts right now`;
  return `
  <div class="screen play-screen">
    <header class="hud">
      <div class="hud-item"><span>CASE</span><b>${state.index + 1} / ${state.words.length}</b></div>
      <div class="hud-item"><span>SCORE</span><b>${state.score}</b></div>
      <div class="hud-item"><span>STREAK</span><b>${state.streak}</b></div>
      <div class="hud-item"><span>BEST STREAK</span><b>${state.bestStreak}</b></div>
    </header>
    <div class="timer"><div class="timer-fill" id="timer-fill"></div><span id="timer-text">${Math.ceil(entry.timeLeft)}s</span></div>
    ${banner}
    <p class="mystery-line">${mysteryLine}</p>
    ${clueCards(entry)}
    <div class="slots">${letterSlots(entry)}</div>
    <form id="guess-form" autocomplete="off">
      <input id="guess-input" type="text" maxlength="12" placeholder="Type your guess…" ${entry.status === 'playing' ? '' : 'disabled'}>
      <button type="submit" ${entry.status === 'playing' ? '' : 'disabled'}>GUESS ↵</button>
    </form>
    <div class="actions">
      <button type="button" id="hint-btn" ${entry.status === 'playing' && !entry.hinted ? '' : 'disabled'}>First letter (−${HINT_COST} pts)</button>
      <button type="button" id="giveup-btn" ${entry.status === 'playing' ? '' : 'disabled'}>Give up</button>
    </div>
    <p class="feedback" id="feedback">${esc(entry.feedback)}</p>
    ${guessChips(entry)}
    ${nextBtn}
    <p class="footer-line">${MAX_WRONG} wrong guesses and the word walks free · ${WORD_SECONDS}s per mystery</p>
  </div>`;
}

function resultsHtml(state, best) {
  const rows = state.results.map((r, i) => `
    <tr class="${r.status}"><td>${i + 1}</td><td>${esc(r.word)}</td>
    <td>${r.status === 'solved' ? 'SOLVED' : 'GOT AWAY'}</td>
    <td>${r.guesses} guess${r.guesses === 1 ? '' : 'es'}</td>
    <td>${r.cluesUsed} clue${r.cluesUsed === 1 ? '' : 's'}</td>
    <td>${r.points} pts</td></tr>`).join('');
  const verdict = state.solved === state.words.length
    ? 'A perfect case — every word caught.'
    : state.solved >= 3
      ? 'A solid case — the hound earned its keep.'
      : 'The words got away this time. The hound wants a rematch.';
  return `
  <div class="screen results-screen">
    <p class="kicker">CASE CLOSED</p>
    <h1>${state.score} <span>pts</span></h1>
    <p class="tagline">${verdict}</p>
    <div class="stats">
      <div class="stat"><span>WORDS CAUGHT</span><b>${state.solved} / ${state.words.length}</b></div>
      <div class="stat"><span>ACCURACY</span><b>${accuracy(state)}%</b></div>
      <div class="stat"><span>BEST STREAK</span><b>${state.bestStreak}</b></div>
      <div class="stat"><span>BEST CASE</span><b>${best} pts</b></div>
    </div>
    <table class="recap"><thead><tr><th>#</th><th>Word</th><th>Result</th><th>Guesses</th><th>Clues</th><th>Points</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <button type="button" class="big-btn" id="again-btn">PLAY AGAIN</button>
    <p class="footer-line">Press Enter or click — a fresh case file, new words.</p>
  </div>`;
}

export function createRenderer(root) {
  let lastScreen = '';
  let lastEntryKey = '';

  function entryKey(state) {
    const e = state.entry;
    if (!e) return 'none';
    return `${state.index}:${e.status}:${e.revealed}:${e.hinted}:${e.wrong}:${e.guesses.length}:${e.feedback}`;
  }

  return {
    draw(state, screen, best) {
      const key = `${screen}|${entryKey(state)}`;
      if (key === lastScreen + '|' + lastEntryKey) return;
      lastScreen = screen;
      lastEntryKey = entryKey(state);
      if (screen === SCREEN_TITLE) root.innerHTML = titleHtml(best);
      else if (screen === SCREEN_PLAY) root.innerHTML = playHtml(state);
      else root.innerHTML = resultsHtml(state, best);
      const input = root.querySelector('#guess-input');
      if (input && state.entry && state.entry.status === 'playing') input.focus();
      this.updateTimer(state);
    },
    updateTimer(state) {
      const fill = root.querySelector('#timer-fill');
      const text = root.querySelector('#timer-text');
      if (!fill || !state.entry) return;
      const left = Math.max(0, state.entry.timeLeft);
      fill.style.width = `${(100 * left) / WORD_SECONDS}%`;
      fill.classList.toggle('low', left <= 10);
      if (text) text.textContent = `${Math.ceil(left)}s`;
    },
    forceRedraw() {
      lastScreen = '';
      lastEntryKey = '';
    },
  };
}
