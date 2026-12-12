import { describe, it, expect } from 'vitest';
import { Battle } from '../src/core/battle';
import { genEnemy } from '../src/core/enemy';
import { Rng } from '../src/core/rng';
import { CONFIG } from '../src/core/config';
import type { Loadout } from '../src/core/types';

const lo = (seed: number, p: number) => genEnemy(new Rng(seed), p, 'arena', CONFIG.difficulty.normal).loadout;
function boss(): Loadout { const a = lo(11, 5); a.maxHp = Math.round(a.maxHp * 0.3); a.phase2 = { ...lo(12, 5), maxHp: Math.round(a.maxHp) }; return a; }

describe('第二形态应对：迎击 / 固守', () => {
  it('不选时自动选；手动选择记进施放记录，重算结果一致', () => {
    const me = lo(21, 8);
    // 自动
    const b0 = new Battle(JSON.parse(JSON.stringify(me)), boss(), 7);
    b0.runToEnd();
    const auto = b0.events.filter((e) => e.type === 'stance');
    expect(b0.phase2Used).toBe(true);
    expect(auto.length).toBe(1);
    // 手动：一进第二形态就选固守
    const mine = JSON.parse(JSON.stringify(me)) as Loadout;
    const b1 = new Battle(mine, boss(), 7);
    while (!b1.over && !b1.canStance()) b1.step();
    expect(b1.chooseStance('stance_def')).toBe(true);
    expect(b1.chooseStance('stance_atk')).toBe(false);
    b1.runToEnd();
    expect(mine.casts?.some((c) => c.id === 'stance_def')).toBe(true);
    // 用记录重算
    const b2 = new Battle(JSON.parse(JSON.stringify(mine)), boss(), 7);
    const w2 = b2.runToEnd();
    expect(b2.events.filter((e) => e.type === 'stance').map((e) => (e as { id: string }).id)).toEqual(['stance_def']);
    expect(w2).toBe(b1.winner ?? (b1.heroes[0].hp > 0 ? 0 : 1));
    expect(b2.heroes[0].hp).toBe(b1.heroes[0].hp);
    expect(b2.t).toBe(b1.t);
  });
});
