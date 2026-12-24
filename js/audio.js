// 音は全部その場で作る。曲は1小節2秒（120BPM）で、レーザーの2秒と同じ長さ。
let ac, out, music, sfx, rev, timer, bar = 0, nextBar = 0, mood = 0;
export let muted = false;
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; out.connect(lim); lim.connect(ac.destination);
  music = ac.createGain(); music.gain.value = 0.42; music.connect(out); sfx = ac.createGain(); sfx.gain.value = 0.75; sfx.connect(out);
  rev = ac.createConvolver(); const n = ac.sampleRate * 2.4, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } rev.buffer = b; const rg = ac.createGain(); rg.gain.value = 0.32; rev.connect(rg); rg.connect(out);
  nextBar = ac.currentTime + 0.1; timer = setInterval(plan, 200);
}
export function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.03); }
/** 0 表紙 / 1 対戦 / 2 終盤 */
export function setMood(m) { mood = m; }
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });

function tone(f, t, len, vol, type = 'sine', to = sfx, wet = 0.4, slide = 0) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(to); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } o.start(t); o.stop(t + len + 0.05);
}
/** オルゴールのような音 */
function bell(n, t, vol, to = music, len = 1.5) { const f = hz(n); tone(f, t, len, vol, 'sine', to, 0.7); tone(f * 2.76, t, len * 0.3, vol * 0.24, 'sine', to, 0.4); tone(f * 5.4, t, len * 0.12, vol * 0.1, 'sine', to, 0.2); }
let nb;
function noise(t, len, vol, f0, f1, q = 1.2, type = 'bandpass') {
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(sfx); s.start(t, Math.random()); s.stop(t + len + 0.02);
}

// Em9 - Cmaj7 - G - D/F# を行き来する
const CH = [[52, 59, 62, 66, 67, 71], [48, 55, 59, 64, 67, 71], [55, 59, 62, 66, 69, 74], [54, 57, 62, 64, 69, 74], [52, 59, 62, 67, 71, 74], [45, 52, 60, 64, 67, 71], [48, 55, 60, 64, 66, 71], [47, 54, 59, 64, 66, 69]];
const RIFF = [[3, 5, 4, 2], [5, 3, 4, 5], [2, 4, 5, 3], [4, 5, 3, 2]];
function plan() {
  while (nextBar < ac.currentTime + 0.5) {
    const c = CH[bar % 8], r = RIFF[(bar >> 1) % 4], t = nextBar;
    for (const n of c.slice(1, 4)) pad(n, t);
    tone(hz(c[0] - 12), t, 1.7, 0.2, 'triangle', music, 0); if (mood) tone(hz(c[0] - 12), t + 1.25, 0.5, 0.13, 'triangle', music, 0);
    const steps = mood ? [0, 0.25, 0.75, 1, 1.5, 1.75] : [0, 0.75, 1.5];
    steps.forEach((s, i) => { if (Math.random() < 0.88) bell(c[r[i % 4]] + 12, t + s, (i ? 0.075 : 0.11) * (mood ? 1 : 0.9)); });
    if (mood) for (let i = 0; i < 4; i++) tick(t + i * 0.5, i === 0 ? 0.06 : 0.03);
    if (mood > 1) for (let i = 0; i < 8; i++) tone(hz(c[0]), t + i * 0.25, 0.16, i % 2 ? 0.045 : 0.075, 'triangle', music, 0.1);
    bar++; nextBar += 2;
  }
}
function pad(n, t) { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = Math.random() * 12 - 6; f.type = 'lowpass'; f.frequency.value = 620; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.6); g.gain.linearRampToValueAtTime(0, t + 2.4); o.connect(f); f.connect(g); g.connect(music); g.connect(rev); o.start(t); o.stop(t + 2.5); }
function tick(t, v) { tone(3200, t, 0.03, v, 'square', music, 0.1); }

const SC = [64, 66, 67, 71, 74, 76, 78, 79];
const NOW = () => ac.currentTime;
/** 遊びのできごとを鳴らす */
export function play(e, me) {
  if (!ac || muted) return; const t = NOW(), mine = e.p === me;
  if (e.type === 'shot') { const n = SC[(e.p.id * 3 + e.s.id) % 8] + (mine ? 12 : 0); bell(n, t, mine ? 0.2 : 0.12, sfx, 0.7); }
  if (e.type === 'beam') { const v = e.s.by === me?.id ? 1 : 0.8; noise(t, 0.42, 0.34 * v, 5200, 500, 0.8); tone(1500, t, 0.28, 0.16 * v, 'sawtooth', sfx, 0.4, 130); tone(130, t, 0.24, 0.3 * v, 'sine', sfx, 0, 46); }
  if (e.type === 'hit') { if (e.p === me) { tone(220, t, 0.5, 0.35, 'sawtooth', sfx, 0.4, 70); noise(t, 0.3, 0.5, 900, 120, 0.7, 'lowpass'); } else { const up = Math.min(5, Math.floor(e.lead / 80)); for (let i = 0; i <= up + 1; i++) bell(SC[i] + 12, t + i * 0.055, 0.22, sfx, 0.9); noise(t, 0.2, 0.3, 2400, 300, 0.8); } }
  if (e.type === 'near' && e.p === me) tone(2400, t, 0.12, 0.08, 'sine', sfx, 0.5, 3400);
  if (e.type === 'load' && mine) tone(980, t, 0.05, 0.05, 'triangle', sfx, 0.1);
  if (e.type === 'down') { [76, 74, 71, 67, 64].forEach((n, i) => bell(n, t + i * 0.09, 0.2, sfx, 1)); }
}
export function ui(k = 0) { if (ac && !muted) bell(k ? 83 : 76, NOW(), 0.14, sfx, 0.4); }
export function win() { if (ac && !muted) [64, 67, 71, 76, 79, 83].forEach((n, i) => bell(n + 12, NOW() + i * 0.1, 0.18, sfx, 1.6)); }
export function lose() { if (ac && !muted) [67, 64, 59, 52].forEach((n, i) => bell(n, NOW() + i * 0.22, 0.2, sfx, 1.4)); }
