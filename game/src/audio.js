// Tiny WebAudio sounds for CLUEHOUND: a chime for a solved word, a low buzz
// for a wrong guess, a soft tick for a revealed clue, a click for buttons.
// No audio files; the context is created on the first user gesture.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gain) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(amp).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() { ensure(); },
    solve() { tone(523.25, 0.12, 'sine', 0.12); setTimeout(() => tone(783.99, 0.2, 'sine', 0.12), 110); },
    wrong() { tone(160, 0.18, 'sawtooth', 0.06); },
    clue() { tone(880, 0.07, 'triangle', 0.08); },
    click() { tone(660, 0.05, 'triangle', 0.06); },
    fail() { tone(220, 0.25, 'sawtooth', 0.05); setTimeout(() => tone(147, 0.35, 'sawtooth', 0.05), 160); },
  };
}
