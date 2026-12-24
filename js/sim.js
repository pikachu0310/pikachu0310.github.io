// 遊びの中身。画面にも音にも触らないので、ブラウザでも Node でも同じ物が動く。
export let W = 1200, H = 800;        // 部屋の広さ
/** 縦長の画面では、部屋も縦長にする */
export function setRoom(tall) { W = tall ? 800 : 1200; H = tall ? 1200 : 800; }
export const R = 20;                 // 丸の半径
export const BEAM = 9;               // レーザーの半分の太さ
// 押してから出るまで。ふつうは2秒。?wait=0.8 のように開くと、待ちを変えて遊びくらべられる（記録は残さない）
export const DELAY = Math.min(2, Math.max(0.3, +new URLSearchParams(globalThis.location?.search ?? (globalThis.process?.env.WAIT ? 'wait=' + process.env.WAIT : '')).get('wait') || 2));
export const SPEED = 235;            // 2023年の版は毎フレーム4px（毎秒240）
export const ACCEL = 9;              // 向きを変える効き。小さいほど、すべる
export const AMMO = 3, RELOAD = 1.05;
const GLOW = 0.12;                   // 出たレーザーに当たる時間

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const inX = x => clamp(x, R + 6, W - R - 6), inY = y => clamp(y, R + 6, H - R - 6);

/** 点と、線（始点と向き。始点の後ろは含めない）の距離 */
export function lineDist(s, x, y) {
  const px = x - s.ox, py = y - s.oy, k = Math.max(0, px * s.dx + py * s.dy);
  return Math.hypot(px - s.dx * k, py - s.dy * k);
}
/** 線が部屋の端に着くまでの長さ */
export function reach(s) {
  const tx = s.dx > 0 ? (W - s.ox) / s.dx : s.dx < 0 ? -s.ox / s.dx : 1e9;
  const ty = s.dy > 0 ? (H - s.oy) / s.dy : s.dy < 0 ? -s.oy / s.dy : 1e9;
  return Math.min(tx, ty);
}
/** 今のまま動いたら2秒後にいる所。だれの物も、みんなに見えている */
export const shadow = (p, t = DELAY) => ({ x: inX(p.x + p.vx * t), y: inY(p.y + p.vy * t) });

