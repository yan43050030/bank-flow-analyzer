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
const out = {};
const missing = [];
for (const n of [...names].sort()) {
  const ic = icons.icons[n];
  if (!ic) { missing.push(n); continue; }
  out[n] = ic.body.replace(/fill="currentColor"/g, '');
}
fs.writeFileSync('src/data/art.ts', `// 自动生成：node scripts/extract-art.mjs\n// 图标来自 game-icons.net，CC BY 3.0\nexport const ART: Record<string, string> = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
console.log('icons', Object.keys(out).length, 'missing', missing.join(' '));
