// 难度曲线体检：机器人打整局，每一战开打前用它当时的阵容试打这个对手 N 次，记下「这一战胜率」。
// 看同一段里 野怪 / 精英 / 首领 是否递进，打完首领后下一段是否突然变简单，相邻塔层是否忽高忽低。
// npx vite-node scripts/diff-curve.ts [mode=classic|story|tower] [局数] [难度]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { Battle } from '../src/core/battle';
const mode = (process.argv[2] ?? 'classic') as any;
const runs = Number(process.argv[3] ?? 16);
const diff = (process.argv[4] ?? 'normal') as any;
const N = Number(process.env.N ?? 12);
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
type Row = { key: string; ord: number; w: number[] };
const rows = new Map<string, Row>();
const add = (key: string, ord: number, w: number) => { const r = rows.get(key) ?? { key, ord, w: [] }; r.w.push(w); rows.set(key, r); };
const jumps: number[] = [];
for (let i = 0; i < runs; i++) {
  const g = Game.newRun(heroes[i % 6], 5100 + i * 37, { mode, difficulty: diff });
  let seen = -1, prev: { node: string; w: number } | null = null;
  for (let k = 0; k < 9000 && g.s.phase.kind !== 'over'; k++) {
    const ph = g.s.phase as any;
    if (ph.kind === 'battle' && ph.seed !== seen && ph.node !== 'duel') {
      seen = ph.seed;
      const me = g.playerLoadout();
      let win = 0;
      for (let t = 0; t < N; t++) if (new Battle(JSON.parse(JSON.stringify(me)), JSON.parse(JSON.stringify(ph.enemy)), 7919 * (t + 1)).runToEnd() === 0) win++;
      const w = win / N;
      const seg = mode === 'tower' ? g.floor : g.s.segment + 1;
      const node = ph.node as string;
      const o = { wild: 0, elite: 1, arena: 2, boss: 3 }[node] ?? 0;
      add(`${String(seg).padStart(2)} ${node}`, seg * 10 + o, w);
      // 首领 / 塔主之后的第一战：胜率跳了多少
      if (prev && (prev.node === 'boss' || prev.node === 'arena')) jumps.push(w - prev.w);
      prev = { node, w };
    }
    botStep(g, 2);
  }
}
const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
for (const r of [...rows.values()].sort((a, b) => a.ord - b.ord)) {
  const avg = r.w.reduce((a, b) => a + b, 0) / r.w.length;
  const sd = Math.sqrt(r.w.reduce((a, b) => a + (b - avg) ** 2, 0) / r.w.length);
  console.log(`${r.key.padEnd(10)} 胜率 ${pct(avg)} ±${pct(sd)}  ${'█'.repeat(Math.round(avg * 20))}  (n=${r.w.length})`);
}
if (jumps.length) console.log(`首领之后第一战：胜率平均 +${pct(jumps.reduce((a, b) => a + b, 0) / jumps.length)}`);
