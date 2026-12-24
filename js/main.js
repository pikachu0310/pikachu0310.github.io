import { Sim, Habit, W, H, setRoom, clamp } from './sim.js';
import { Bot } from './bots.js';
import { FOES } from './levels.js';
import { View, hsv } from './view.js';
import * as snd from './audio.js';

const $ = s => document.querySelector(s), cv = $('#cv'), ui = $('#ui');
const KEY = 'mirai-yochi', store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 残せない所でも遊べる */ } };
store.hue ??= Math.floor(Math.random() * 360); store.done ??= 0; store.best ??= 0; store.lost ??= 0; save();

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let touch = matchMedia('(pointer: coarse)').matches;
setRoom(innerHeight > innerWidth);
const view = new View(cv); view.calm = calm;
const habit = new Habit(store.habit ?? []);

let sim, me = null, bots = [], scene = 'title', foe = null, slow = 0, freeze = 0, guide = null, onEnd = null, pausedAt = 0;
const keys = new Set(), mouse = { x: innerWidth * 0.6, y: innerHeight * 0.4 }; let stick = null, fires = new Map();

// ---- 操作 ----
const DIR = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => {
  snd.wake();
  if (DIR[e.code]) { keys.add(e.code); if (me) e.preventDefault(); }
  if (e.code === 'Space' && me && !e.repeat) { e.preventDefault(); shoot(); }
  if (e.code === 'Escape' && scene !== 'title') title();
  if ((e.code === 'Enter' || e.code === 'Space') && !me) { const b = ui.querySelector('.main'); if (b && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); b.click(); } }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); stick = null; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; touch = false; } });
cv.addEventListener('pointerdown', e => {
  snd.wake(); if (e.pointerType !== 'mouse') return; mouse.x = e.clientX; mouse.y = e.clientY; touch = false; if (me) { e.preventDefault(); [me.lx, me.ly] = view.toWorld(mouse.x, mouse.y); shoot(); }
});
// 指: 動かすとスティック、短くたたくと、その場所へ撃つ
cv.addEventListener('touchstart', e => { snd.wake(); touch = true; e.preventDefault(); for (const t of e.changedTouches) fires.set(t.identifier, { x: t.clientX, y: t.clientY, t: performance.now(), move: false }); }, { passive: false });
cv.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const f = fires.get(t.identifier); if (!f) continue; const dx = t.clientX - f.x, dy = t.clientY - f.y, d = Math.hypot(dx, dy); if (!f.move && d > 13) { f.move = true; if (!stick) stick = { id: t.identifier, x: f.x, y: f.y, dx: 0, dy: 0 }; } if (stick?.id === t.identifier) { const m = Math.min(1, d / 38); stick.dx = dx / (d || 1) * m; stick.dy = dy / (d || 1) * m; if (d > 58) { stick.x = t.clientX - dx / d * 58; stick.y = t.clientY - dy / d * 58; f.x = stick.x; f.y = stick.y; } } } }, { passive: false });
const lift = e => { for (const t of e.changedTouches) { const f = fires.get(t.identifier); fires.delete(t.identifier); if (stick?.id === t.identifier) stick = null; else if (f && !f.move && e.type === 'touchend' && performance.now() - f.t < 450 && me) { [me.lx, me.ly] = view.toWorld(t.clientX, t.clientY); shoot(); } } };
cv.addEventListener('touchend', lift); cv.addEventListener('touchcancel', lift);
function shoot() { if (!sim.fire(me)) return; if (guide?.on) guide.on('shot'); }

// ---- 場面 ----
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
function panel(html, acts = {}) { ui.replaceChildren(); if (!html) return null; const s = el(html); s.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && acts[b.dataset.a]) { snd.wake(); snd.ui(b.classList.contains('main') ? 1 : 0); acts[b.dataset.a](b); } }); ui.append(s); return s; }
function bar(name, note = '') { $('#bar').hidden = !name; $('#barName').textContent = name ?? ''; $('#barNote').textContent = note; }
function tell(t) { const g = $('#guide'); if (!t) { g.hidden = true; return; } if (g.dataset.t === t && !g.hidden) return; g.hidden = true; g.dataset.t = t; g.innerHTML = t; requestAnimationFrame(() => { g.hidden = false; }); }
function reset() { view.dawn = 0; sim = null; me = null; bots = []; guide = null; onEnd = null; slow = freeze = 0; stick = null; view.reads.length = view.words.length = view.beams.length = 0; tell(null); bar(null); $('#rank').hidden = true; }
/** 相手の色が自分と似ていたら、離す */
const apart = hue => { const d = ((hue - store.hue + 540) % 360) - 180; return Math.abs(d) < 45 ? (store.hue + (d < 0 ? -62 : 62) + 360) % 360 : hue; };
const vars = (hue, sat = 1) => `--c:${hsv(hue, 0.4 * sat, 1)};--e:${hsv(hue, 0.75 * sat, 0.8)}`;

