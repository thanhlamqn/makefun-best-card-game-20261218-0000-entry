// Tiny WebAudio synth: no audio files, every sound is a few oscillators.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur = 0.12, type = 'sine', gain = 0.08, when = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio is decoration; never break the game for it */ }
}

export const sfx = {
  deal: () => tone(520, 0.07, 'triangle', 0.05),
  play: () => { tone(340, 0.1, 'triangle', 0.09); tone(680, 0.12, 'sine', 0.06, 0.05); },
  clash: () => { tone(140, 0.22, 'sawtooth', 0.07); tone(90, 0.3, 'square', 0.05, 0.03); },
  hurt: () => tone(180, 0.25, 'sawtooth', 0.08),
  heal: () => { tone(660, 0.14, 'sine', 0.06); tone(880, 0.18, 'sine', 0.06, 0.09); },
  coin: () => tone(1180, 0.09, 'square', 0.04),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.09, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.08, i * 0.16)),
};
