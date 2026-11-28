// 平衡性模拟：用简单策略的机器人跑若干局，统计奖杯与战绩
import { Battle } from '../src/core/battle';
import { Game } from '../src/core/run';

const N = Number(process.argv[2] ?? 200);
let wins = 0;
const trophyHist: number[] = Array(8).fill(0);
const lossByNode: Record<string, number> = {};
let levels = 0;
for (let seed = 1; seed <= N; seed++) {
  const g = Game.newRun(['keeper', 'tamer', 'alchemist', 'machinist'][seed % 4], seed * 7919);
  let guard = 0;
  while (g.s.phase.kind !== 'over' && guard++ < 600) {
    const ph = g.s.phase;
    if (ph.kind === 'map') {
      const pref = ['arena', 'elite', 'wild', 'shop', 'training', 'treasure', 'event'];
      const opts = [...g.s.options].sort((a, b) => pref.indexOf(a) - pref.indexOf(b));
      const pick = g.s.level < 4 && opts.includes('wild') ? 'wild' : opts[0];
      g.chooseNode(pick as any);
    } else if (ph.kind === 'battle') {
      const b = new Battle(g.playerLoadout(), ph.enemy, ph.seed);
      const won = b.runToEnd() === 0;
      if (!won) lossByNode[ph.node] = (lossByNode[ph.node] ?? 0) + 1;
      g.finishBattle(won);
    } else if (ph.kind === 'reward') {
      if (ph.relics[0]) { g.takeRelic(ph.relics[0]); g.cancelRelic(); }
      if (ph.capture.length) g.takeCapture(ph.capture[0]);
      g.advance();
    } else if (ph.kind === 'shop') {
      for (let i = 0; i < ph.items.length; i++) { g.buy(i); g.cancelRelic(); if (g.s.pendingEnchant) { g.applyEnchant(g.s.board[0]?.uid ?? -1); g.s.pendingEnchant = undefined; } }
      g.advance();
    } else if (ph.kind === 'event') { g.resolveEvent(['buy','wish','notes','enchant','bet','adopt','drink'][0]); g.resolveEvent('notes'); g.s.pendingEnchant = undefined; g.advance(); }
    else if (ph.kind === 'training') { const u = g.allUnits().find((x) => x.star === 1); if (u) g.trainUpgrade(u.uid); else g.trainExp(); g.advance(); }
    else if (ph.kind === 'treasure') { g.takeRelic(ph.relics[0]); g.cancelRelic(); g.advance(); }
    // 仓库里的伙伴尽量上阵
    g.autoUnlock();
    for (const u of [...g.s.bench]) { for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if (g.s.bench.includes(u)) g.moveUnit(u.uid, r, c); }
  }
  if (g.s.phase.kind === 'over' && g.s.phase.won) wins++;
  trophyHist[g.s.trophies]++;
  levels += g.s.level;
}
console.log(`通关 ${wins}/${N}  平均等级 ${(levels / N).toFixed(1)}`);
console.log('奖杯分布', trophyHist.join(' '));
console.log('失败节点', lossByNode);
