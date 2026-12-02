// 把 sim-card 的结果（jsonl）整理成详情页用的"整局评价"：npx vite-node scripts/card-ratings.ts 结果1.jsonl 结果2.jsonl ...
// 同一张卡多份结果按局数加权平均；和同种族对照组比多拿的奖杯数 → 强 / 标准 / 弱
import { readFileSync, writeFileSync } from 'node:fs';
const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)));
const acc = new Map<string, { race: string; t: number; n: number }>();
for (const r of rows) {
  const n = r.n ?? 16;
  const x = acc.get(r.id) ?? { race: r.race, t: 0, n: 0 };
  x.t += r.t * n; x.n += n;
  acc.set(r.id, x);
}
const base = Object.fromEntries([...acc].filter(([id]) => id.startsWith('race:')).map(([, x]) => [x.race, x.t / x.n]));
// 每局都多送了一张卡，所以整体偏正：减去所有卡的中位数，让"标准"= 平均水平
const raw = [...acc].filter(([id]) => !id.startsWith('race:')).map(([id, x]) => [id, x.t / x.n - base[x.race], x.n] as const);
const sorted = raw.map((r) => r[1]).sort((a, b) => a - b);
const med = sorted[Math.floor(sorted.length / 2)];
const out: Record<string, { d: number; n: number }> = {};
for (const [id, d, n] of raw) out[id] = { d: Math.round((d - med) * 100) / 100, n };
console.log('中位数', med.toFixed(2));
writeFileSync('src/data/cardRatings.ts', `// 整局评价（scripts/sim-card.ts + scripts/card-ratings.ts 生成）：带上这张卡、电脑优先买它，比同种族对照组多拿几座奖杯（困难经典模式）\nexport const CARD_RATINGS: Record<string, { d: number; n: number }> = ${JSON.stringify(out)};\n`);
console.log(Object.keys(out).length, 'cards', JSON.stringify(base));