export class Sim {
  constructor({ mode = 'duel', reveal = 0.6, time = 0 } = {}) {
    this.mode = mode; this.base = this.reveal = Math.min(reveal, DELAY); this.left = time;
    this.t = 0; this.ps = []; this.shots = []; this.ev = []; this.n = 0; this.over = false; this.live = false;
  }
  add(o) {
    const p = {
      id: this.ps.length, name: '', hue: 200, team: this.ps.length, x: W / 2, y: H / 2, vx: 0, vy: 0, ix: 0, iy: 0, lx: W / 2, ly: H / 2,
      hp: 3, max: 3, ammo: AMMO, load: 0, reload: RELOAD, speed: SPEED, inv: 0, down: false, score: 0, own: 0, shotsN: 0, hitsN: 0, best: 0, size: R, hist: [], ...o,
    };
    p.max = p.hp; this.ps.push(p); return p;
  }
  say(type, o) { this.ev.push({ type, t: this.t, ...o }); }
  /** ago 秒前にいた所 */
  past(p, ago) { const h = p.hist, i = Math.max(0, h.length - 1 - Math.round(ago * 60)); return h[i] ?? { x: p.x, y: p.y }; }
  aim(p, x, y) { p.lx = x; p.ly = y; }
  canFire(p) { return this.live && !this.over && !p.down && p.ammo >= 1; }
  fire(p, x = p.lx, y = p.ly, o = {}) {
    if (!this.canFire(p)) return null;
    let dx = x - p.x, dy = y - p.y; const d = Math.hypot(dx, dy); if (d < 1) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
    p.ammo--; p.shotsN++;
    const s = { id: ++this.n, by: p.id, ox: p.x, oy: p.y, dx, dy, tx: x, ty: y, t0: this.t, at: this.t + DELAY, hit: new Set(), was: this.ps.map(q => ({ x: q.x, y: q.y })), fired: false, ...o };
    this.shots.push(s); this.say('shot', { s, p }); return s;
  }
  hurt(q, s) {
    if (q.inv > 0 || q.down || s.hit.has(q.id)) return;
    const by = this.ps[s.by], self = by === q, mate = !self && by.team === q.team;
    if (mate) return;
    s.hit.add(q.id);
    const from = s.was[q.id] ?? q, lead = self ? 0 : Math.round(Math.hypot(q.x - from.x, q.y - from.y));
    if (self) q.own++; else { by.hitsN++; by.best = Math.max(by.best, lead); }
    if (this.mode === 'duel') { if (!(self && this.easy)) q.hp--; if (q.hp <= 0) q.down = true; }
    else { q.hp = q.max; if (self) q.score = Math.max(0, q.score - 1); else by.score++; }
    q.inv = 1.4;
    this.say('hit', { s, p: q, by, self, lead, from, path: q.hist.slice(-Math.round(DELAY * 60)).filter((_, i) => i % 6 === 0) });
    if (q.down) this.say('down', { p: q, by, self });
  }
  step(dt) {
    this.t += dt;
    // 長引くほど、相手の線が見えるのが遅くなる
    if (this.mode === 'duel') this.reveal = this.base * (1 - 0.55 * clamp((this.t - 30) / 45, 0, 1));
    for (const p of this.ps) {
      if (p.down) { p.vx *= 0.94; p.vy *= 0.94; continue; }
      const m = Math.hypot(p.ix, p.iy), k = m > 1 ? 1 / m : 1, f = 1 - Math.exp(-ACCEL * dt);
      p.vx += (p.ix * k * p.speed - p.vx) * f; p.vy += (p.iy * k * p.speed - p.vy) * f;
      const x = p.x + p.vx * dt, y = p.y + p.vy * dt;
      p.x = inX(x); p.y = inY(y); if (p.x !== x) p.vx = 0; if (p.y !== y) p.vy = 0;
      p.inv = Math.max(0, p.inv - dt);
      if (p.ammo < AMMO) { p.load += dt; if (p.load >= p.reload) { p.load -= p.reload; p.ammo++; this.say('load', { p }); } } else p.load = 0;
      p.hist.push({ x: p.x, y: p.y }); if (p.hist.length > 180) p.hist.shift();
    }
    // 丸どうしは重ならず、やわらかく押し合う
    for (let i = 0; i < this.ps.length; i++) for (let j = i + 1; j < this.ps.length; j++) {
      const a = this.ps[i], b = this.ps[j]; if (a.down || b.down) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, o = a.size + b.size + 6 - d; if (o <= 0) continue;
      const f = o * 0.25 / d; a.x = inX(a.x - dx * f); a.y = inY(a.y - dy * f); b.x = inX(b.x + dx * f); b.y = inY(b.y + dy * f);
    }
    for (const s of this.shots) {
      if (this.t < s.at) continue;
      if (!s.fired) { s.fired = true; s.end = s.at + GLOW; this.say('beam', { s, p: this.ps[s.by] }); }
      if (this.t <= s.end && !this.over) for (const q of this.ps) {
        const d = lineDist(s, q.x, q.y);
        if (d < q.size + BEAM) this.hurt(q, s);
        else if (d < q.size + BEAM + 16 && s.by !== q.id && !s.hit.has(q.id) && !s.near?.has(q.id)) { (s.near ??= new Set()).add(q.id); this.say('near', { s, p: q }); }
      }
    }
    this.shots = this.shots.filter(s => !s.fired || this.t < s.end + 0.5);
    if (this.over || !this.live) return;
    if (this.mode === 'duel') {
      const teams = new Set(this.ps.filter(p => !p.down).map(p => p.team));
      if (teams.size <= 1) this.finish([...teams][0] ?? null);
    } else { this.left = Math.max(0, this.left - dt); if (this.left === 0) this.finish(null); }
  }
  finish(team) { if (this.over) return; this.over = true; this.shots = this.shots.filter(s => s.fired); this.say('over', { team }); }
}

/** 狙われてから2秒間の動き方の記録。向いていた方を上にして、どこへ動いたかを残す */
export class Habit {
  constructor(list = []) { this.list = list; this.wait = []; }
  on(sim, me) {
    for (const s of sim.shots) if (s.by !== me.id && !s.noted) { s.noted = true; this.wait.push({ at: s.at, x: me.x, y: me.y, vx: me.vx, vy: me.vy, sx: s.ox, sy: s.oy }); }
    while (this.wait.length && sim.t >= this.wait[0].at) {
      const w = this.wait.shift(), v = Math.hypot(w.vx, w.vy), mv = v > 60;
      let hx = w.vx, hy = w.vy; if (!mv) { hx = w.x - w.sx; hy = w.y - w.sy; } // 止まっていたら、撃った相手から離れる向きを上に
      const h = Math.hypot(hx, hy) || 1; hx /= h; hy /= h;
      const dx = (me.x - w.x) / (SPEED * DELAY), dy = (me.y - w.y) / (SPEED * DELAY);
      if (me.down) continue;
      this.list.push([+(dx * hx + dy * hy).toFixed(3), +(-dx * hy + dy * hx).toFixed(3), mv ? 1 : 0]); if (this.list.length > 80) this.list.shift();
    }
  }
  static kind([f, r]) { const d = Math.hypot(f, r); if (d < 0.2) return 'stay'; const a = Math.atan2(r, f) * 180 / Math.PI; return Math.abs(a) < 40 ? 'go' : Math.abs(a) > 130 ? 'back' : a > 0 ? 'right' : 'left'; }
  /** いちばん多い動き方と、その割合 */
  top(moving = null) {
    const l = moving === null ? this.list : this.list.filter(a => a[2] === moving); if (l.length < 4) return null;
    const c = {}; for (const a of l) { const k = Habit.kind(a); c[k] = (c[k] ?? 0) + 1; }
    const [k, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return { k, rate: n / l.length, n: l.length };
  }
}
