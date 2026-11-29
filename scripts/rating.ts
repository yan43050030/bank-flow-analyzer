// 强度分报告：npx tsx scripts/rating.ts
import { rateAll, TYPE_INFO, PER_GOLD_TARGET } from '../src/core/rating';
const all = rateAll(1);
console.log(`强度分 = 20 秒标准战斗里的等效每秒伤害；每金目标 T1 ${PER_GOLD_TARGET[1]} / T2 ${PER_GOLD_TARGET[2]} / T3 ${PER_GOLD_TARGET[3]}（再乘类型系数），±20% 算标准`);
for (const r of all) console.log(`${r.verdict} ${r.name} T${r.tier} ${TYPE_INFO[r.type].icon}${TYPE_INFO[r.type].name} 强度 ${r.score}${r.peak !== undefined ? `（峰值 ${r.peak}）` : ''} 面板 ${r.formula} · ${r.price} 金 · 每金 ${r.perGold} / 目标 ${r.target} = ×${r.ratio}`);
const by = (t: number) => all.filter((r) => r.tier === t && r.type === 'stable').map((r) => r.perGold).sort((a, b) => a - b);
for (const t of [1, 2, 3]) { const xs = by(t); console.log(`T${t} 稳定型每金中位数 ${xs[Math.floor(xs.length / 2)]}`); }
console.log(`标准 ${all.filter((r) => r.verdict === '标准').length} / ${all.length}`);
