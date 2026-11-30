// 战斗节奏：各章各类战斗的平均时长、敌我血量、我方每秒伤害：npx vite-node scripts/sim-pace.ts [局数] [模式] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
const runs = Number(process.argv[2] ?? 18);
const mode = (process.argv[3] ?? 'story') as any, diff = (process.argv[4] ?? 'hard') as any;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
let tag = '';
const acc: Record<string, { n: number; t: number; eHp: number; pHp: number; dmg: number; act: number; won: number }> = {};
const P = Battle.prototype as any; const orig = P.runToEnd;
P.runToEnd = function () {
  const r = orig.call(this);
  const x = (acc[tag] ??= { n: 0, t: 0, eHp: 0, pHp: 0, dmg: 0, act: 0, won: 0 });
  x.n++; x.t += this.t; x.eHp += this.heroes[1].maxHp; x.pHp += this.heroes[0].maxHp; x.won += r === 0 ? 1 : 0;
  x.dmg += this.events.filter((e: any) => e.type === 'damage' && e.side === 1).reduce((s: number, e: any) => s + e.amount + (e.blocked ?? 0), 0);
  x.act += this.events.filter((e: any) => e.type === 'activate' && e.side === 0).length;
  return r;
};
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 5000 + i * 131, { mode, difficulty: diff, championFight: false });
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase;
    const node = ph.kind === 'battle' ? (ph.node === 'boss' || ph.node === 'arena' ? 'boss' : ph.node === 'elite' ? 'elite' : 'wild') : '';
    tag = `${mode === 'story' ? '第' + (Math.floor(g.s.segment / 3) + 1) + '章' : '第' + (g.s.segment + 1) + '段'} ${node}`;
    botStep(g, 2);
  }
}
console.log('进度 类型 场数 平均时长s 敌血 我血 我方每秒伤害 我方每秒出手 胜率');
for (const [k, x] of Object.entries(acc).sort()) console.log(k, x.n, (x.t / x.n).toFixed(1), Math.round(x.eHp / x.n), Math.round(x.pHp / x.n), (x.dmg / x.t).toFixed(0), (x.act / x.t).toFixed(2), Math.round((100 * x.won) / x.n) + '%');
