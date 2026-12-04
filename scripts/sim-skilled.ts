// 用"大师"电脑（凑三连、凑种族、换弱卡）模拟熟练玩家打整局：npx vite-node scripts/sim-skilled.ts [局数] [模式] [难度...]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import type { Difficulty } from '../src/core/config';
const runs = Number(process.argv[2] ?? 30);
const modes = (process.argv[3] ? [process.argv[3]] : ['classic', 'story']) as ('classic' | 'story')[];
const diffs = (process.argv.length > 4 ? process.argv.slice(4) : ['easy', 'normal', 'hard']) as Difficulty[];
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
for (const mode of modes) for (const d of diffs) {
  let wins = 0, prog = 0, lvl = 0;
  const lossBy: Record<string, number> = {};
  for (let i = 0; i < runs; i++) {
    const g = Game.newRun(heroes[i % 6], 5000 + i * 131, { mode, difficulty: d, championFight: false, book: Number(process.env.BOOK ?? 1) });
    let losses = g.s.stats.losses;
    for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) {
      const ph = g.s.phase;
      const node = ph.kind === 'battle' ? ph.node : '';
      botStep(g, 2);
      if (g.s.stats.losses > losses) { lossBy[node] = (lossBy[node] ?? 0) + 1; losses = g.s.stats.losses; }
    }
    if (g.s.phase.kind === 'over' && g.s.phase.won) wins++;
    prog += mode === 'story' ? g.s.bosses ?? 0 : g.s.trophies;
    lvl += g.s.level;
  }
  console.log(`${mode} ${d}: 通关 ${wins}/${runs}（${Math.round((wins / runs) * 100)}%） 平均${mode === 'story' ? '首领' : '奖杯'} ${(prog / runs).toFixed(1)} 等级 ${(lvl / runs).toFixed(1)} 输在`, JSON.stringify(lossBy));
}
