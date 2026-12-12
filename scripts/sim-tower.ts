// 爬塔模拟：大师电脑能爬多高。npx vite-node scripts/sim-tower.ts [局数]
import { CONFIG } from '../src/core/config';
import { applyOverrides } from './lib/measure';
applyOverrides(CONFIG);
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
const runs = Number(process.argv[2] ?? 20);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
for (const d of (process.env.DIFFS ?? 'easy,normal,hard').split(',') as ('easy' | 'normal' | 'hard')[]) {
  const floors: number[] = [];
  let q = 0, n = 0;
  for (let i = 0; i < runs; i++) {
    const g = Game.newRun(heroes[i % 6], 9000 + i * 17, { mode: 'tower', difficulty: d, tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });
    for (let k = 0; k < 6000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
    floors.push(g.floor);
    for (const u of g.s.board) { q += u.qual ?? 0; n++; }
  }
  floors.sort((a, b) => a - b);
  console.log(`${d}: 平均第 ${(floors.reduce((a, b) => a + b, 0) / runs).toFixed(1)} 层，中位 ${floors[runs >> 1]}，最高 ${floors[runs - 1]}，阵上平均品质 ${(q / n).toFixed(2)}`);
}
