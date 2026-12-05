// 战斗节奏：各章各类战斗的平均时长、敌我血量、我方每秒伤害：npx vite-node scripts/sim-pace.ts [局数] [模式] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
const runs = Number(process.argv[2] ?? 18);
const mode = (process.argv[3] ?? 'story') as any, diff = (process.argv[4] ?? 'hard') as any;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
let tag = '';
const acc: Record<string, { n: number; t: number; eHp: number; pHp: number; dmg: number; act: number; won: number; short: number; long: number; burst: number; oneshot: number; timeout: number }> = {};
const P = Battle.prototype as any; const orig = P.runToEnd;
P.runToEnd = function () {
  const r = orig.call(this);
  const x = (acc[tag] ??= { n: 0, t: 0, eHp: 0, pHp: 0, dmg: 0, act: 0, won: 0, short: 0, long: 0, burst: 0, oneshot: 0, timeout: 0 });
  if (this.t < 8) x.short++;
  if (this.t > 45) x.long++;
  // 秒杀感：我方 3 秒内掉了 30% 以上最大生命（被爆发）；敌方开局 6 秒内就倒下（我们秒人）
  { const es = this.events.filter((e: any) => e.type === 'damage' && e.side === 0); let j = 0, sum = 0; for (let i = 0; i < es.length; i++) { sum += es[i].amount; while (es[i].t - es[j].t > 3) sum -= es[j++].amount; if (sum > this.heroes[0].maxHp * 0.3) { x.burst++; break; } } }
  if (r === 0 && this.t < 6) x.oneshot++;
  if (this.t >= 119) x.timeout++;
  x.n++; x.t += this.t; x.eHp += this.heroes[1].maxHp; x.pHp += this.heroes[0].maxHp; x.won += r === 0 ? 1 : 0;
  x.dmg += this.events.filter((e: any) => e.type === 'damage' && e.side === 1).reduce((s: number, e: any) => s + e.amount + (e.blocked ?? 0), 0);
  x.act += this.events.filter((e: any) => e.type === 'activate' && e.side === 0).length;
  return r;
};
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 5000 + i * 131, mode === 'tower' ? { mode, difficulty: diff, tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } } as any : { mode, difficulty: diff, championFight: false });
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase;
    const node = ph.kind === 'battle' ? (ph.node === 'boss' || ph.node === 'arena' ? 'boss' : ph.node === 'elite' ? 'elite' : 'wild') : '';
    tag = mode === 'tower' ? `第${String(Math.floor((g.floor - 1) / 10) * 10 + 1).padStart(2, '0')}~${Math.floor((g.floor - 1) / 10) * 10 + 10}层 ${node}` : `${mode === 'story' ? '第' + (Math.floor(g.s.segment / 3) + 1) + '章' : '第' + (g.s.segment + 1) + '段'} ${node}`;
    botStep(g, 2);
  }
}
console.log('进度 类型 场数 平均时长s 敌血 我血 我方每秒伤害 我方每秒出手 胜率 短局<8s 长局>45s 我3秒掉30%血 6秒秒敌 超时');
for (const [k, x] of Object.entries(acc).sort()) console.log(k, x.n, (x.t / x.n).toFixed(1), Math.round(x.eHp / x.n), Math.round(x.pHp / x.n), (x.dmg / x.t).toFixed(0), (x.act / x.t).toFixed(2), Math.round((100 * x.won) / x.n) + '%', Math.round((100 * x.short) / x.n) + '%', Math.round((100 * x.long) / x.n) + '%', Math.round((100 * x.burst) / x.n) + '%', Math.round((100 * x.oneshot) / x.n) + '%', Math.round((100 * x.timeout) / x.n) + '%');
