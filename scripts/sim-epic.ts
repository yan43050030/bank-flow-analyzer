// 统计史诗（品质 ★3）和史诗伙伴（tier 3）的获取节奏：npx vite-node scripts/sim-epic.ts [局数] [模式] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { partnerDef } from '../src/data/partners';
const runs = Number(process.argv[2] ?? 30);
const mode = (process.argv[3] ?? 'story') as any, diff = (process.argv[4] ?? 'hard') as any;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const first: number[] = []; const left: number[] = []; const q3At: number[][] = []; const t3At: number[][] = [];
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 9100 + i * 53, { mode, difficulty: diff, championFight: false });
  let f = -1; const a: number[] = [], b: number[] = [];
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) {
    botStep(g, 2);
    const us = g.allUnits();
    const q3 = us.filter((u) => u.star === 3).length;
    a[g.s.segment] = Math.max(a[g.s.segment] ?? 0, q3);
    b[g.s.segment] = Math.max(b[g.s.segment] ?? 0, new Set(us.filter((u) => partnerDef(u.defId).tier === 3).map((u) => u.defId)).size);
    if (q3 > 0 && f < 0) f = g.s.segment;
  }
  first.push(f); q3At.push(a); t3At.push(b); left.push(g.s.stones ?? 0);
}
const avg = (L: number[][], s: number) => { const v = L.map((x) => x[s] ?? x.filter((y) => y !== undefined).pop() ?? 0); return (v.reduce((p, c) => p + c, 0) / v.length).toFixed(2); };
console.log(`${mode} ${diff}：第一个史诗品质所在段（-1=没有）`, first.sort((x, y) => x - y).join(','));
for (const s of [0, 1, 2, 5, 8, 11, 14]) console.log(`第${s + 1}段 平均史诗品质伙伴`, avg(q3At, s), ' 平均不同史诗伙伴', avg(t3At, s));
console.log('结束时剩余升华石 平均', (left.reduce((a, b) => a + b, 0) / left.length).toFixed(1));
