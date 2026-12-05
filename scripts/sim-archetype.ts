// 打法对比（v2.3）：同等级、同品质、花费相近的几套阵容，(1) 打电脑真实爬塔遇到的塔主，(2) 互相对打。
// 看「大型慢速重击」「小型快攻 + 加攻辅助」「纯小型快攻」「快攻 + 石肤」是不是都能玩、有没有克制关系。
// npx vite-node scripts/sim-archetype.ts [局数]
import { Game, starPrice } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
import { partnerDef } from '../src/data/partners';
import { cellsAt } from '../src/core/grid';
import type { Loadout, Placed } from '../src/core/types';

type Spec = [string, number, number][];
const ARCH: Record<string, Spec> = {
  大型重击: [['frost_bear', 0, 0], ['elder_dragon', 1, 0], ['chrono_dragon', 2, 0], ['rage_boar', 0, 3], ['battle_mech', 2, 3], ['mantis', 0, 4]],
  快攻加辅助: [['mantis', 0, 0], ['whetsmith', 0, 1], ['mantis', 0, 2], ['alpha_wolf', 0, 3], ['mantis', 1, 0], ['mantis', 1, 1], ['smith_apprentice', 1, 2], ['mantis', 1, 3], ['spark_beetle', 2, 0], ['falconer', 2, 1], ['spark_beetle', 2, 2], ['spark_beetle', 2, 3]],
  纯快攻: [['mantis', 0, 0], ['mantis', 0, 1], ['mantis', 0, 2], ['mantis', 0, 3], ['mantis', 1, 0], ['mantis', 1, 1], ['spark_beetle', 1, 2], ['spark_beetle', 1, 3], ['spark_beetle', 2, 0], ['spark_beetle', 2, 1], ['spark_beetle', 2, 2], ['spark_beetle', 2, 3]],
  重击加石肤: [['frost_bear', 0, 0], ['elder_dragon', 1, 0], ['chrono_dragon', 2, 0], ['rage_boar', 0, 3], ['stone_skin', 2, 3], ['mantis', 0, 4]],
};
const board = (spec: Spec, lv: number, qual: number): Placed[] => {
  const used = new Set<string>();
  return spec.map(([id, r, c], i) => {
    for (const [a, b] of cellsAt(partnerDef(id), r, c)) { const k = `${a},${b}`; if (used.has(k) || a > 2 || b > 4) throw new Error(`格子冲突 ${id} ${k}`); used.add(k); }
    return { uid: 900 + i, defId: id, star: 1, r, c, lv, qual: qual as 0, affixes: [] };
  });
};
for (const [n, s] of Object.entries(ARCH)) board(s, 1, 0);
for (const [n, s] of Object.entries(ARCH)) console.log(`${n}：${s.length} 个伙伴，${s.reduce((m, [id]) => m + starPrice(partnerDef(id), 1), 0)} 金`);

const runs = Number(process.argv[2] ?? 6);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
process.env.LAMPOFF = '1';
const snaps: { floor: number; me: Loadout; foe: Loadout; lv: number; qual: number }[] = [];
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 4100 + i * 13, { mode: 'tower', difficulty: 'normal' });
  const seen = new Set<number>();
  for (let k = 0; k < 6000 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase;
    if (ph.kind === 'battle' && ph.node === 'arena' && g.floor % 10 === 0 && !seen.has(g.floor)) {
      seen.add(g.floor);
      const b = g.s.board;
      snaps.push({ floor: g.floor, me: JSON.parse(JSON.stringify(g.playerLoadout())), foe: JSON.parse(JSON.stringify(ph.enemy)), lv: Math.round(b.reduce((n, u) => n + (u.lv ?? 1), 0) / b.length), qual: Math.round(b.reduce((n, u) => n + (u.qual ?? 0), 0) / b.length) });
    }
    botStep(g, 2);
  }
}
const SEEDS = [1, 2, 3, 4, 5, 6];
const wr = (a: Loadout, b: Loadout) => SEEDS.filter((s) => new Battle(a, b, s).runToEnd() === 0).length / SEEDS.length;
const hpK = (l: Loadout, k: number): Loadout => ({ ...l, maxHp: Math.round(l.maxHp * k), ...(l.phase2 ? { phase2: { ...l.phase2, maxHp: Math.round(l.phase2.maxHp * k) } } : {}) });
const names = Object.keys(ARCH);
for (const [lo, hi] of [[10, 20], [30, 40], [50, 99]]) {
  const ss = snaps.filter((s) => s.floor >= lo && s.floor <= hi);
  if (!ss.length) continue;
  const lv = Math.round(ss.reduce((n, s) => n + s.lv, 0) / ss.length), q = Math.round(ss.reduce((n, s) => n + s.qual, 0) / ss.length);
  console.log(`\n=== 第 ${lo}~${hi} 层（${ss.length} 个塔主；伙伴 Lv${lv}、品质 ${q}）===`);
  const mk = (n: string, me: Loadout): Loadout => ({ ...me, board: board(ARCH[n], lv, q) });
  // 塔主血量按「纯快攻」调到约 50%
  const res: Record<string, number> = Object.fromEntries(names.map((n) => [n, 0]));
  for (const s of ss) {
    let a = 0.05, b = 8;
    for (let i = 0; i < 8; i++) { const k = (a + b) / 2; if (wr(mk('纯快攻', s.me), hpK(s.foe, k)) > 0.5) a = k; else b = k; }
    const foe = hpK(s.foe, (a + b) / 2);
    for (const n of names) res[n] += wr(mk(n, s.me), foe) / ss.length;
  }
  console.log('打塔主（血量按纯快攻调到势均力敌）：' + names.map((n) => `${n} ${Math.round(res[n] * 100)}%`).join('，'));
  // 互相对打：同一个主角、同样的生命，没有秘宝
  const plain = (n: string): Loadout => ({ name: n, icon: 'x', maxHp: ss[0].me.maxHp, board: board(ARCH[n], lv, q), effects: [], relicIds: [] });
  console.log('互相对打（行打列的胜率）：\n' + names.map((x) => `  ${x.padEnd(5, '　')} ` + names.map((y) => (x === y ? '  —  ' : `${String(Math.round(wr(plain(x), plain(y)) * 100)).padStart(3)}% `)).join(' ')).join('\n'));
}
