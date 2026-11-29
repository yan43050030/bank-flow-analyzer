// 强度标准报告：npx tsx scripts/power-standard.ts
import { partnerVerdicts, relicScores, PARTNER_BAND, RELIC_TARGET } from '../src/core/standard';
const pv = partnerVerdicts();
console.log(`伙伴（性价比 / 同品质中位数，标准区间 ${PARTNER_BAND[0]}~${PARTNER_BAND[1]}）`);
for (const x of pv) if (x.verdict !== '标准') console.log(`  ${x.verdict} ${x.name} T${x.tier} ×${x.ratio}（价值 ${x.value}，${x.price} 金）`);
console.log(`  标准 ${pv.filter((x) => x.verdict === '标准').length} / ${pv.length}`);
const rs = relicScores();
console.log(`\n秘宝（等效"全体效果 +X%"，取最适合的流派，目标 T1 ${RELIC_TARGET[1].join('~')} / T2 ${RELIC_TARGET[2].join('~')} / T3 ${RELIC_TARGET[3].join('~')}）`);
for (const r of rs.sort((a, b) => b.bestPct - a.bestPct)) console.log(`  ${r.verdict} ${r.name} T${r.tier}：${r.best} +${r.bestPct}%（平均 ${r.avgPct}%）`);
