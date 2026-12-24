// 七人の相手。hint は対戦前に出す一言で、読み方の手がかりになる。
export const FOES = [
  { key: 'furiko', name: 'ふりこ', hue: 205, hint: '右、左、右、左。', hp: 3, reveal: 0.95,
    bots: [{ move: 'swing', aim: 'here', every: [2.6, 3.4], dodge: 0, miss: 0.05, at: [0.5, 0.25] }] },
  { key: 'gururi', name: 'ぐるり', hue: 145, hint: 'まるく歩く。止まる気はない。', hp: 3, reveal: 0.85,
    bots: [{ move: 'ring', aim: 'shadow', every: [2.1, 2.9], dodge: 0.15, react: 0.5, miss: 0.08, at: [0.5, 0.2125] }] },
  { key: 'tomare', name: 'とまりぎ', hue: 45, hint: '進んで、休んで、また進む。', hp: 3, reveal: 0.75,
    bots: [{ move: 'hop', aim: 'half', every: [1.6, 2.3], dodge: 0.35, react: 0.45, miss: 0.05, at: [0.75, 0.275] }] },
  { key: 'futago', name: 'ふたご', hue: 325, hint: '二人いる。はさまれないように。', hp: 2, reveal: 0.75,
    bots: [{ name: 'あね', move: 'roam', aim: 'shadow', every: [2.4, 3.2], dodge: 0.35, react: 0.42, miss: 0.08, at: [0.25, 0.25] }, { name: 'いもうと', hue: 285, move: 'swing', aim: 'here', every: [2.4, 3.2], dodge: 0.35, react: 0.42, miss: 0.04, at: [0.75, 0.2875], wait: 2.2 }] },
  { key: 'uragiri', name: 'うらはら', hue: 265, hint: '撃たれたら、逆へ行く。', hp: 4, reveal: 0.6,
    bots: [{ move: 'liar', aim: 'twist', every: [1.8, 2.4], dodge: 0.55, react: 0.33, miss: 0.03, at: [0.25, 0.25] }] },
  { key: 'kagefumi', name: 'かげふみ', hue: 15, hint: 'あなたの影をめがけて来る。', hp: 3, reveal: 0.65,
    bots: [{ move: 'chase', aim: 'both', every: [2.2, 2.9], dodge: 0.5, react: 0.36, miss: 0.03, at: [0.5, 0.1875] }] },
  { key: 'yomibito', name: 'よみびと', hue: 0, sat: 0, hint: 'ここまでのあなたの動きを、全部見ていた。', hp: 5, reveal: 0.55,
    bots: [{ move: 'roam', aim: 'read', every: [1.0, 1.7], dodge: 0.7, react: 0.3, miss: 0.02, at: [0.5, 0.225] }] },
];
