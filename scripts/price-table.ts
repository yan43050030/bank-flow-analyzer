// 价格表：各品质伙伴、传说、秘宝、其他商品的价格 vs 强度（对照用）
import { SHOP_PARTNERS, LEGENDS } from '../src/data/partners';
import { starPrice } from '../src/core/run';
import { CONFIG } from '../src/core/config';
import { rate } from '../src/core/rating';

const rows: Record<string, { n: number; p: number[]; r: number[] }> = {};
for (const d of SHOP_PARTNERS) {
  if (d.retired || d.token || d.legend) continue;
  for (const st of [1, 2, 3] as const) {
    const k = `T${d.tier}${d.size} ★${st}`;
    const r = rate(d.id, st).score;
    (rows[k] ??= { n: 0, p: [], r: [] }).n++;
    rows[k].p.push(starPrice(d, st)); rows[k].r.push(r);
  }
}
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
for (const [k, v] of Object.entries(rows).sort()) console.log(k.padEnd(10), '价', Math.min(...v.p), '-', Math.max(...v.p), ' 平均价', avg(v.p).toFixed(1), ' 强度', avg(v.r).toFixed(0), ' 强度/金', (avg(v.r) / avg(v.p)).toFixed(1));
const M = CONFIG.merchant;
for (const d of LEGENDS) console.log('传说', d.name, d.size, '强度', rate(d.id, 3).score.toFixed(0), '碎片价(段0/4/8)', [0, 4, 8].map((s) => Math.round(CONFIG.shard.price + CONFIG.shard.perSeg * s)).join('/'));
console.log('秘宝', CONFIG.relicPrice, '药剂', CONFIG.potionPrice, '开局金', CONFIG.startGold, '收入', JSON.stringify((CONFIG as any).reward ?? {}));
