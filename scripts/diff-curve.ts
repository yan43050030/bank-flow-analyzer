// 难度曲线体检：机器人打整局，每一战开打前用它当时的阵容试打这个对手 N 次（每场独立随机种子），记下「这一战胜率」。
// 看同一段里 野怪 / 精英 / 首领 是否递进，打完首领后下一段是否突然变简单。
// 注意：深层只统计「活着打到这一层的局」（幸存者偏差），样本少的行别按面值读——深层请用 tower-ladder.ts。
// npx vite-node scripts/diff-curve.ts [mode=classic|story|tower] [局数] [难度]   环境变量 N=每战试打次数（默认 24）
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { trial, mean, sd, pct, applyOverrides } from './lib/measure';
import { CONFIG } from '../src/core/config';
applyOverrides(CONFIG);
const mode = (process.argv[2] ?? 'classic') as any;
const runs = Number(process.argv[3] ?? 16);
const diff = (process.argv[4] ?? 'normal') as any;
const N = Number(process.env.N ?? 24);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
type Row = { key: string; ord: number; w: number[]; runs: Set<number> };
const rows = new Map<string, Row>();
const add = (key: string, ord: number, w: number, run: number) => { const r = rows.get(key) ?? { key, ord, w: [], runs: new Set() }; r.w.push(w); r.runs.add(run); rows.set(key, r); };
const jumps: number[] = [];
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 5100 + i * 37, { mode, difficulty: diff });
  let seen = -1, prev: { node: string; w: number } | null = null;
  for (let k = 0; k < 9000 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase as any;
    if (ph.kind === 'battle' && ph.seed !== seen && ph.node !== 'duel') {
      seen = ph.seed;
      const w = trial(g.playerLoadout(), ph.enemy, N, ph.seed ^ 0x5bd1e995).win;
      const seg = mode === 'tower' ? g.floor : g.s.segment + 1;
      const node = ph.node as string;
      const o = { wild: 0, elite: 1, arena: 2, boss: 3 }[node] ?? 0;
      add(`${String(seg).padStart(2)} ${node}`, seg * 10 + o, w, i);
      if (prev && (prev.node === 'boss' || prev.node === 'arena')) jumps.push(w - prev.w);
      prev = { node, w };
    }
    botStep(g, 2);
  }
}
console.log(`每战试打 ${N} 次（胜率最小刻度 ${(100 / N).toFixed(1)}%）；「局」= 有几局打到这里，「场」= 一共几场`);
for (const r of [...rows.values()].sort((a, b) => a.ord - b.ord)) {
  const few = r.runs.size < 5 ? '  ⚠样本少' : '';
  console.log(`${r.key.padEnd(10)} 胜率 ${pct(mean(r.w))} ±${pct(sd(r.w))}  ${'█'.repeat(Math.round(mean(r.w) * 20)).padEnd(20)}  ${String(r.runs.size).padStart(2)} 局 / ${String(r.w.length).padStart(3)} 场${few}`);
}
if (jumps.length) console.log(`首领之后第一战：胜率平均 ${mean(jumps) >= 0 ? '+' : ''}${pct(mean(jumps))}（${jumps.length} 次）`);
