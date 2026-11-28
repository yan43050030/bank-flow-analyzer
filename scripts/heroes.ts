// 各主角通关率：npx vite-node scripts/heroes.ts [runs]
import { HEROES } from '../src/data/relics';
import { simulateRun } from '../src/core/balance';
const runs = Number(process.argv[2] ?? 80);
for (const h of HEROES) {
  let w = 0, t = 0;
  for (let i = 0; i < runs; i++) { const r = simulateRun((i + 1) * 104729, h.id, 'normal'); if (r.won) w++; t += r.trophies; }
  console.log(`${h.name}: 普通难度通关 ${w}/${runs}，平均奖杯 ${(t / runs).toFixed(2)}`);
}
