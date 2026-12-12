// 同一场战斗、同一个玩家阵容：换随机种子把敌人重新生成 R 次，看胜率分布有多散（校准前后对比）。
// 玩家阵容来自快照（先用 snapshots.ts 生成），没有快照时现打几局取。
// npx vite-node scripts/foe-spread.ts <快照文件|mode> [难度] [段/层]   FOE=wild|elite|arena|boss  R=重抽次数 N=每个试打次数
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { CONFIG } from '../src/core/config';
import { Rng } from '../src/core/rng';
import { trial, mean, sd, pct, loadSnaps, gameOf, applyOverrides } from './lib/measure';
import fs from 'node:fs';
applyOverrides(CONFIG);
const R = Number(process.env.R ?? 24), N = Number(process.env.N ?? 16);
const a0 = process.argv[2] ?? 'story';
let bases: Game[] = [], label = '';
if (a0.endsWith('.json')) {
  const at = process.argv[3] ? Number(process.argv[3]) : undefined;
  const ss = loadSnaps(a0).filter((s) => at === undefined || s.at === at);
  bases = ss.map(gameOf); label = `${ss[0]?.mode} ${ss[0]?.diff} 第 ${ss[0]?.at}`;
} else {
  const mode = a0 as any, diff = (process.argv[3] ?? 'hard') as any, at = Number(process.argv[4] ?? 5);
  for (let i = 0; bases.length < 4 && i < 12; i++) {
    const g = Game.newRun(['keeper', 'tamer', 'alchemist', 'dragonborn'][i % 4], 300 + i * 11, { mode, difficulty: diff });
    for (let k = 0; k < 9000 && g.s.phase.kind !== 'over'; k++) {
      const seg = mode === 'tower' ? g.floor : g.s.segment + 1;
      if (seg >= at && g.s.phase.kind === 'map') { bases.push(new Game(JSON.parse(JSON.stringify(g.s)))); break; }
      botStep(g, 2);
    }
  }
  label = `${mode} ${diff} 第 ${at}`;
}
if (!bases.length) { console.log('没有可用的快照'); process.exit(1); }
const node = (process.env.FOE ?? (bases[0].isTower ? 'arena' : 'elite')) as any;
void fs;
for (const k of [1, CONFIG.calibrate.k]) {
  const kk = CONFIG.calibrate.k; CONFIG.calibrate.k = k;
  const spreads: number[] = []; let lo = 0, hi = 0, tot = 0;
  for (const [bi, base] of bases.entries()) {
    const ws: number[] = [];
    for (let r = 0; r < R; r++) {
      const g = new Game(JSON.parse(JSON.stringify(base.s)));
      g.rng = new Rng(9001 + r * 7919); (g.s as any).floorBoss = undefined;
      (g as any).startBattleRaw(node, [], []);
      const ph = g.s.phase as any; if (ph.kind !== 'battle') continue;
      ws.push(trial(g.playerLoadout(), ph.enemy, N, 1234 + r * 97 + bi).win);
    }
    spreads.push(sd(ws)); lo += ws.filter((x) => x <= 0.2).length; hi += ws.filter((x) => x >= 0.9).length; tot += ws.length;
    console.log(`k=${k} ${label} ${node} 阵容${bi + 1}: 平均胜率 ${pct(mean(ws))} 波动 ±${pct(sd(ws))}`);
  }
  console.log(`k=${k} 汇总：平均波动 ±${pct(mean(spreads))}，几乎必输 ${lo}/${tot}，几乎必赢 ${hi}/${tot}`);
  CONFIG.calibrate.k = kk;
}
