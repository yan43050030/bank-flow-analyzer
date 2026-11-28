import { Game } from '../src/core/run';
import { Battle } from '../src/core/battle';
import { botShop, botArrange, botStep } from '../src/core/bot';
// 用电脑代替玩家，跑完整局，检查流程 + 统计不同对手档次的胜率
for (const kind of (process.argv[2] ? [process.argv[2]] : ['arena', 'race']) as ('arena' | 'race')[]) {
  for (const lvl of [0, 1, 2] as const) {
    let wins = 0, rounds = 0, n = Number(process.argv[3] ?? 48);
    for (let i = 0; i < n; i++) {
      const g = Game.newRun(['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'][i % 6], 1000 + i * 77, { difficulty: 'normal', versus: { kind, aiLevel: lvl } });
      let guard = 0;
      while (g.s.phase.kind !== 'over' && guard++ < 3000) {
        const ph = g.s.phase;
        if (kind === 'arena') {
          if (ph.kind === 'treasure') { if (ph.relics[0]) g.takeRelic(ph.relics[0]); g.cancelRelic(); g.advance(); }
          else if (ph.kind === 'shop') { botShop(g, 1); botArrange(g, 1); g.advance(); }
          else if (ph.kind === 'battle') { const b = new Battle(g.playerLoadout(), ph.enemy, ph.seed); g.finishBattle(b.runToEnd() === 0); }
          else if (ph.kind === 'vsResult') g.advance();
          else throw new Error('unexpected ' + ph.kind);
        } else {
          if (ph.kind === 'vsResult') g.advance();
          else botStep(g, 1);
        }
      }
      const ph = g.s.phase;
      if (ph.kind === 'over' && ph.won) wins++;
      rounds += g.s.vs!.round;
      if (i === 0) console.log(kind, lvl, 'sample end', JSON.stringify(ph), 'lamp', g.s.vs!.lamp, 'rounds', g.s.vs!.round, 'guard', guard);
    }
    console.log(kind, 'ai', lvl, 'player(老手) win%', Math.round((wins / n) * 100), 'avg rounds', (rounds / n).toFixed(1));
  }
}
