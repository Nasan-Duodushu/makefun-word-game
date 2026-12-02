// Keyboard + mouse input for CLUEHOUND. The guess form is a real form, so
// typing and Enter work through the browser; this module only collects
// button clicks and submitted guesses for the main loop to read.
export const ACTION_START = 1;
export const ACTION_NEXT = 2;
export const ACTION_AGAIN = 4;

export function createInput(root) {
  let pending = 0;
  let queuedGuess = '';

  root.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'start-btn') pending |= ACTION_START;
    else if (target.id === 'next-btn') pending |= ACTION_NEXT;
    else if (target.id === 'again-btn') pending |= ACTION_AGAIN;
    else if (target.id === 'hint-btn') pending |= 8;
    else if (target.id === 'giveup-btn') pending |= 16;
    else if (target.classList && target.classList.contains('reveal-btn')) pending |= 32;
  });

  root.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = root.querySelector('#guess-input');
    if (input) {
      queuedGuess = input.value;
      input.value = '';
    }
  });

  // Enter on the title / results screens (when no button or input has
  // focus) starts the game or moves on. Focused buttons already fire their
  // own click on Enter, so this never double-fires.
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    if (event.target !== document.body && event.target !== root) return;
    const button = root.querySelector('#start-btn, #next-btn, #again-btn');
    if (button) button.click();
  });

  return {
    takeActions() {
      const out = pending;
      pending = 0;
      return out;
    },
    takeGuess() {
      const out = queuedGuess;
      queuedGuess = '';
      return out;
    },
  };
}

export const ACTION_HINT = 8;
export const ACTION_GIVEUP = 16;
export const ACTION_REVEAL = 32;
