// 高塔逐层强度：固定几份玩家阵容（快照），把它们「放到」第 from~to 层，每层把野怪 / 精英 / 塔主各重新生成 R 次，
// 量胜率和难度分（0~1，越大越难；胜率到顶 0%/100% 时仍能看出强弱）。没有幸存者偏差：每层面对的是同一批阵容。
// npx vite-node scripts/tower-ladder.ts <快照文件> [from] [to] [快照所在层]   R=每层重抽次数（默认 6） MAXS=最多用几份阵容（默认 6） N=每个试打次数（默认 8） K=覆盖校准候选数
import { Game } from '../src/core/run';
import { CONFIG } from '../src/core/config';
import { Rng } from '../src/core/rng';
import { trial, mean, pct, loadSnaps, gameOf, applyOverrides } from './lib/measure';
applyOverrides(CONFIG);
const file = process.argv[2], from = Number(process.argv[3] ?? 40), to = Number(process.argv[4] ?? 62);
const at = process.argv[5] ? Number(process.argv[5]) : undefined;
const R = Number(process.env.R ?? 6), N = Number(process.env.N ?? 8);
if (process.env.K) CONFIG.calibrate.k = Number(process.env.K);
const snaps = loadSnaps(file).filter((s) => at === undefined || s.at === at).slice(0, Number(process.env.MAXS ?? 6));
console.log(`${snaps.length} 份阵容（${snaps.map((s) => `${s.hero}@${s.at}`).join(' ')}），每层每类重抽 ${R} 次 × 试打 ${N} 次，校准 k=${CONFIG.calibrate.k}`);
const nodes = ['wild', 'elite', 'arena'] as const;
console.log('层    ' + nodes.map((n) => `${n.padEnd(6)} 胜率 难度`).join('   '));
for (let f = from; f <= to; f++) {
  const cols: string[] = [];
  for (const node of nodes) {
    const ws: number[] = [], ps: number[] = [];
    for (const [si, s] of snaps.entries()) {
      for (let r = 0; r < R; r++) {
        const g: Game = gameOf(s);
        g.s.segment = f - 1; (g.s as any).floorBoss = undefined; (g.s as any).floorElite = undefined;
        g.rng = new Rng(77 + f * 1009 + r * 31 + si * 7);
        (g as any).startBattleRaw(node, [], []);
        const ph = g.s.phase as any; if (ph.kind !== 'battle') continue;
        const t = trial(g.playerLoadout(), ph.enemy, N, f * 131 + r * 17 + si);
        ws.push(t.win); ps.push(t.pain);
      }
    }
    cols.push(`${pct(mean(ws))} ${mean(ps).toFixed(2)}`);
  }
  const zb = f % 10 === 0 ? ' ←区首领' : '';
  console.log(`${String(f).padStart(3)}   ${cols.map((c) => c.padEnd(16)).join('  ')}${zb}`);
}
