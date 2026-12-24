// 相手の動かし方。どの相手も「動きのくせ」と「狙いのくせ」を1つずつ持つ。
import { W, H, R, BEAM, DELAY, SPEED, clamp, inX, inY, lineDist, shadow, Habit } from './sim.js';
const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;

/** 動きのくせ。行きたい向き [x, y] を返す */
const MOVES = {
  still: () => [0, 0],
  // 左右に行ったり来たり
  swing(b, p) { const m = b.m; m.d ??= 1; if (p.x > W * 0.75) m.d = -1; if (p.x < W * 0.25) m.d = 1; return [m.d, clamp((m.y0 ??= p.y) - p.y, -30, 30) / 60]; },
  // 輪を描く
  ring(b, p) { const m = b.m, cx = W / 2, cy = H / 2, r = m.r ?? 235, a = Math.atan2(p.y - cy, p.x - cx) + 0.5 * (m.d ??= Math.random() < 0.5 ? 1 : -1); return to(p, cx + Math.cos(a) * r, cy + Math.sin(a) * r); },
  // 進んで、止まる
  hop(b, p, sim) { const m = b.m; if (!(sim.t < m.until)) { m.go = !m.go; m.until = sim.t + (m.go ? 1.15 : 1.0); if (m.go) { m.x = rnd(140, W - 140); m.y = rnd(120, H - 120); } } return m.go ? to(p, m.x, m.y) : [0, 0]; },
  // 相手の影へ寄っていく
  chase(b, p, sim, foe) { const s = shadow(foe), d = Math.hypot(s.x - p.x, s.y - p.y); return d > 210 ? to(p, s.x, s.y) : perp(p, s, b.m.d ??= 1); },
  // ふつうに歩き、撃たれたら、少しあとで逆へ行く
  liar(b, p, sim, foe) {
    const m = b.m; for (const s of sim.shots) if (s.by === foe.id && !(m.seen >= s.id)) { m.seen = s.id; m.flip = sim.t + 0.45; }
    if (m.flip && sim.t > m.flip) { m.flip = 0; m.a = (m.a ?? 0) + Math.PI; }
    return roam(b, p, sim, 0.25);
  },
  roam: (b, p, sim) => roam(b, p, sim, 1),
};
const to = (p, x, y) => { const d = Math.hypot(x - p.x, y - p.y); return d < 12 ? [0, 0] : [(x - p.x) / d, (y - p.y) / d]; };
const perp = (p, s, d) => { const [x, y] = to(p, s.x, s.y); return [-y * d, x * d]; };
function roam(b, p, sim, turn) {
  const m = b.m; m.a ??= rnd(0, TAU); if (!(sim.t < m.next)) { m.next = sim.t + rnd(0.7, 1.7); m.a += rnd(-1.3, 1.3) * turn; }
  // 壁の手前で内へ曲がる
  const x = p.x + Math.cos(m.a) * 150, y = p.y + Math.sin(m.a) * 150;
  if (x < 60 || x > W - 60) m.a = Math.PI - m.a; if (y < 60 || y > H - 60) m.a = -m.a;
  return [Math.cos(m.a), Math.sin(m.a)];
}

/** 狙いのくせ。撃つ点の並びを返す */
const AIMS = {
  here: (b, p, foe) => [{ x: foe.x, y: foe.y }],
  shadow: (b, p, foe) => [shadow(foe)],
  both: (b, p, foe) => [shadow(foe), { x: foe.x, y: foe.y }],
  half: (b, p, foe) => [shadow(foe, Math.random() < 0.5 ? DELAY : DELAY * 0.45)],
  // 影と、影と逆の側
  twist: (b, p, foe) => { const s = shadow(foe), o = { x: inX(foe.x - (s.x - foe.x) * 0.7), y: inY(foe.y - (s.y - foe.y) * 0.7) }; return [s, o]; },
  // これまでの動き方から、いちばんありそうな所
  read: (b, p, foe) => {
    const l = b.habit?.list ?? [], v = Math.hypot(foe.vx, foe.vy), mv = v > 60 ? 1 : 0, c = l.filter(a => a[2] === mv), top = b.habit?.top(mv);
    if (c.length < 4 || !top) return [shadow(foe)];
    const same = c.filter(a => Habit.kind(a) === top.k), a = same[Math.floor(Math.random() * same.length)];
    let hx = foe.vx, hy = foe.vy; if (!mv) { hx = foe.x - p.x; hy = foe.y - p.y; } const h = Math.hypot(hx, hy) || 1; hx /= h; hy /= h;
    const k = SPEED * DELAY; b.say = top; return [{ x: inX(foe.x + (a[0] * hx - a[1] * hy) * k), y: inY(foe.y + (a[0] * hy + a[1] * hx) * k) }];
  },
};

