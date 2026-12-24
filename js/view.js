// 絵。星図の上で、2023年の版と同じ「淡い色に濃い縁の丸」が戦う。
import { W, H, R, BEAM, DELAY, AMMO, shadow, reach, clamp } from './sim.js';
const TAU = Math.PI * 2;
/** 2023年の版と同じ色の作り方（HSV） */
export function hsv(h, s, v, a = 1) {
  const f = n => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255); };
  return `rgba(${f(5)},${f(3)},${f(1)},${a})`;
}
const body = p => hsv(p.hue, 0.4 * (p.sat ?? 1), 1), edge = p => hsv(p.hue, 0.75 * (p.sat ?? 1), 0.8), glow = (p, a) => hsv(p.hue, 0.6 * (p.sat ?? 1), 1, a);
const INK = 'rgba(242,234,211,', GOLD = 'rgba(240,216,144,';

export class View {
  constructor(cv) { this.cv = cv; this.bare = true; this.c = cv.getContext('2d'); this.bits = []; this.rings = []; this.reads = []; this.beams = []; this.words = []; this.shake = 0; this.flash = 0; this.t = 0; this.dawn = 0; this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
    this.w = w; this.h = h; this.d = d; this.cv.width = w * d; this.cv.height = h * d;
    const mx = w > h ? 24 : 12, my = w > h ? (h < 480 ? 14 : 46) : 92;
    this.k = this.bare ? Math.max(w / W, h / H) * 1.02 : Math.min((w - mx * 2) / W, (h - my * 2) / H); this.ox = (w - W * this.k) / 2; this.oy = (h - H * this.k) / 2; this.sky = null;
  }
  toWorld(x, y) { return [(x - this.ox) / this.k, (y - this.oy) / this.k]; }
  toScreen(x, y) { return [this.ox + x * this.k, this.oy + y * this.k]; }