function title() {
  reset(); scene = 'title'; document.body.classList.remove('play'); $('#bQuit').hidden = true; snd.setMood(0); setRoom(innerHeight > innerWidth); view.resize();
  sim = new Sim({ mode: 'brawl', time: 1e9, reveal: 2 }); sim.live = true;
  [store.hue, store.hue + 150, store.hue + 255].forEach((hue, i) => bots.push(new Bot(sim.add({ hue: hue % 360, x: W * (0.45 + 0.2 * i), y: H * (0.3 + 0.2 * i) }), { move: 'roam', aim: 'shadow', every: [1.6, 2.6], dodge: 0.8, react: 0.25, miss: 0.08, wait: 0.6 + i })));
  const n = store.done, next = FOES[Math.min(n, 6)];
  const s = panel(`<section class="title"><h1>未来予知</h1>
    <p>${touch ? 'タップ' : 'クリック'}してから2秒後に、レーザーが出る。<br>相手の動きを読んで、先に置く。</p>
    ${n ? `<ol class="path" aria-label="七人の相手">${FOES.map((f, i) => `<li class="${i < n ? 'done' : i === n ? 'now' : ''}" style="${vars(f.hue, f.sat)}">${i <= n ? `<button data-a="pick" data-i="${i}" aria-label="${f.name}" title="${f.name}"></button>` : ''}</li>`).join('')}</ol>` : ''}
    <div class="menu"><button class="b main" data-a="go">${n === 0 ? 'はじめる' : n >= 7 ? 'よみびとと、もう一度' : `つづき — ${next.name}`}</button>${n ? '<button class="b" data-a="brawl">大乱闘 90秒</button>' : ''}<button class="b" data-a="hue"><span class="dot" style="${vars(store.hue)}"></span>色を変える</button></div>
    <p class="origin">2023年4月に30時間で作りかけた<a href="2023/">「未来予知」の予定だった物</a>の、つづき。<br>2019年に作った物のつづき: <a href="danmaku/">三角関数弾幕</a>・<a href="cursor/">カーソルゲーム</a></p></section>`, {
    go: () => duel(Math.min(n, 6)), brawl: () => brawl(), pick: b => duel(+b.dataset.i),
    hue: b => { store.hue = (store.hue + 47) % 360; save(); sim.ps[0].hue = store.hue; b.querySelector('.dot').style = vars(store.hue); },
  });
  return s;
}

function start(mode, o) { reset(); setRoom(innerHeight > innerWidth); view.resize(); scene = mode; document.body.classList.add('play'); $('#bQuit').hidden = false; sim = new Sim(o); }

function duel(i) {
  foe = FOES[i]; start('duel', { mode: 'duel', reveal: foe.reveal }); sim.easy = i === 0; snd.setMood(i >= 5 ? 2 : 1);
  me = sim.add({ team: 0, name: 'あなた', hue: store.hue, x: W / 2, y: H * 0.78, hp: 3 }); me.lx = W / 2; me.ly = H * 0.3;
  for (const b of foe.bots) { const p = sim.add({ team: 1, name: b.name ?? foe.name, hue: foe.sat === 0 ? 0 : apart(b.hue ?? foe.hue), sat: foe.sat, hp: foe.hp, x: W * b.at[0], y: H * b.at[1], tag: !!b.name, lx: me.x, ly: me.y }); bots.push(new Bot(p, { ...b, habit, wait: b.wait ?? 1.2 })); }
  bar(foe.name, `${i + 1} / 7`);
  const card = panel(`<section class="card"><span class="no">${i + 1}人目</span><h2>${foe.name}</h2><p>${foe.hint}</p></section>`);
  const go = () => { if (sim.live || foe !== FOES[i] || !card.isConnected) return; panel(''); sim.live = true; if (i === 0 && !store.done) teach(); };
  card.addEventListener('pointerdown', () => { snd.wake(); go(); }); setTimeout(go, 2100);
  onEnd = team => {
    const won = team === 0; store.habit = habit.list; const rec = me.best > store.best; store.best = Math.max(store.best, me.best); if (won) store.done = Math.max(store.done, i + 1); else store.lost++; save();
    setTimeout(() => { if (scene !== 'duel') return; tell(null); won ? snd.win() : snd.lose(); won && i === 6 ? ending(rec) : result(i, won, rec); }, 1300);
  };
}

