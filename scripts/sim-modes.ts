// 经典 / 故事两种模式的整局模拟：npx vite-node scripts/sim-modes.ts [runs]
import { simulate } from '../src/core/balance';
const runs = Number(process.argv[2] ?? 60);
for (const mode of ['classic', 'story'] as const)
  for (const d of ['easy', 'normal', 'hard'] as const) {
    const r = simulate(runs, d, undefined, 1, mode);
    console.log(`${mode} ${d}: 通关 ${r.wins}/${r.runs} 平均段数 ${r.avgSegment} 奖杯/首领 ${r.avgTrophies} 等级 ${r.avgLevel} 收入 ${r.avgGoldEarned}`, JSON.stringify(r.lossBy));
  }