export class Bot {
  constructor(p, o) { Object.assign(this, { move: 'roam', aim: 'shadow', every: [1.6, 2.4], react: 0.4, dodge: 0.6, miss: 0.1, wait: 1 }, o); this.p = p; this.m = { ...o.m }; this.know = new Map(); this.queue = []; this.next = this.wait; }
  step(sim, dt) {
    const p = this.p; if (p.down) return;
    const foes = sim.ps.filter(q => q.team !== p.team && !q.down);
    if (!(sim.t < this.pick) || !foes.includes(this.foe)) { this.pick = sim.t + rnd(3, 6); this.foe = foes.sort((a, b) => dist(a, p) * rnd(0.6, 1.4) - dist(b, p) * rnd(0.6, 1.4))[0]; }
    const foe = this.foe; if (!foe) { p.ix = p.iy = 0; return; }
    let [x, y] = MOVES[this.move](this, p, sim, foe);
    const dg = this.escape(sim); if (dg) [x, y] = dg;
    p.ix = x; p.iy = y;
    // 目は、次に撃つ所を先に見る
    const e = this.queue[0] ?? shadow(foe, 0.6), k = 1 - Math.exp(-9 * dt); p.lx += (e.x - p.lx) * k; p.ly += (e.y - p.ly) * k;
    if (!sim.live) return;
    this.next -= dt;
    if (this.queue.length && this.next <= 0) { const q = this.queue.shift(); if (sim.fire(p, q.x, q.y, this.say ? { say: this.say } : {})) this.say = null; this.next = this.queue.length ? 0.22 : rnd(...this.every); }
    else if (!this.queue.length && this.next <= 0.3 && p.ammo >= 1) this.queue = AIMS[this.aim](this, p, foe).slice(0, Math.floor(p.ammo)).map(q => ({ x: q.x + rnd(-1, 1) * this.miss * 260, y: q.y + rnd(-1, 1) * this.miss * 260 }));
  }
  /** 見えている線（自分の線は最初から、相手の線は出る直前だけ）をよける */
  escape(sim) {
    const p = this.p, need = p.size + BEAM + 14; let x = 0, y = 0, n = 0;
    for (const s of sim.shots) {
      if (s.fired) continue; const left = s.at - sim.t, own = s.by === p.id; if (!own && sim.ps[s.by].team === p.team) continue;
      if (own ? left > 0.75 : left > sim.reveal) continue;
      if (!own) { if (!this.know.has(s.id)) this.know.set(s.id, Math.random() < this.dodge ? sim.t + this.react * rnd(0.8, 1.25) : 1e9); if (sim.t < this.know.get(s.id)) continue; }
      const f = { x: p.x + p.vx * left * 0.5, y: p.y + p.vy * left * 0.5 }; if (lineDist(s, f.x, f.y) > need && lineDist(s, p.x, p.y) > need) continue;
      let side = Math.sign((f.x - s.ox) * -s.dy + (f.y - s.oy) * s.dx) || 1; // 線のどちら側にいるか
      const tx = p.x - s.dy * side * 60, ty = p.y + s.dx * side * 60; if (tx < 26 || tx > W - 26 || ty < 26 || ty > H - 26) side = -side;
      x += -s.dy * side; y += s.dx * side; n++;
    }
    if (!n) return null; const d = Math.hypot(x, y); return d < 0.05 ? null : [x / d, y / d];
  }
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
