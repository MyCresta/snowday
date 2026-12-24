// Small synthesised sounds, so there are no files to load.
let ac = null; export let muted = localStorage.getItem('sd-mute') === '1';
export function unlock() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { /* no sound on this phone */ } }
export function toggleMute() { muted = !muted; localStorage.setItem('sd-mute', muted ? '1' : '0'); return muted; }
function tone(f, d = .12, { type = 'triangle', v = .16, to = f, at = 0 } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
}
let nb; function noise(d, f, v, to = f) {
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(ac.destination); s.start(t); s.stop(t + d);
}
const S = {
  tap: () => tone(520, .06, { v: .08 }), throw: () => noise(.16, 900, .25, 2600), splat: () => noise(.12, 1400, .18, 400), hit: () => { noise(.22, 900, .5, 200); tone(330, .2, { to: 140 }); },
  frozen: () => { [1568, 1245, 988, 740].forEach((f, i) => tone(f, .16, { at: i * .06, type: 'sine', v: .14 })); }, thaw: () => { [523, 659, 784].forEach((f, i) => tone(f, .14, { at: i * .07 })); },
  pick: () => { [784, 988, 1319].forEach((f, i) => tone(f, .1, { at: i * .05 })); }, count: () => tone(440, .12, { v: .14 }), go: () => tone(880, .4, { v: .18 }), ok: () => { tone(784, .1); tone(1175, .18, { at: .08 }); },
  miss: () => { tone(196, .3, { type: 'sawtooth', v: .09, to: 110 }); }, order: () => { tone(988, .07, { type: 'sine', v: .12 }); tone(988, .07, { type: 'sine', v: .12, at: .1 }); },
  bell: () => { [1319, 1568, 1319, 2093].forEach((f, i) => tone(f, .22, { type: 'sine', v: .1, at: i * .11 })); }, win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .2, { at: i * .12, v: .16 })); }, lose: () => { [392, 349, 311, 262].forEach((f, i) => tone(f, .28, { at: i * .2, v: .13 })); }, evil: () => { [196, 185, 175, 131].forEach((f, i) => tone(f, .3, { at: i * .18, type: 'sawtooth', v: .07 })); },
};
export function sfx(n) { if (muted || !ac || ac.state !== 'running') return; try { S[n](); } catch { /* ignore */ } }
export const buzz = p => { if (!muted) navigator.vibrate?.(p); };
