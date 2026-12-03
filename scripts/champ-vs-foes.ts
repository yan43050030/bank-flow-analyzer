// 用内置/社区冠军阵容（玩家真实通关的阵容）去打各难度经典模式的最终擂台敌人，看敌人强度是否合适
// 用法：npx vite-node scripts/champ-vs-foes.ts [每组场数]
import { BUILTIN_CHAMPIONS } from '../src/data/champions';
import { championLoadout } from '../src/core/champion';
import { genEnemy } from '../src/core/enemy';
import { CONFIG } from '../src/core/config';
import { Battle } from '../src/core/battle';
import { Rng } from '../src/core/rng';
import { SHOP_PARTNERS } from '../src/data/partners';

const N = Number(process.argv[2] ?? 20);
const D = CONFIG.curve;
const seg = (s: number) => D.classicBase + s * D.classicSlope - s * s * D.classicBend;
const diffs = ['normal', 'hard', 'nightmare', 'hell'] as const;
// 最终擂台（第 9 段终点）和中期擂台（第 5 段终点）
const points = [['中期擂台', seg(4.9) + 0.25], ['最终擂台', seg(8.9) + 0.25]] as const;
console.log(`冠军阵容 ${BUILTIN_CHAMPIONS.length} 个，每组 ${N} 场`);
for (const [label, base] of points) {
  const row: string[] = [];
  for (const d of diffs) {
    const spec = CONFIG.difficulty[d];
    const p = base + (spec.classicHarder ?? 0);
    let w = 0, n = 0, myDmg = 0, foeDmg = 0;
    for (const c of BUILTIN_CHAMPIONS) {
      const me = championLoadout(c);
      for (let i = 0; i < N; i++) {
        const foe = genEnemy(new Rng(9000 + i * 31), p, 'arena', spec, SHOP_PARTNERS).loadout;
        const b = new Battle(me, foe, 77 + i * 7919);
        if (b.runToEnd() === 0) w++;
        n++;
        myDmg += foe.maxHp - Math.max(0, (b as any).sides?.[1]?.hp ?? 0);
        foeDmg += me.maxHp - Math.max(0, (b as any).sides?.[0]?.hp ?? 0);
      }
    }
    row.push(`${spec.name} ${Math.round((w / n) * 100)}%`);
  }
  console.log(`${label}：冠军阵容胜率 ${row.join('，')}`);
}
