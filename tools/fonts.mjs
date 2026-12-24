// 画面で使う文字だけのフォントを取り直す（文字を足したら動かす）。Zen Antique・Zen Kaku Gothic New は SIL OFL 1.1。
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
const src = ['index.html', 'style.css', ...readdirSync('js').map(f => `js/${f}`)].map(f => readFileSync(f, 'utf8')).join('');
const text = [...new Set(src + '0123456789.%/ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')].filter(c => c > ' ').sort().join('');
mkdirSync('fonts', { recursive: true });
for (const [name, fam] of [['antique', 'Zen+Antique'], ['kaku', 'Zen+Kaku+Gothic+New:wght@500']]) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${fam}&text=${encodeURIComponent(text)}`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36' } })).text();
  const b = Buffer.from(await (await fetch(css.match(/url\((.+?)\)/)[1])).arrayBuffer()); writeFileSync(`fonts/${name}.woff2`, b); console.log(name, b.length);
}
