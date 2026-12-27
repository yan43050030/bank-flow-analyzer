// 把 sim-card 的结果（jsonl）整理成详情页用的"整局评价"：npx vite-node scripts/card-ratings.ts 结果1.jsonl 结果2.jsonl ...
// 同一张卡多份结果（不同 SEED）按局数加权平均，和同种族全部卡的平均比 → 强 / 标准 / 弱。
// 不直接减"同种族对照组"：对照组只有一份，它的随机波动会把整个种族一起抬高或压低。
// 再按可信度往 0 收缩：几份结果之间差得越多，说明波动越大，越不该标"强 / 弱"。
import { readFileSync, writeFileSync } from 'node:fs';
const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)))
  .filter((r) => !r.id.startsWith('race:'));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const acc = new Map<string, { race: string; t: number; n: number; xs: number[] }>();
for (const r of rows) {
  const n = r.n ?? 16;
  const x = acc.get(r.id) ?? { race: r.race, t: 0, n: 0, xs: [] };
  x.t += r.t * n; x.n += n; x.xs.push(r.t);
  acc.set(r.id, x);
}
const cards = [...acc].map(([id, x]) => ({ id, ...x, m: x.t / x.n }));
const base: Record<string, number> = {};
for (const race of new Set(cards.map((c) => c.race))) base[race] = mean(cards.filter((c) => c.race === race).map((c) => c.m));
const raw = cards.map((c) => ({ id: c.id, n: c.n, d: c.m - base[c.race] }));
// 可信度 = 真实差异的方差 / 总方差；波动用同一张卡几份结果之间的方差估计（只有一份结果时不收缩）
const multi = cards.filter((c) => c.xs.length > 1);
const noise = multi.length ? mean(multi.map((c) => c.xs.reduce((a, x) => a + (x - mean(c.xs)) ** 2, 0) / (c.xs.length - 1) / c.xs.length)) : 0;
const total = mean(raw.map((r) => r.d ** 2));
const trust = Math.max(0, Math.min(1, 1 - noise / total));
const out: Record<string, { d: number; n: number }> = {};
for (const r of raw) out[r.id] = { d: Math.round(r.d * trust * 100) / 100, n: r.n };
console.log(`${raw.length} 张卡，总标准差 ${Math.sqrt(total).toFixed(2)}，波动 ${Math.sqrt(noise).toFixed(2)}，可信度 ${trust.toFixed(2)}`);
writeFileSync('src/data/cardRatings.ts', `// 整局评价（scripts/sim-card.ts + scripts/card-ratings.ts 生成）：带上这张卡、电脑优先买它，比同种族的平均多拿几座奖杯（困难经典模式，按可信度收缩过）\nexport const CARD_RATINGS: Record<string, { d: number; n: number }> = ${JSON.stringify(out)};\n`);
