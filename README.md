# 未来予知

クリックしてから2秒後にレーザーが出る、読み合いのゲーム。https://pikachu0310.github.io/

2023年4月の kiichigojam に30時間で作り、「の予定だった物」で終わっていた物の続き。
当時の版は [`2023/`](2023/)（コードは [kiichigojam_2023-04-22](https://github.com/pikachu0310/kiichigojam_2023-04-22)）。

- 7人の相手が順に出る。動き方と狙い方のくせが、それぞれ違う
- 待ちの長さは、アドレスの後ろに `?wait=0.8` を付けると変えて遊びくらべられる（0.3〜2。ふつうは2秒。変えたときの記録は残らない）
- 点線の丸は「今のまま動いたら2秒後にいる所」。相手にも、自分のが見えている
- 7人目は、それまでの対戦で記録した、あなたの動き方だけを見て撃ってくる
- 大乱闘は5人で90秒

## 中身

組み立ての要らない、素の HTML と JavaScript。

| 場所 | 中身 |
|---|---|
| `js/sim.js` | 遊びの決まり。画面なしで Node でも動く |
| `js/bots.js`・`js/levels.js` | 相手の動き方と狙い方、7人の並び |
| `js/view.js` | 絵 |
| `js/audio.js` | 音と曲（その場で作る。1小節がちょうど2秒） |
| `js/main.js` | 場面と操作 |

- `node tools/balance.mjs 30` 相手の手ごわさを見る
- `node tools/fonts.mjs` 画面の文字を足したら、フォントを取り直す
- `python tools/shot.py title` 場面を撮る

フォント: Zen Antique・Zen Kaku Gothic New（SIL OFL 1.1）
