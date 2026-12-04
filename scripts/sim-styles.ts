// 流派强度对比：电脑只买某一流派的伙伴（加上中立），打经典模式普通难度：npx tsx scripts/sim-styles.ts [局数]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { PARTNERS } from '../src/data/partners';
const runs = Number(process.argv[2] ?? 40);
const STYLES: Record<string, { hero: string; styles: string[] }> = {
  攻击: { hero: 'tamer', styles: ['attack'] },
  燃烧: { hero: 'dragonborn', styles: ['burn'] },
  剧毒: { hero: 'alchemist', styles: ['poison'] },
  护甲恢复: { hero: 'keeper', styles: ['regen'] },
  节奏: { hero: 'chronomancer', styles: ['tempo'] },
  控制: { hero: 'chronomancer', styles: ['__ctrl'] },
  护甲攻击: { hero: 'keeper', styles: ['__shieldAtk'] },
};
const inStyle = (p: (typeof PARTNERS)[number], styles: string[]) =>
  styles[0] === '__ctrl' ? p.actions.some((a) => a.kind === 'freeze' || a.kind === 'slow')
  : styles[0] === '__shieldAtk' ? !!p.reflectPer10Shield || p.actions.some((a) => a.kind === 'shield' || a.kind === 'shieldBash')
  : (p.styles ?? []).some((s) => styles.includes(s));
const diff = (process.argv[3] ?? 'normal') as 'normal';
for (const [name, cfg] of Object.entries(STYLES)) {
  const ids = PARTNERS.filter((p) => !p.token && !p.retired && inStyle(p, cfg.styles)).map((p) => p.id);
  let wins = 0, prog = 0;
  for (let i = 0; i < runs; i++) {
    const g = Game.newRun(cfg.hero, 9000 + i * 77, { mode: 'classic', difficulty: diff, championFight: false });
    for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) botStep(g, 2, { ids });
    if (g.s.phase.kind === 'over' && g.s.phase.won) wins++;
    prog += g.s.trophies;
  }
  console.log(`${name}（${ids.length} 个伙伴）：通关 ${Math.round((wins / runs) * 100)}% 平均奖杯 ${(prog / runs).toFixed(1)}`);
}
