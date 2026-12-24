// 人のつもりの CPU を動かして、各相手の手ごわさを見る。 node tools/balance.mjs [試合数]
import { Sim, Habit, shadow } from '../js/sim.js'; import { Bot } from '../js/bots.js'; import { FOES } from '../js/levels.js';
const N = +(process.argv[2] ?? 200);
// 初めての人 / 慣れた人
const MEN = { 初めて: { move: 'roam', aim: 'here', every: [1.4, 2.4], dodge: 0.45, react: 0.38, miss: 0.12 }, ふつう: { move: 'roam', aim: 'shadow', every: [1.0, 1.7], dodge: 0.7, react: 0.3, miss: 0.08 }, 上手: { move: 'roam', aim: 'both', every: [0.9, 1.4], dodge: 0.9, react: 0.22, miss: 0.05 } };
for (const f of FOES) { const row = [];
  for (const [name, m] of Object.entries(MEN)) { let win = 0, time = 0, own = 0, hp = 0, shots = 0, draw = 0;
    for (let i = 0; i < N; i++) { const s = new Sim({ reveal: f.reveal }); s.live = true; const me = s.add({ team: 0, x: 600, y: 620, hp: 3 }); const hb = new Habit(); const bs = [new Bot(me, m)];
      for (const b of f.bots) bs.push(new Bot(s.add({ team: 1, x: b.at[0] * 1200, y: b.at[1] * 800, hp: f.hp }), { ...b, habit: hb }));
      let who = null; while (!s.over && s.t < 180) { for (const b of bs) b.step(s, 1 / 60); s.step(1 / 60); hb.on(s, me); for (const e of s.ev) if (e.type === 'over') who = e.team; s.ev.length = 0; }
      if (who === 0) win++; if (who === null) draw++; time += s.t; own += me.own; hp += me.hp; shots += me.shotsN; }
    row.push(`${name} 勝${Math.round(win / N * 100)}% ${(time / N).toFixed(0)}秒 残${(hp / N).toFixed(1)} 自爆${(own / N).toFixed(1)}`); }
  console.log(f.name.padEnd(6, '　'), row.join(' | ')); }
