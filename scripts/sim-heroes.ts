// 主角强度：每个主角用"大师"电脑打经典 / 故事普通难度：npx tsx scripts/sim-heroes.ts [局数] [模式]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { HEROES } from '../src/data/relics';
const runs = Number(process.argv[2] ?? 40);
const mode = (process.argv[3] ?? 'classic') as 'classic' | 'story';
for (const h of HEROES) {
  let wins = 0, prog = 0;
  for (let i = 0; i < runs; i++) {
    const g = Game.newRun(h.id, 4000 + i * 61, { mode, difficulty: 'normal', championFight: false });
    for (let k = 0; k < 3000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
    if (g.s.phase.kind === 'over' && g.s.phase.won) wins++;
    prog += mode === 'story' ? g.s.bosses ?? 0 : g.s.trophies;
  }
  console.log(`${h.name}：通关 ${Math.round((wins / runs) * 100)}% 平均${mode === 'story' ? '首领' : '奖杯'} ${(prog / runs).toFixed(1)}`);
}
