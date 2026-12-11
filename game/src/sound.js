// Tiny WebAudio synth: no audio files, every sound is an oscillator blip. The context is
// created lazily on the first sound (a user gesture), so a headless run never touches it.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const start = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    till() {
      tone(140, 0.09, 'triangle', 0.16, 0, 90);
    },
    plant() {
      tone(520, 0.08, 'sine', 0.14);
      tone(780, 0.1, 'sine', 0.12, 0.07);
    },
    water() {
      tone(900, 0.16, 'sine', 0.1, 0, 420);
      tone(700, 0.14, 'sine', 0.08, 0.09, 380);
    },
    harvest() {
      tone(660, 0.09, 'triangle', 0.16);
      tone(880, 0.09, 'triangle', 0.16, 0.08);
      tone(1320, 0.14, 'triangle', 0.14, 0.16);
    },
    fail() {
      tone(180, 0.14, 'square', 0.07, 0, 120);
    },
    day() {
      tone(392, 0.12, 'sine', 0.1);
      tone(523, 0.16, 'sine', 0.1, 0.11);
    },
    season() {
      tone(523, 0.12, 'triangle', 0.13);
      tone(659, 0.12, 'triangle', 0.13, 0.1);
      tone(784, 0.2, 'triangle', 0.13, 0.2);
    },
    start() {
      tone(392, 0.1, 'triangle', 0.12);
      tone(523, 0.1, 'triangle', 0.12, 0.09);
      tone(659, 0.18, 'triangle', 0.12, 0.18);
    },
  };
}
