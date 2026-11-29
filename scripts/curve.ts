// 难度曲线：每座擂台 / 首领的胜率，看哪里突然变难：npx tsx scripts/curve.ts [局数] [模式] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import type { Difficulty } from '../src/core/config';
const runs = Number(process.argv[2] ?? 40);
const mode = (process.argv[3] ?? 'classic') as 'classic' | 'story';
const diff = (process.argv[4] ?? 'normal') as Difficulty;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const fights: Record<string, [number, number]> = {}; // key → [胜, 场]
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 7000 + i * 97, { mode, difficulty: diff, championFight: false });
  for (let k = 0; k < 3000 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase;
    if (ph.kind === 'battle' && (ph.node === 'arena' || ph.node === 'boss')) {
      const key = mode === 'story' ? `第${Math.floor(g.s.segment / 3) + 1}章${ph.node === 'boss' ? '首领' : '擂台'}` : `擂台${g.s.trophies + 1}`;
      const w0 = g.s.stats.wins;
      botStep(g, 2);
      const r = (fights[key] ??= [0, 0]);
      r[1]++;
      if (g.s.stats.wins > w0) r[0]++;
      continue;
    }
    botStep(g, 2);
  }
}
for (const [k, [w, n]] of Object.entries(fights)) console.log(`${k}：胜率 ${Math.round((w / n) * 100)}%（${n} 场）`);
