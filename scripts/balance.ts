// 命令行平衡报告：npx vite-node scripts/balance.ts [runs]
import { allPartnerScores, simulate } from '../src/core/balance';
import { RACE_INFO } from '../src/data/partners';

const runs = Number(process.argv[2] ?? 120);
console.log('伙伴强度（★1，加入标准阵容后 30 秒内的净贡献；按每格排序）');
for (const s of allPartnerScores()) console.log(`${s.name.padEnd(6, '　')} ${RACE_INFO[s.race].name} T${s.tier} ${s.cells}格 ${String(s.price).padStart(2)}金  贡献 ${String(s.value).padStart(4)}  每格 ${String(s.perCell).padStart(4)}  每金 ${String(s.perGold).padStart(3)}`);
for (const d of ['easy', 'normal', 'hard', 'nightmare'] as const) {
  const r = simulate(runs, d);
  console.log(`\n${d}: 通关 ${r.wins}/${r.runs}（${Math.round((r.wins / r.runs) * 100)}%） 平均奖杯 ${r.avgTrophies} 平均等级 ${r.avgLevel} 一局总收入 ${r.avgGoldEarned} 结束时剩余 ${r.avgGoldLeft} 奖杯分布 ${r.trophyHist.join(' ')}`, r.lossBy);
}
