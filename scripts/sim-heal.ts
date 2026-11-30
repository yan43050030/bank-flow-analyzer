// 统计各章战斗里主角的承伤 / 治疗 / 恢复（每秒）：npx vite-node scripts/sim-heal.ts [局数] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
import { partnerDef } from '../src/data/partners';
let seg = 0;
type Acc = { n: number; t: number; taken: number; blocked: number; heal: number; regen: number; ls: number; maxHp: number; healers: number; regenStack: number; peakHit: number; won: number };
const acc: Record<string, Acc> = {};
const P = Battle.prototype as any;
const orig = P.emit;
P.emit = function (e: any) {
  if (!this.__a) { this.__a = { taken: 0, blocked: 0, heal: 0, regen: 0, ls: 0, peakHit: 0, rs: 0, rsN: 0 }; }
  const a = this.__a;
  if (e.side === 0) {
    if (e.type === 'damage') { a.taken += e.amount; a.blocked += e.blocked ?? 0; if (e.kind === 'attack') a.peakHit = Math.max(a.peakHit, e.amount + (e.blocked ?? 0)); }
    if (e.type === 'heal') { if (e.regen) a.regen += e.amount; else if (e.from !== undefined) a.heal += e.amount; else a.ls += e.amount; }
  }
  return orig.call(this, e);
};
const origRun = P.runToEnd;
P.runToEnd = function () {
  const r = origRun.call(this);
  const a = this.__a ?? { taken: 0, blocked: 0, heal: 0, regen: 0, ls: 0, peakHit: 0 };
  const ch = 'ch' + (Math.floor(seg / 3) + 1);
  const x = (acc[ch] ??= { n: 0, t: 0, taken: 0, blocked: 0, heal: 0, regen: 0, ls: 0, maxHp: 0, healers: 0, regenStack: 0, peakHit: 0, won: 0 });
  x.n++; x.t += this.t; x.taken += a.taken; x.blocked += a.blocked; x.heal += a.heal; x.regen += a.regen; x.ls += a.ls; x.maxHp += this.heroes[0].maxHp; x.peakHit += a.peakHit; x.won += r === 0 ? 1 : 0;
  x.healers += this.roster[0].filter((u: any) => u.def.actions.some((ac: any) => ac.kind === 'heal' || ac.kind === 'regen')).length;
  if (seg >= 9) per.push({ hp: this.heroes[0].maxHp, t: this.t, taken: a.taken, heal: a.heal, regen: a.regen, ids: this.roster[0].filter((u: any) => u.def.actions.some((ac: any) => ac.kind === 'heal' || ac.kind === 'regen')).map((u: any) => u.def.id + '★' + u.star), won: r === 0 });
  return r;
};
const per: any[] = [];
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const runs = Number(process.argv[2] ?? 18);
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 7000 + i * 97, { mode: 'story', difficulty: (process.argv[3] ?? 'hard') as any, championFight: false });
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) { seg = g.s.segment; botStep(g, 2); }
}
console.log('章 场数 时长s 主角血 承伤/s 护甲挡/s 治疗/s 恢复/s 吸血/s 单击峰值 治疗伙伴数 胜率');
for (const [k, x] of Object.entries(acc).sort()) {
  const f = (v: number) => (v / x.t).toFixed(1);
  console.log(k, x.n, (x.t / x.n).toFixed(1), Math.round(x.maxHp / x.n), f(x.taken), f(x.blocked), f(x.heal), f(x.regen), f(x.ls), Math.round(x.peakHit / x.n), (x.healers / x.n).toFixed(2), Math.round(100 * x.won / x.n) + '%');
}

const withR = per.filter((p) => p.ids.length), noR = per.filter((p) => !p.ids.length);
const sm = (L: any[], k: string) => (L.reduce((s, p) => s + p[k], 0) / Math.max(1, L.reduce((s, p) => s + p.t, 0))).toFixed(1);
console.log('第4-5章 有恢复伙伴', withR.length, '场 承伤/s', sm(withR, 'taken'), '治疗/s', sm(withR, 'heal'), '恢复/s', sm(withR, 'regen'));
console.log('第4-5章 无恢复伙伴', noR.length, '场 承伤/s', sm(noR, 'taken'), '治疗/s', sm(noR, 'heal'), '恢复/s', sm(noR, 'regen'));
const cnt: Record<string, number> = {}; for (const p of withR) for (const id of p.ids) cnt[id] = (cnt[id] ?? 0) + 1;
console.log(JSON.stringify(cnt));
const rs = withR.map((p) => p.regen / p.t).sort((a, b) => a - b); console.log('恢复/s 分位', [0.1, 0.25, 0.5, 0.75, 0.9].map((q) => rs[Math.floor(q * (rs.length - 1))]?.toFixed(0)).join(' '));
