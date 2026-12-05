// 灯器 / 辅助伙伴实测（v2.3）：截取电脑真实爬塔时的塔主战双方阵容；把塔主血量调到原阵容约 50% 胜率（势均力敌），
// 再比较：带不同灯器、把一个小型伙伴换成辅助 / 攻击伙伴之后的胜率。npx vite-node scripts/sim-lamps.ts [局数]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
import { LAMP_TOOLS } from '../src/data/lampTools';
import { partnerDef } from '../src/data/partners';
import type { Loadout, RelicEffect } from '../src/core/types';

const runs = Number(process.argv[2] ?? 8);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
type Snap = { floor: number; me: Loadout; foe: Loadout };
const snaps: Snap[] = [];
process.env.LAMPOFF = '1';
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 7100 + i * 31, { mode: 'tower', difficulty: 'normal' });
  const seen = new Set<number>();
  for (let k = 0; k < 6000 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase;
    if (ph.kind === 'battle' && ph.node === 'arena' && g.floor % 5 === 0 && !seen.has(g.floor)) {
      seen.add(g.floor);
      snaps.push({ floor: g.floor, me: JSON.parse(JSON.stringify(g.playerLoadout())), foe: JSON.parse(JSON.stringify(ph.enemy)) });
    }
    botStep(g, 2);
  }
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const hpScale = (l: Loadout, k: number): Loadout => ({ ...l, maxHp: Math.round(l.maxHp * k), ...(l.phase2 ? { phase2: { ...l.phase2, maxHp: Math.round(l.phase2.maxHp * k) } } : {}) });
type R = { win: boolean; t: number; shield: number; heal: number; blocked: number; hp: number; maxHp: number; pierce: number; foeHits: number; foeHitDmg: number; reduced: number };
function fight(me: Loadout, foe: Loadout, seed: number): R {
  const b = new Battle(me, foe, seed);
  const w = b.runToEnd();
  let shield = 0, heal = 0, blocked = 0, hp = 0, foeHits = 0, foeHitDmg = 0;
  for (const e of b.events as unknown as { type: string; side: number; kind?: string; amount?: number; blocked?: number }[]) {
    if (e.side === 0 && e.type === 'damage' && e.kind === 'attack') { foeHits++; foeHitDmg += (e.amount ?? 0) + (e.blocked ?? 0); }
    if (e.side !== 1) continue;
    if (e.type === 'apply' && e.kind === 'shield') shield += e.amount ?? 0;
    if (e.type === 'heal') heal += e.amount ?? 0;
    if (e.type === 'damage') { blocked += e.blocked ?? 0; hp += e.amount ?? 0; }
  }
  return { win: w === 0, t: b.t, shield, heal, blocked, hp, maxHp: b.heroes[1].maxHp, pierce: b.traitStats[0].pierce ?? 0, foeHits, foeHitDmg, reduced: b.traitStats[0].hitReduce ?? 0 };
}
const wr = (me: Loadout, foe: Loadout) => SEEDS.filter((s) => fight(me, foe, s).win).length / SEEDS.length;
// 势均力敌：二分塔主血量倍率
const tuned = snaps.map((s) => {
  let lo = 0.2, hi = 6;
  for (let i = 0; i < 8; i++) { const k = (lo + hi) / 2; if (wr(s.me, hpScale(s.foe, k)) > 0.5) lo = k; else hi = k; }
  return { ...s, foe: hpScale(s.foe, (lo + hi) / 2), k: (lo + hi) / 2 };
});
const withFx = (l: Loadout, fx: RelicEffect) => ({ ...l, effects: [...l.effects, fx] });
const lampVariants: [string, RelicEffect][] = [['无灯器', {}]];
for (const t of LAMP_TOOLS) for (const lv of [1, 5]) lampVariants.push([`${t.name}${lv}`, t.fx(lv)]);
// 破甲方案对比
for (const v of [5, 10]) lampVariants.push([`仅穿甲${v}`, { pierce: v }]);
for (const v of [40, 80, 120]) lampVariants.push([`碎甲+${v}%`, { shred: v }]);
const supports = (process.env.CANDS ?? 'smith_apprentice,whetsmith,alpha_wolf,falconer,ap_magazine,war_horn,mantis,spark_beetle,stone_skin,breaker,iron_wolf,rage_boar,battle_mech').split(',');
const bands = [[5, 20], [25, 40], [45, 99]];
for (const [lo, hi] of bands) {
  const ss = tuned.filter((s) => s.floor >= lo && s.floor <= hi);
  if (!ss.length) continue;
  const base = ss.flatMap((s) => SEEDS.map((sd) => fight(s.me, s.foe, sd)));
  const avg = (f: (r: R) => number) => Math.round(base.reduce((n, r) => n + f(r), 0) / base.length);
  console.log(`\n=== 第 ${lo}~${hi} 层塔主 ${ss.length} 场（血量调到势均力敌：平均 ×${(ss.reduce((n, s) => n + s.k, 0) / ss.length).toFixed(2)}）===`);
  console.log(`塔主每下直接攻击平均 ${Math.round(base.reduce((n, r) => n + r.foeHitDmg, 0) / Math.max(1, base.reduce((n, r) => n + r.foeHits, 0)))} 点，一场 ${avg((r) => r.foeHits)} 下`);
  console.log(`塔主最大生命 ${avg((r) => r.maxHp)}，整场获得护甲 ${avg((r) => r.shield)}、治疗 ${avg((r) => r.heal)}；我方打在护甲上 ${avg((r) => r.blocked)}、打进血量 ${avg((r) => r.hp)}；战斗 ${avg((r) => r.t)} 秒`);
  const lines: string[] = [];
  for (const [name, fx] of lampVariants) {
    const rs = ss.flatMap((s) => SEEDS.map((sd) => fight(withFx(s.me, fx), s.foe, sd)));
    lines.push(`  ${name.padEnd(7, '　')} 胜率 ${String(Math.round((100 * rs.filter((r) => r.win).length) / rs.length)).padStart(3)}%  穿甲直伤 ${Math.round(rs.reduce((n, r) => n + r.pierce, 0) / rs.length)}`);
  }
  console.log('灯器：\n' + lines.join('\n'));
  const sl: string[] = [];
  for (const id of supports) {
    let sum = 0, n = 0, red = 0;
    for (const s of ss) {
      if (!s.me.board.some((u) => partnerDef(u.defId).size === partnerDef(id).size && u.defId !== id)) continue;
      n++;
      let best = 0;
      s.me.board.forEach((u, i) => {
        if (partnerDef(u.defId).size !== partnerDef(id).size || u.defId === id) return;
        const me = { ...s.me, board: s.me.board.map((x, j) => (j === i ? { ...x, defId: id } : x)) };
        const w = wr(me, s.foe);
        if (w >= best) { best = w; if (id === 'stone_skin') red = fight(me, s.foe, 1).reduced; }
      });
      sum += best;
    }
    const d = partnerDef(id);
    sl.push(`  ${d.name.padEnd(5, '　')} ${d.size === 's' ? '小' : '中'} T${d.tier} ${n ? String(Math.round((sum / n) * 100)).padStart(3) + '%' : '  —'}${id === 'stone_skin' ? `（一场减伤约 ${red}）` : ''}`);
  }
  console.log('把一个同体型伙伴换成它（同品质同等级，挑最好的位置）：\n' + sl.join('\n'));
}
