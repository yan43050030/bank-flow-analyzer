// 辅助伙伴实测：电脑真实爬塔时的塔主战阵容里，把一个小型伙伴换成某个辅助（同品质、同等级、同位置，试遍每个小型格子取最好），
// 和换成普通攻击伙伴对比胜率。npx vite-node scripts/sim-support.ts [局数]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
import { partnerDef } from '../src/data/partners';
import type { Loadout } from '../src/core/types';

const runs = Number(process.argv[2] ?? 8);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const snaps: { floor: number; me: Loadout; foe: Loadout }[] = [];
process.env.LAMPOFF = '1';
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 5300 + i * 37, { mode: 'tower', difficulty: 'normal' });
  const seen = new Set<number>();
  for (let k = 0; k < 6000 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase;
    if (ph.kind === 'battle' && ph.node === 'arena' && g.floor % 5 === 0 && g.floor >= 10 && !seen.has(g.floor)) {
      seen.add(g.floor);
      snaps.push({ floor: g.floor, me: JSON.parse(JSON.stringify(g.playerLoadout())), foe: JSON.parse(JSON.stringify(ph.enemy)) });
    }
    botStep(g, 2);
  }
}
const seeds = [11, 12, 13, 14];
const wr = (me: Loadout, foe: Loadout) => seeds.filter((s) => new Battle(me, foe, s).runToEnd() === 0).length / seeds.length;
const cands = (process.env.CANDS ?? 'smith_apprentice,whetsmith,alpha_wolf,falconer,ap_magazine,war_horn,mantis,hawk,iron_wolf').split(',');
// 只用胜负难分的战斗
const close = snaps.filter((s) => { const w = wr(s.me, s.foe); return w > 0 && w < 1; });
console.log(`塔主战 ${snaps.length} 场，胜负难分 ${close.length} 场（第 ${Math.min(...close.map((s) => s.floor))}~${Math.max(...close.map((s) => s.floor))} 层）`);
const base = close.reduce((n, s) => n + wr(s.me, s.foe), 0) / close.length;
console.log(`原阵容胜率 ${Math.round(base * 100)}%`);
for (const id of cands) {
  let sum = 0;
  for (const s of close) {
    let best = 0;
    s.me.board.forEach((u, i) => {
      if (partnerDef(u.defId).size !== 's' || u.defId === id) return;
      const me = { ...s.me, board: s.me.board.map((x, j) => (j === i ? { ...x, defId: id } : x)) };
      best = Math.max(best, wr(me, s.foe));
    });
    sum += best;
  }
  const d = partnerDef(id);
  console.log(`${d.name.padEnd(5, '　')} T${d.tier} 换上后胜率 ${Math.round((sum / close.length) * 100)}%`);
}
