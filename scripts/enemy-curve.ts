// 敌人强度曲线：每段旅程各类敌人的平均强度（打一个血量极高的木桩 30 秒的输出 × 血量，开平方）
// npx vite-node scripts/enemy-curve.ts [classic|story] [difficulty]
import { Game } from '../src/core/run';
import { Battle } from '../src/core/battle';
import type { Loadout } from '../src/core/types';
import type { Difficulty } from '../src/core/config';

const mode = (process.argv[2] ?? 'classic') as 'classic' | 'story';
const diff = (process.argv[3] ?? 'normal') as Difficulty;
const dummy: Loadout = { name: '木桩', icon: '', maxHp: 1e6, board: [], effects: [], relicIds: [] };

function strength(enemy: Loadout, seed: number) {
  const b = new Battle(dummy, enemy, seed);
  while (!b.over && b.t < 30) b.step();
  const dmg = 1e6 - b.heroes[0].hp;
  return Math.sqrt(dmg * enemy.maxHp);
}

function sample(seg: number, step: number, node: 'wild' | 'elite' | 'arena' | 'boss', n = 40) {
  let tot = 0;
  for (let i = 0; i < n; i++) {
    const g = Game.newRun('keeper', 1000 + i * 31 + seg * 7, { mode, difficulty: diff, championFight: false });
    g.s.segment = seg; g.s.step = step; g.s.phase = { kind: 'map' }; g.s.options = [node];
    if (node === 'boss') { g.chooseNode('boss'); g.continueStory(); } else g.chooseNode(node);
    const ph = g.s.phase;
    if (ph.kind !== 'battle') continue;
    tot += strength(ph.enemy, i);
  }
  return Math.round(tot / n);
}

const segs = mode === 'story' ? 15 : 7;
const steps = mode === 'story' ? 3 : 4;
console.log(`${mode} ${diff}：段  野怪(段中)  精英(段中)  ${mode === 'story' ? '擂台/首领' : '擂台'}`);
for (let seg = 0; seg < segs; seg++) {
  const goal = mode === 'story' && seg % 3 === 2 ? 'boss' : 'arena';
  console.log(`${String(seg + 1).padStart(2)}  ${String(sample(seg, 2, 'wild')).padStart(6)}  ${String(seg ? sample(seg, 2, 'elite') : 0).padStart(6)}  ${String(sample(seg, steps, goal)).padStart(6)}${goal === 'boss' ? ' 首领' : ''}`);
}
