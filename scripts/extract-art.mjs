// 从 @iconify-json/game-icons 中提取游戏用到的图标，生成 src/data/art.ts
// 图标来自 game-icons.net（CC BY 3.0），作者见 https://game-icons.net
import fs from 'node:fs';

const icons = JSON.parse(fs.readFileSync('node_modules/@iconify-json/game-icons/icons.json', 'utf8'));
const names = new Set();
for (const f of ['src/data/partners.ts', 'src/data/relics.ts', 'src/core/enemy.ts', 'src/ui/icons.ts', 'src/data/story.ts', 'src/data/spareArt.ts']) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/art:\s*'([a-z0-9-]+)'/g)) names.add(m[1]);
  for (const m of src.matchAll(/_ART\s*=\s*\[([^\]]+)\]/g)) for (const n of m[1].matchAll(/'([a-z0-9-]+)'/g)) names.add(n[1]);
  for (const m of src.matchAll(/gi\('([a-z0-9-]+)'\)/g)) names.add(m[1]);
}
// 路径坐标保留 1 位小数（512 网格上肉眼看不出差别），体积约小 30%
const fmt = (v) => { let t = (+v).toFixed(1); if (t.includes('.')) t = t.replace(/0+$/, '').replace(/\.$/, ''); t = t.replace(/^(-?)0\./, '$1.'); return t === '-0' ? '0' : t; };
const roundPath = (d) => { let o = '', prev = ''; for (const t of d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []) { if (/[a-zA-Z]/.test(t)) { o += t; prev = 'c'; continue; } const n = fmt(t); if (prev === 'n' && !n.startsWith('-')) o += ' '; o += n; prev = 'n'; } return o; };
const out = {};
const missing = [];
for (const n of [...names].sort()) {
  const ic = icons.icons[n];
  if (!ic) { missing.push(n); continue; }
  out[n] = ic.body.replace(/fill="currentColor"/g, '').replace(/ d="([^"]*)"/g, (_, d) => ` d="${roundPath(d)}"`);
}
fs.writeFileSync('src/data/art.ts', `// 自动生成：node scripts/extract-art.mjs\n// 图标来自 game-icons.net，CC BY 3.0\nexport const ART: Record<string, string> = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
console.log('icons', Object.keys(out).length, 'missing', missing.join(' '));
