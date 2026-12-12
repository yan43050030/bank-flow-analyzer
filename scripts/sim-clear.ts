// 整局通关率（大师机器人 botStep 2）：CAL=1 关闭敌人校准。npx vite-node scripts/sim-clear.ts [runs] [modes] [diffs]
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { CONFIG } from '../src/core/config';
if (process.env.CAL) CONFIG.calibrate.k = Number(process.env.CAL);
// OVR="curve.wildOff=-0.5;curve.bossOff=0.7"：临时改配置
for (const kv of (process.env.OVR ?? '').split(';').filter(Boolean)) { const [path, v] = kv.split('='); const ks = path.split('.'); let o: any = CONFIG; for (const k of ks.slice(0, -1)) o = o[k]; o[ks.at(-1)!] = Number(v); }
const runs = Number(process.argv[2] ?? 24);
const modes = (process.argv[3] ?? 'classic,story').split(',') as any[];
const diffs = (process.argv[4] ?? 'normal,hard,nightmare').split(',') as any[];
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
for (const mode of modes) for (const d of diffs) {
  let win = 0, seg = 0, losses = 0;
  for (let i = 0; i < runs; i++) {
    const g = Game.newRun(heroes[i % 6], 8100 + i * 53, { mode, difficulty: d });
    for (let k = 0; k < 9000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
    const ph = g.s.phase as any;
    if (ph.kind === 'over' && ph.won) win++;
    seg += g.s.segment + 1; losses += g.s.stats.battles - g.s.stats.wins;
  }
  console.log(`k=${CONFIG.calibrate.k} ${mode} ${d}: 通关 ${win}/${runs}（${Math.round(win / runs * 100)}%） 平均到第 ${(seg / runs).toFixed(1)} 段 平均输 ${(losses / runs).toFixed(1)} 场`);
}
