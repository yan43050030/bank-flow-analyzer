// 诊断电脑阵容：机器人打整局，统计每场双方伤害 / 出手次数 / 从没出手的伙伴
// npx vite-node scripts/diag-foes.ts [局数] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
import type { Difficulty } from '../src/core/config';
const runs = Number(process.argv[2] ?? 20);
const diff = (process.argv[3] ?? 'normal') as Difficulty;
type Rec = { seg: number; t: number; won: boolean; d: [number, number]; act: [number, number]; n: [number, number]; idle: [number, number]; trig: [number, number]; star: [number, number]; hp: [number, number] };
const recs: Rec[] = [];
const idleIds: Record<string, number> = {}, seenIds: Record<string, number> = {};
let curSeg = 0;
const orig = Battle.prototype.runToEnd;
Battle.prototype.runToEnd = function (this: Battle, ...a: unknown[]) {
  const r = (orig as (...x: unknown[]) => unknown).apply(this, a);
  const b = this as unknown as { t: number; roster: { def: { id: string; cd?: number }; activations: number; dmg: number; star: number; token?: boolean }[][]; heroes: { maxHp: number }[] };
  const side = (s: 0 | 1) => b.roster[s].filter((u) => !u.def.id.startsWith('tk_'));
  const rec = { seg: curSeg, t: b.t, won: r === 0, d: [0, 0], act: [0, 0], n: [0, 0], idle: [0, 0], trig: [0, 0], star: [0, 0], hp: [b.heroes[0].maxHp, b.heroes[1].maxHp] } as Rec;
  for (const s of [0, 1] as const) for (const u of side(s)) {
    rec.d[s] += u.dmg; rec.act[s] += u.activations; rec.n[s]++; rec.star[s] += u.star;
    if (u.def.cd === undefined) rec.trig[s]++;
    if (u.activations === 0) rec.idle[s]++;
    if (s === 1) { seenIds[u.def.id] = (seenIds[u.def.id] ?? 0) + 1; if (u.activations === 0) idleIds[u.def.id] = (idleIds[u.def.id] ?? 0) + 1; }
  }
  recs.push(rec);
  return r;
} as typeof orig;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 9000 + i * 77, { mode: 'classic', difficulty: diff, championFight: false });
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) { curSeg = g.s.segment; botStep(g, 2); }
}
const pct = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b));
console.log(`难度 ${diff}，共 ${recs.length} 场（含模拟预演，按旅程段分组）`);
const bySeg: Record<number, Rec[]> = {};
for (const r of recs) (bySeg[Math.min(r.seg, 8)] ??= []).push(r);
console.log('段 | 场数 | 时长 | 我方伤害/敌伤害 | 我方出手/秒 vs 敌出手/秒 | 伙伴数 | 平均星 | 敌从没出手% | 敌触发型% | 敌血量');
for (const [s, rs] of Object.entries(bySeg)) {
  const m = (f: (r: Rec) => number) => rs.reduce((a, r) => a + f(r), 0) / rs.length;
  console.log(`${s} | ${rs.length} | ${m((r) => r.t).toFixed(1)}s | ${Math.round(m((r) => r.d[0]))}/${Math.round(m((r) => r.d[1]))} | ${m((r) => r.act[0] / Math.max(1, r.t)).toFixed(2)} vs ${m((r) => r.act[1] / Math.max(1, r.t)).toFixed(2)} | ${m((r) => r.n[0]).toFixed(1)} vs ${m((r) => r.n[1]).toFixed(1)} | ${(m((r) => r.star[0]) / m((r) => r.n[0])).toFixed(2)} vs ${(m((r) => r.star[1]) / m((r) => r.n[1])).toFixed(2)} | ${pct(m((r) => r.idle[1]), m((r) => r.n[1]))}% | ${pct(m((r) => r.trig[1]), m((r) => r.n[1]))}% | ${Math.round(m((r) => r.hp[1]))}`);
}
console.log('敌方最常"整场没出手"的伙伴：', Object.entries(idleIds).filter(([id]) => seenIds[id] >= 8).map(([id, n]) => [id, pct(n, seenIds[id])] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id, p]) => `${id} ${p}%`).join('，'));
