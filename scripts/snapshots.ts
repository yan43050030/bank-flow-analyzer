// 生成测量用快照：大师机器人打整局，第一次到达指定段 / 层（地图阶段）时存一份存档。
// npx vite-node scripts/snapshots.ts <mode> <难度> <到达点，逗号分隔> [局数]
// 例：npx vite-node scripts/snapshots.ts tower normal 30,45,55 40 → sim-snapshots/tower-normal.json
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { saveSnaps, BARE_TOWER, type Snap } from './lib/measure';
const mode = process.argv[2] as any, diff = process.argv[3] as any;
const ats = (process.argv[4] ?? '5').split(',').map(Number).sort((a, b) => a - b);
const runs = Number(process.argv[5] ?? 24);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const snaps: Snap[] = [];
for (let i = 0; i < runs; i++) {
  const hero = heroes[i % heroes.length], seed = 7300 + i * 61;
  const g = Game.newRun(hero, seed, { mode, difficulty: diff, ...(mode === 'tower' ? { tower: BARE_TOWER } : {}) });
  let next = 0;
  for (let k = 0; k < 12000 && g.s.phase.kind !== 'over' && next < ats.length; k++) {
    const at = mode === 'tower' ? g.floor : g.s.segment + 1;
    if (at >= ats[next] && g.s.phase.kind === 'map') { snaps.push({ mode, diff, at, hero, seed, state: JSON.parse(JSON.stringify(g.s)) }); next++; continue; }
    botStep(g, 2);
  }
}
const file = `${mode}-${diff}.json`;
saveSnaps(file, snaps);
const by = new Map<number, number>();
for (const s of snaps) by.set(s.at, (by.get(s.at) ?? 0) + 1);
console.log(`存了 ${snaps.length} 份快照 → sim-snapshots/${file}：`, [...by].map(([a, n]) => `第 ${a} ${mode === 'tower' ? '层' : '段'} ${n} 份`).join('，'));