/** 1人目だけの手ほどき。やってみたら次へ進む */
function teach() {
  const b = bots[0]; b.next = 1e9; let step = 0, moved = 0, last = { x: me.x, y: me.y }, seen = false;
  const T = [touch ? '画面をなぞると動く' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> か矢印キーで動く', touch ? '撃ちたい所をたたく。レーザーは2秒後に出る' : 'クリックした方へ、2秒後にレーザーが出る', '点線の丸は、2秒後にいそうな所。行き先を撃とう', '★が光ったら、2秒後に来る。線が見えたら、よけよう', null];
  const to = n => { step = n; tell(T[n]); }; to(0); let until = 0;
  guide = {
    on(k, e) { if (k === 'shot' && step === 1) to(2); if (k === 'hit' && e.p !== me && step <= 2) { tell('当たり！'); step = 3; b.next = 1.6; } if (k === 'shot2' && !seen) { seen = true; to(3); until = sim.t + 5; } },
    tick() { moved += Math.hypot(me.x - last.x, me.y - last.y); last = { x: me.x, y: me.y }; if (step === 0 && moved > 160) to(1); if (seen && until && sim.t > until) { until = 0; tell(null); } if (step === 2 && sim.t > 40 && b.next > 1e6) b.next = 1; },
  };
}

const HOW = { go: 'そのまま進む', back: '引き返す', left: '左へ曲がる', right: '右へ曲がる', stay: 'その場に残る' };
/** 狙われてから2秒間に、どこへ動いたか */
function chart() {
  const l = habit.list.filter(a => a[2]); if (l.length < 4) return '';
  const top = habit.top(1), pt = l.slice(-40), P = ([f, r]) => [100 + clamp(r, -1.08, 1.08) * 78, 100 - clamp(f, -1.08, 1.08) * 78];
  return `<figure><svg viewBox="0 0 200 200" role="img" aria-label="狙われたときの動き"><g fill="none" stroke="#f2ead3"><circle cx="100" cy="100" r="78" stroke-opacity=".45"/><circle cx="100" cy="100" r="39" stroke-opacity=".18"/><path d="M100 14v172M14 100h172" stroke-opacity=".14"/></g><path d="M100 5l5 9h-10z" fill="#f2ead3"/>${pt.map(a => { const [x, y] = P(a), on = Habit.kind(a) === top.k; return `<path d="M100 100L${x.toFixed(1)} ${y.toFixed(1)}" stroke="${on ? '#f0d890' : '#f2ead3'}" stroke-opacity="${on ? 0.42 : 0.13}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${on ? '#f0d890' : '#9aa3cf'}"/>`; }).join('')}<circle cx="100" cy="100" r="8" fill="${hsv(store.hue, 0.4, 1)}" stroke="${hsv(store.hue, 0.75, 0.8)}" stroke-width="3"/></svg><figcaption>狙われると、${HOW[top.k]}<br>${top.n}回のうち ${Math.round(top.rate * top.n)}回</figcaption></figure>`;
}
const facts = rec => `<dl><dt>当てた</dt><dd>${me.hitsN}<small>${me.shotsN}発のうち</small></dd><dt>いちばん遠い読み</dt><dd>${me.best}${rec && me.best ? '<small>自己ベスト</small>' : ''}</dd>${me.own ? `<dt>自分のに当たった</dt><dd>${me.own}</dd>` : ''}</dl>`;

function result(i, won, rec) {
  document.body.classList.remove('play'); const next = FOES[i + 1];
  const tip = won ? '' : ({ furiko: '端まで行くと、向きを変える。', gururi: '点線の丸より、少し内側を通る。', tomare: '止まったところは狙い目。でも、2秒は待ってくれない。', futago: '二人を結ぶ線の上には、立たない。', uragiri: '撃ってから、少しして逆へ曲がる。来た道のほうを撃つ。', kagefumi: '近づいて来る。引きつけて、自分の前に置く。', yomibito: 'いつもと違う動きをすると、当てられない。' })[foe.key];
  panel(`<section class="res"><h2>${won ? `${foe.name}を読みきった` : `${foe.name}に読まれた`}</h2>${tip ? `<p>${tip}</p>` : ''}<div class="cols">${facts(rec)}${chart()}</div><div class="menu">${won ? `<button class="b main" data-a="next">次は ${next.name}</button><button class="b" data-a="again">もう一度</button>` : '<button class="b main" data-a="again">もう一度</button>'}<button class="b" data-a="home">表紙へ</button></div></section>`, { next: () => duel(i + 1), again: () => duel(i), home: title });
}
function ending(rec) {
  view.dawn = 0.01;
  document.body.classList.remove('play');
  const text = `「未来予知」で7人全員を読みきった。いちばん遠い読みは ${store.best}。`;
  panel(`<section class="res"><h2>7人全員を、読みきった</h2><p>よみびとは、これまでのあなたの動きだけを見て撃っていました。</p><div class="cols">${facts(rec)}${chart()}</div><div class="menu"><button class="b main" data-a="brawl">大乱闘へ</button><button class="b" data-a="share">結果をコピー</button><button class="b" data-a="home">表紙へ</button></div></section>`, { brawl, home: title, share: b => copy(b, text) });
}
async function copy(b, text) { const t = `${text}\nhttps://pikachu0310.github.io/`; try { await navigator.clipboard.writeText(t); b.textContent = 'コピーしました'; } catch { prompt('コピーしてください', t); } }

function brawl() {
  start('brawl', { mode: 'brawl', reveal: 0.65, time: 90 }); snd.setMood(1);
  const at = [[0.5, 0.78], [0.2, 0.25], [0.8, 0.25], [0.18, 0.7], [0.82, 0.7]], pick = FOES.filter(f => f.bots.length === 1).sort(() => Math.random() - 0.5).slice(0, 4);
  me = sim.add({ name: 'あなた', hue: store.hue, x: W * at[0][0], y: H * at[0][1] });
  pick.forEach((f, i) => bots.push(new Bot(sim.add({ name: f.name, hue: f.sat === 0 ? 0 : apart(f.hue), sat: f.sat, x: W * at[i + 1][0], y: H * at[i + 1][1] }), { ...f.bots[0], habit, every: [1.5, 2.4], dodge: Math.max(0.35, f.bots[0].dodge), react: 0.34, wait: 0.5 + i * 0.4 })));
  const card = panel('<section class="card"><h2>大乱闘</h2><p>90秒。当てた数で勝負</p></section>'); const go = () => { if (!card.isConnected) return; panel(''); sim.live = true; }; card.addEventListener('pointerdown', go); setTimeout(go, 1700);
  onEnd = () => {
    const l = order(), rank = l.indexOf(me) + 1, rec = me.best > store.best; store.best = Math.max(store.best, me.best); store.habit = habit.list; const top = me.score > (store.brawl ?? 0); store.brawl = Math.max(store.brawl ?? 0, me.score); save();
    setTimeout(() => {
      if (scene !== 'brawl') return; document.body.classList.remove('play'); $('#rank').hidden = true; rank === 1 ? snd.win() : snd.lose();
      panel(`<section class="res"><h2>${rank === 1 ? 'いちばん先を読んでいた' : `${rank}位`}</h2><div class="cols"><table>${l.map(p => `<tr class="${p === me ? 'me' : ''}"><td><span class="dot" style="${vars(p.hue, p.sat)}"></span>${p.name}</td><td>${p.score}</td></tr>`).join('')}</table>${chart()}</div><p>${top && me.score ? '最多得点を更新。' : `これまでの最多は ${store.brawl}点。`}いちばん遠い読みは ${me.best}${rec && me.best ? '（自己ベスト）' : ''}。</p><div class="menu" style="margin-top:1rem"><button class="b main" data-a="again">もう一度</button><button class="b" data-a="share">結果をコピー</button><button class="b" data-a="home">表紙へ</button></div></section>`, { again: brawl, home: title, share: b => copy(b, `「未来予知」の大乱闘で${me.score}点、${rank}位。いちばん遠い読みは ${me.best}。`) });
    }, 900);
  };
}
const order = () => [...sim.ps].sort((a, b) => b.score - a.score || (a === me ? -1 : 1));
function rank() { const l = order(), r = $('#rank'); r.hidden = false; r.innerHTML = l.map(p => `<li class="${p === me ? 'me' : ''}"><span class="dot" style="${vars(p.hue, p.sat)}"></span>${p.name}<b>${p.score}</b></li>`).join(''); }

const SAY = { go: 'そのまま行くでしょ', back: '戻るんでしょ', left: '左に曲がるでしょ', right: '右に曲がるでしょ', stay: '動かないでしょ' };
function events() {
  for (const e of sim.ev) {
    if (e.type === 'shot' && e.s.say) e.s.say = SAY[e.s.say.k];
    view.on(e, me); if (scene !== 'title') snd.play(e, me);
    if (e.type === 'hit' && scene !== 'title') { if (e.p === me || e.by === me) freeze = 0.075; if (e.p !== me && e.by === me) guide?.on('hit', e); if (e.self && e.p === me && !store.selfTold) { store.selfTold = 1; save(); const g = guide; tell('自分の線にも当たる。撃ったら、そこを離れよう'); setTimeout(() => { if (guide === g) tell(null); }, 4200); } if (scene === 'brawl') rank(); if (navigator.vibrate && touch && e.p === me) navigator.vibrate(60); }
    if (e.type === 'shot' && e.p !== me) guide?.on('shot2', e);
    if (e.type === 'down') slow = 0.9;
    if (e.type === 'over') onEnd?.(e.team);
  }
  sim.ev.length = 0;
}

// ---- 回す ----
let last = performance.now(), acc = 0, sec = -1;
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (now - last) / 1000); last = now; if (!sim || document.hidden) return; step(dt); }
function step(dt) {
  if (freeze > 0) { freeze -= dt; draw(dt * 0.1); return; }
  const k = slow > 0 ? 0.32 : 1; slow -= dt; acc += dt * k;
  if (me) {
    let x = 0, y = 0; for (const c of keys) { x += DIR[c][0]; y += DIR[c][1]; } if (stick) { x = stick.dx; y = stick.dy; } me.ix = x; me.iy = y;
    if (!touch) [me.lx, me.ly] = view.toWorld(mouse.x, mouse.y);
  }
  while (acc >= 1 / 60) { for (const b of bots) b.step(sim, 1 / 60); sim.step(1 / 60); if (me) habit.on(sim, me); acc -= 1 / 60; }
  events(); guide?.tick();
  if (scene === 'brawl' && Math.ceil(sim.left) !== sec) { sec = Math.ceil(sim.left); bar(`${sec}`, '秒'); if (sec === 20) snd.setMood(2); if ($('#rank').hidden && !sim.over) rank(); }
  draw(dt);
}
function draw(dt) { view.draw(sim, me, dt, { title: scene === 'title', all: scene === 'title', cursor: !!me && !sim.over, aim: !touch, touch, stick: stick && me ? stick : null, tag: guide && !store.done, names: scene === 'brawl' }); }

addEventListener('resize', () => { view.resize(); if (scene === 'title') title(); });
$('#bQuit').onclick = () => { snd.ui(); title(); };
const label = () => { $('#bSound').textContent = snd.muted ? '音 なし' : '音 あり'; }; snd.mute(!!store.mute); label();
$('#bSound').onclick = () => { snd.wake(); snd.mute(!snd.muted); store.mute = snd.muted; save(); label(); };
title(); requestAnimationFrame(frame);
// 撮影と確かめのための口
window.__g = { get sim() { return sim; }, get me() { return me; }, get bots() { return bots; }, duel, brawl, title, step, habit, store, view, keys, result: (i, w) => result(i, w, true), ending: () => ending(true) };
