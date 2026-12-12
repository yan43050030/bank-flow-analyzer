// 同一场战斗、同一个玩家阵容：换随机种子重新生成敌人 R 次，看胜率分布有多散（校准前后对比）。
// npx vite-node scripts/foe-spread.ts [mode] [难度] [打到第几段/层]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
import { CONFIG } from '../src/core/config';
import { Rng } from '../src/core/rng';
const mode = (process.argv[2] ?? 'story') as any, diff = (process.argv[3] ?? 'hard') as any, at = Number(process.argv[4] ?? 5);
const R = 24, N = 10;
const snaps: Game[] = [];
for (let i = 0; snaps.length < 4 && i < 12; i++) {
  const g = Game.newRun(['keeper', 'tamer', 'alchemist', 'dragonborn'][i % 4], 300 + i * 11, { mode, difficulty: diff });
  for (let k = 0; k < 9000 && g.s.phase.kind !== 'over'; k++) {
    const seg = mode === 'tower' ? g.floor : g.s.segment + 1;
    if (seg >= at && g.s.phase.kind === 'map') { snaps.push(new Game(JSON.parse(JSON.stringify(g.s)))); break; }
    botStep(g, 2);
  }
}
const node = (process.env.FOE ?? (mode === 'tower' ? 'arena' : 'elite')) as any;
for (const k of [1, 5]) {
  CONFIG.calibrate.k = k;
  const spreads: number[] = [];
  for (const base of snaps) {
    const ws: number[] = [];
    for (let r = 0; r < R; r++) {
      const g = new Game(JSON.parse(JSON.stringify(base.s)));
      g.rng = new Rng(9001 + r * 7919); (g.s as any).floorBoss = undefined;
      (g as any).startBattleRaw(node, [], []);
      const ph = g.s.phase as any; if (ph.kind !== 'battle') continue;
      const me = g.playerLoadout(); let w = 0;
      for (let t = 0; t < N; t++) if (new Battle(me, JSON.parse(JSON.stringify(ph.enemy)), 31 * (t + 1)).runToEnd() === 0) w++;
      ws.push(w / N);
    }
    const avg = ws.reduce((a, b) => a + b, 0) / ws.length;
    const sd = Math.sqrt(ws.reduce((a, b) => a + (b - avg) ** 2, 0) / ws.length);
    const lo = ws.filter((x) => x <= 0.2).length, hi = ws.filter((x) => x >= 0.9).length;
    spreads.push(sd);
    console.log(`k=${k} ${mode} ${diff} 第${at}段/层 ${node}: 平均胜率 ${Math.round(avg * 100)}% 波动 ±${Math.round(sd * 100)}%  几乎必输 ${lo}/${ws.length}  几乎必赢 ${hi}/${ws.length}`);
  }
  console.log(`k=${k} 平均波动 ±${Math.round((spreads.reduce((a, b) => a + b, 0) / spreads.length) * 100)}%`);
}