  paintSky() {
    const cv = this.sky = document.createElement('canvas'); cv.width = this.cv.width; cv.height = this.cv.height;
    const c = cv.getContext('2d'), { w, h, d } = this; c.scale(d, d); let seed = 20230423; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#080a17'; c.fillRect(0, 0, w, h);
    const g = () => (r() + r() + r() - 1.5) / 1.5, area = w * h;
    // 天の川: 斜めに流れる塵
    const cl = Array.from({ length: 16 }, (_, i) => { const u = i / 15, x = w * (-0.05 + u * 1.1), y = h * (0.92 - u * 0.85) + g() * h * 0.16; return [x, y, Math.min(w, h) * (0.16 + r() * 0.2), 218 + r() * 42]; });
    for (const [x, y, s, hue] of cl) { const q = c.createRadialGradient(x, y, 0, x, y, s * 1.7); q.addColorStop(0, `hsla(${hue},60%,38%,.17)`); q.addColorStop(1, `hsla(${hue},60%,30%,0)`); c.fillStyle = q; c.fillRect(0, 0, w, h); }
    const n = Math.min(5200, area / 210);
    for (let i = 0; i < n; i++) { const q = cl[Math.floor(r() * cl.length)], far = r() < 0.42, x = far ? r() * w : q[0] + g() * q[2] * 2, y = far ? r() * h : q[1] + g() * q[2] * 2, a = 0.12 + r() ** 3 * 0.75; c.fillStyle = `hsla(${215 + r() * 50},${40 + r() * 40}%,${72 + r() * 18}%,${a})`; const s = 0.4 + r() ** 4 * 1.1; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
    for (let i = 0; i < area / 42000; i++) { const x = r() * w, y = r() * h, s = 0.9 + r() * 1.1, hue = r() < 0.3 ? 42 : 210; const q = c.createRadialGradient(x, y, 0, x, y, s * 9); q.addColorStop(0, `hsla(${hue},70%,85%,.4)`); q.addColorStop(1, `hsla(${hue},70%,60%,0)`); c.fillStyle = q; c.fillRect(x - 20, y - 20, 40, 40); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, s * 0.7, 0, TAU); c.fill(); }
    if (this.bare) return;
    // 部屋の縁。目盛りは50ごと、長い目盛りは200ごと
    const [x0, y0] = this.toScreen(0, 0), [x1, y1] = this.toScreen(W, H), k = this.k; c.lineWidth = 1;
    c.fillStyle = 'rgba(120,140,220,.035)'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = INK + '.5)'; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.strokeStyle = INK + '.17)'; c.strokeRect(x0 - 7, y0 - 7, x1 - x0 + 14, y1 - y0 + 14);
    c.strokeStyle = INK + '.42)'; c.beginPath();
    for (let i = 0; i <= W; i += 50) { const l = i % 200 ? 3 : 7, x = x0 + i * k; c.moveTo(x, y0); c.lineTo(x, y0 - l); c.moveTo(x, y1); c.lineTo(x, y1 + l); }
    for (let i = 0; i <= H; i += 50) { const l = i % 200 ? 3 : 7, y = y0 + i * k; c.moveTo(x0, y); c.lineTo(x0 - l, y); c.moveTo(x1, y); c.lineTo(x1 + l, y); } c.stroke();
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); c.strokeStyle = INK + '.055)'; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.arc(cx, cy, i * 150 * k, 0, TAU); c.stroke(); } c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.moveTo(cx + Math.cos(a) * 150 * k, cy + Math.sin(a) * 150 * k); c.lineTo(cx + Math.cos(a) * 900 * k, cy + Math.sin(a) * 900 * k); } c.stroke(); c.restore();
  }

  // ---- できごと ----
  burst(x, y, col, n, v) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.25 + Math.random()); this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: 0.4 + Math.random() * 0.6, col, r: 1.5 + Math.random() * 3.5, a: Math.random() * TAU }); } if (this.bits.length > 500) this.bits.splice(0, this.bits.length - 500); }
  on(e, me) {
    if (e.type === 'shot') this.rings.push({ x: e.s.ox, y: e.s.oy, t: 0, l: 0.45, r0: 22, r1: 60, col: glow(e.p, 1) });
    if (e.type === 'shot' && e.s.say) this.words.push({ p: e.p, text: e.s.say, t: 0, l: 1.7 });
    if (e.type === 'beam') { const l = reach(e.s); this.beams.push({ s: e.s, l, t: 0, p: e.p }); for (let i = 0; i < l; i += 46) this.bits.push({ x: e.s.ox + e.s.dx * i, y: e.s.oy + e.s.dy * i, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, t: 0, l: 0.3 + Math.random() * 0.5, col: glow(e.p, 1), r: 1 + Math.random() * 2, a: 0 }); this.shake = Math.max(this.shake, 2.5); }
    if (e.type === 'hit') {
      this.burst(e.p.x, e.p.y, body(e.p), 26, 330); this.burst(e.p.x, e.p.y, '#fff', 10, 480); this.rings.push({ x: e.p.x, y: e.p.y, t: 0, l: 0.6, r0: 20, r1: 170, col: '#fff', w: 5 }); this.shake = Math.max(this.shake, e.p === me ? 13 : 9); e.p.ouch = 0.7;
      if (e.p === me) this.flash = 0.5;
      if (!e.self && (e.by === me || e.p === me)) this.reads.push({ path: [e.from, ...e.path, { x: e.p.x, y: e.p.y }], lead: e.lead, t: 0, mine: e.by === me, by: e.by });
    }
    if (e.type === 'near' && e.p === me) this.rings.push({ x: e.p.x, y: e.p.y, t: 0, l: 0.35, r0: 26, r1: 40, col: GOLD + '1)', w: 2 });
    if (e.type === 'down') { this.burst(e.p.x, e.p.y, body(e.p), 60, 520); this.shake = 18; e.p.gone = 0; }
  }

  draw(sim, me, dt, o = {}) {
    this.t += dt; if (this.bare !== !!o.title) { this.bare = !!o.title; this.resize(); } if (!this.sky) this.paintSky();
    const c = this.c, { d, k } = this; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(this.sky, 0, 0);
    this.shake *= Math.exp(-dt * 9); const sx = (Math.random() - 0.5) * this.shake * (this.calm ? 0 : 1), sy = (Math.random() - 0.5) * this.shake * (this.calm ? 0 : 1);
    c.setTransform(d * k, 0, 0, d * k, d * (this.ox + sx), d * (this.oy + sy));
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    const px = 1 / k; // 画面の1px
    if (sim) {
      for (const s of sim.shots) if (!s.fired) this.wait(c, sim, s, me, px, o);
      if (!o.title) for (const p of sim.ps) if (!p.down) this.future(c, p, me, px, o);
      if (me && !me.down && o.aim && sim.live && !sim.over) this.aimLine(c, me, px);
    }
    c.globalCompositeOperation = 'lighter';
    this.beams = this.beams.filter(b => (b.t += dt) < 0.62);
    for (const b of this.beams) {
      const { s, l } = b, a = b.t < 0.12 ? 1 : Math.pow(1 - (b.t - 0.12) / 0.5, 2), w = BEAM * 2 * (b.t < 0.12 ? 1 : 0.3 + a * 0.6), x = s.ox + s.dx * l, y = s.oy + s.dy * l;
      // 光のにじみは、横切る向きのぼかしで
      c.save(); c.translate(s.ox, s.oy); c.rotate(Math.atan2(s.dy, s.dx)); const h = w * 3.4, g = c.createLinearGradient(0, -h, 0, h);
      for (const [q, k2] of [[0, 0], [0.22, 0.05], [0.36, 0.2], [0.45, 0.6], [0.5, 0.9], [0.55, 0.6], [0.64, 0.2], [0.78, 0.05], [1, 0]]) g.addColorStop(q, glow(b.p, a * k2)); c.fillStyle = g; c.fillRect(0, -h, l, h * 2);
      const e = c.createRadialGradient(0, 0, 0, 0, 0, h); e.addColorStop(0, glow(b.p, a * 0.9)); e.addColorStop(0.3, glow(b.p, a * 0.25)); e.addColorStop(1, glow(b.p, 0)); c.fillStyle = e; c.fillRect(-h, -h, h * 2, h * 2); c.restore();
      c.lineCap = 'round'; c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w * 0.8; line(c, s.ox, s.oy, x, y);
    }
    c.globalCompositeOperation = 'source-over';
    if (sim) for (const p of sim.ps) this.ball(c, sim, p, me, dt, px, o);
    this.bits = this.bits.filter(b => (b.t += dt) < b.l);
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - dt * 2.6; b.vy *= 1 - dt * 2.6; const q = 1 - b.t / b.l; c.globalAlpha = q; c.fillStyle = b.col; star(c, b.x, b.y, b.r * (0.6 + q), b.a + b.t * 3); } c.globalAlpha = 1;
    this.rings = this.rings.filter(r => (r.t += dt) < r.l);
    for (const r of this.rings) { const q = r.t / r.l, e = 1 - (1 - q) ** 3; c.globalAlpha = 1 - q; c.strokeStyle = r.col; c.lineWidth = (r.w ?? 2.5) * (1 - q * 0.6); c.beginPath(); c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, 0, TAU); c.stroke(); } c.globalAlpha = 1;
    // 当てたとき: 2秒前にいた所から、当たった所までの道すじ
    this.reads = this.reads.filter(r => (r.t += dt) < 1.9);
    for (const r of this.reads) {
      const q = clamp(r.t / 0.35, 0, 1), a = r.t > 1.4 ? 1 - (r.t - 1.4) / 0.5 : 1, n = Math.ceil(r.path.length * q), A = r.path[0], B = r.path[r.path.length - 1]; c.globalAlpha = a;
      c.strokeStyle = r.mine ? GOLD + '.95)' : INK + '.6)'; c.lineWidth = Math.max(2, 1.5 * px); c.setLineDash([2, 9]); c.lineCap = 'round'; c.beginPath(); r.path.slice(0, n).forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); c.setLineDash([]);
      c.lineWidth = Math.max(1.5, px); c.beginPath(); c.arc(A.x, A.y, R * 0.9, 0, TAU); c.stroke(); c.fillStyle = c.strokeStyle;
      if (r.mine) { const up = B.y > 110 ? -1 : 1, big = r.lead >= 300 ? 1.35 : r.lead >= 180 ? 1.1 : 0.9, fs = Math.max(30, 17 * px) * big * (1 + 0.35 * (1 - clamp(r.t / 0.18, 0, 1))); label(c, `読み ${r.lead}`, clamp(B.x, 90, W - 90), B.y + up * 62, fs, a); }
    }
    c.globalAlpha = 1; c.restore();
    this.words = this.words.filter(w => (w.t += dt) < w.l && !w.p.down);
    for (const w of this.words) this.bubble(c, w, px);
    if (this.dawn > 0) { c.setTransform(d, 0, 0, d, 0, 0); const q = Math.min(1, this.dawn += dt * 0.22), g = c.createLinearGradient(0, this.h, 0, 0); g.addColorStop(0, `rgba(255,186,120,${0.85 * q})`); g.addColorStop(0.35, `rgba(236,130,150,${0.6 * q})`); g.addColorStop(0.75, `rgba(90,110,200,${0.42 * q})`); g.addColorStop(1, `rgba(40,60,150,${0.3 * q})`); c.fillStyle = g; c.fillRect(0, 0, this.w, this.h); }
    if (o.cursor && me && !me.down) this.cursor(c, me, px, o.touch);
    if (o.stick) this.stick(c, o.stick);
    if (this.flash > 0) { this.flash -= dt; c.setTransform(d, 0, 0, d, 0, 0); const g = c.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.7); g.addColorStop(0, 'rgba(255,80,80,0)'); g.addColorStop(1, `rgba(255,80,80,${Math.max(0, this.flash) * 0.7})`); c.fillStyle = g; c.fillRect(0, 0, this.w, this.h); }
  }
  /** 出る前のレーザー */
  wait(c, sim, s, me, px, o) {
    const p = sim.ps[s.by], u = clamp((sim.t - s.t0) / DELAY, 0, 1), left = s.at - sim.t, own = p === me, l = reach(s), x = s.ox + s.dx * l, y = s.oy + s.dy * l, see = own || o.all || left <= sim.reveal;
    if (see) {
      const v = own || o.all ? u : 1 - left / sim.reveal;
      // これから通る帯
      c.lineCap = 'butt'; c.strokeStyle = glow(p, own ? 0.05 + 0.1 * u : 0.1 + 0.22 * v); c.lineWidth = BEAM * 2; line(c, s.ox, s.oy, x, y);
      c.strokeStyle = glow(p, own ? 0.5 : 0.55 + 0.45 * v); c.lineWidth = Math.max(1.2, px); if (own) c.setLineDash([3, 9]); line(c, s.ox, s.oy, x, y); c.setLineDash([]);
      // 根元から先へ、2秒かけて光が走る。端に着いたら出る
      c.strokeStyle = glow(p, 0.95); c.lineWidth = Math.max(2.2, 1.6 * px); line(c, s.ox, s.oy, s.ox + s.dx * l * u, s.oy + s.dy * l * u); c.fillStyle = '#fff'; star(c, s.ox + s.dx * l * u, s.oy + s.dy * l * u, 8, this.t * 4);
    }
    // 撃った場所の星は、だれにでも見える
    c.fillStyle = body(p); star(c, s.ox, s.oy, 10 + 3 * Math.sin(sim.t * 10), sim.t * 1.5); c.strokeStyle = glow(p, 0.9); c.lineWidth = Math.max(2, 1.4 * px); c.beginPath(); c.arc(s.ox, s.oy, 19, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - u)); c.stroke();
  }
  /** 2秒先の影 */
  future(c, p, me, px, o) {
    const s = shadow(p), q = p.sh ??= { x: s.x, y: s.y }; q.x += (s.x - q.x) * 0.22; q.y += (s.y - q.y) * 0.22; const dd = Math.hypot(q.x - p.x, q.y - p.y), a = clamp((dd - 30) / 60, 0, 1) * (p === me ? 0.55 : 1); if (a <= 0.02) return;
    c.globalAlpha = a; c.strokeStyle = glow(p, 0.55); c.lineWidth = Math.max(1.4, px); c.setLineDash([1, 11]); c.lineCap = 'round'; const ux = (q.x - p.x) / dd, uy = (q.y - p.y) / dd; line(c, p.x + ux * 30, p.y + uy * 30, q.x - ux * 24, q.y - uy * 24);
    c.setLineDash([5, 6]); c.lineDashOffset = -this.t * 18; c.strokeStyle = glow(p, 0.9); c.beginPath(); c.arc(q.x, q.y, p.size, 0, TAU); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; c.fillStyle = glow(p, 0.13); c.fill();
    if (o.tag) { c.globalAlpha = a; label(c, `${DELAY}秒先`, clamp(q.x, 48, W - 48), q.y + (q.y > H - 70 ? -42 : 42), Math.max(17, 12 * px), 1, INK + '.9)'); } c.globalAlpha = 1;
  }
  aimLine(c, me, px) { const d = Math.hypot(me.lx - me.x, me.ly - me.y); if (d < 30) return; const s = { ox: me.x, oy: me.y, dx: (me.lx - me.x) / d, dy: (me.ly - me.y) / d }, l = reach(s); c.strokeStyle = INK + (me.ammo >= 1 ? '.2)' : '.07)'); c.lineWidth = px; line(c, s.ox + s.dx * 28, s.oy + s.dy * 28, s.ox + s.dx * l, s.oy + s.dy * l); }
  ball(c, sim, p, me, dt, px, o) {
    if (p.down) return; p.ouch = Math.max(0, (p.ouch ?? 0) - dt); if (p.inv > 0 && p.ouch <= 0 && Math.sin(this.t * 40) > 0.2) c.globalAlpha = 0.35;
    const v = Math.hypot(p.vx, p.vy), a = Math.atan2(p.vy, p.vx), q = Math.min(0.13, v / 1900), r = p.size;
    const g = c.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 2.6); g.addColorStop(0, glow(p, 0.35)); g.addColorStop(1, glow(p, 0)); c.fillStyle = g; c.fillRect(p.x - r * 3, p.y - r * 3, r * 6, r * 6);
    c.save(); c.translate(p.x, p.y); if (p.ouch > 0) c.translate(Math.sin(this.t * 90) * p.ouch * 6, 0); c.rotate(a); c.scale(1 + q, 1 - q); c.rotate(-a);
    c.fillStyle = body(p); c.strokeStyle = edge(p); c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r - 2, 0, TAU); c.fill(); c.stroke(); if (p === me) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, 1.5 * px); c.beginPath(); c.arc(0, 0, r + 4, 0, TAU); c.stroke(); }
    // 目は、狙っている方を見る
    const ex = p.lx - p.x, ey = p.ly - p.y, el = Math.hypot(ex, ey) || 1, m = Math.min(1, el / 60), gx = ex / el * m * r * 0.36, gy = ey / el * m * r * 0.32; c.fillStyle = c.strokeStyle = '#20223a'; const bl = (this.t * 0.37 + p.id * 0.31) % 1 > 0.965;
    if (p.ouch > 0) { c.lineWidth = 2.4; c.lineCap = 'round'; for (const n of [-1, 1]) { c.beginPath(); c.moveTo(n * 9, -5); c.lineTo(n * 3.5, -1); c.lineTo(n * 9, 3); c.stroke(); } }
    else for (const n of [-1, 1]) { c.beginPath(); c.ellipse(gx + n * r * 0.26, gy - 1, r * 0.115, bl ? 0.8 : r * 0.2, 0, 0, TAU); c.fill(); }
    c.restore(); c.globalAlpha = 1;
    if (o.title) return;
    if (sim.mode === 'duel') for (let i = 0; i < p.max; i++) { const x = p.x + (i - (p.max - 1) / 2) * 15; c.fillStyle = i < p.hp ? (p === me ? '#fff' : body(p)) : INK + '.2)'; star(c, x, p.y - r - 15, i < p.hp ? 6.5 : 4, 0); }
    if (o.names || (p.tag && sim.mode === 'duel')) label(c, p.name, p.x, p.y + r + 21, Math.max(15, 11 * px), 0.85, INK + '.9)');
  }
  bubble(c, w, px) {
    const fs = Math.max(20, 14 * px), a = w.t > w.l - 0.3 ? (w.l - w.t) / 0.3 : 1; c.font = `${fs}px "Zen Kaku Gothic New",sans-serif`; const tw = c.measureText(w.text).width + fs * 1.2, x = clamp(w.p.x, tw / 2 + 8, W - tw / 2 - 8), y = w.p.y > 120 ? w.p.y - 62 : w.p.y + 66; c.globalAlpha = a;
    c.fillStyle = '#f2ead3'; c.beginPath(); c.roundRect(x - tw / 2, y - fs * 0.95, tw, fs * 1.9, fs * 0.9); c.fill(); c.fillStyle = '#12142a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(w.text, x, y + 1); c.globalAlpha = 1;
  }
  cursor(c, me, px, touch) {
    if (touch) { for (let i = 0; i < AMMO; i++) { const a = Math.PI / 2 + (i - 1) * 0.5; c.fillStyle = i < me.ammo ? GOLD + '1)' : INK + '.22)'; c.beginPath(); c.arc(me.x + Math.cos(a) * 34, me.y + Math.sin(a) * 34, 4, 0, TAU); c.fill(); } return; }
    const x = me.lx, y = me.ly, r = 13 * px, u = me.ammo < AMMO ? me.load / me.reload : 0; c.strokeStyle = INK + (me.ammo ? '1)' : '.4)'); c.lineWidth = 1.6 * px; c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); c.lineTo(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15); } c.stroke();
    for (let i = 0; i < AMMO; i++) { const a = Math.PI / 2 + (1 - i) * 0.55, X = x + Math.cos(a) * r * 2, Y = y + Math.sin(a) * r * 2; c.fillStyle = i < me.ammo ? GOLD + '1)' : INK + '.2)'; c.beginPath(); c.arc(X, Y, 3.2 * px, 0, TAU); c.fill(); if (i === me.ammo) { c.strokeStyle = GOLD + '1)'; c.lineWidth = 1.5 * px; c.beginPath(); c.arc(X, Y, 3.2 * px, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); } }
  }
  stick(c, s) { c.setTransform(this.d, 0, 0, this.d, 0, 0); c.strokeStyle = INK + '.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(s.x, s.y, 44, 0, TAU); c.stroke(); c.fillStyle = INK + '.5)'; c.beginPath(); c.arc(s.x + s.dx * 34, s.y + s.dy * 34, 15, 0, TAU); c.fill(); }
}
const line = (c, a, b, x, y) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); };
function star(c, x, y, r, a) { c.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.36 : r, b = a + i * TAU / 8 - Math.PI / 2; c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } c.closePath(); c.fill(); }
function label(c, t, x, y, fs, a = 1, col = '#f7e6b0') { c.font = `${fs}px "Zen Antique","Zen Kaku Gothic New",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = fs * 0.22; c.strokeStyle = `rgba(8,10,23,${0.75 * a})`; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
