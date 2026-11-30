// 统计史诗伙伴（tier 3）什么时候、从哪里拿到：npx vite-node scripts/sim-epic.ts [局数] [模式] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { partnerDef } from '../src/data/partners';
const runs = Number(process.argv[2] ?? 30);
const mode = (process.argv[3] ?? 'story') as any, diff = (process.argv[4] ?? 'hard') as any;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const src: Record<string, number> = {}; const bySeg: number[] = Array(16).fill(0); const firstSeg: number[] = [];
const distinctAt: number[][] = [];
let cur: Game | null = null; let phase = '';
const P = Game.prototype as any; const orig = P.acquire;
P.acquire = function (id: string, star: any, extra: any) {
  const ok = orig.call(this, id, star, extra);
  if (ok && this === cur && partnerDef(id).tier === 3) { src[phase] = (src[phase] ?? 0) + 1; bySeg[this.s.segment]++; }
  return ok;
};
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 9100 + i * 53, { mode, difficulty: diff, championFight: false }); cur = g;
  let first = -1; const seen: number[] = [];
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) {
    phase = g.s.phase.kind + (g.s.phase.kind === 'reward' ? '' : '');
    botStep(g, 2);
    const n = new Set(g.allUnits().filter((u) => partnerDef(u.defId).tier === 3).map((u) => u.defId)).size;
    seen[g.s.segment] = Math.max(seen[g.s.segment] ?? 0, n);
    if (n > 0 && first < 0) first = g.s.segment;
  }
  firstSeg.push(first); distinctAt.push(seen);
}
console.log('来源', JSON.stringify(src));
console.log('第一件史诗所在段（-1=没有）', firstSeg.sort((a, b) => a - b).join(','));
for (const s of [2, 5, 8, 11, 14]) { const v = distinctAt.map((x) => x[s] ?? x.filter((y) => y !== undefined).pop() ?? 0); console.log(`第${s + 1}段末 平均持有不同史诗`, (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)); }
