import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { Battle } from '../src/core/battle';
import { adjacentBuffMarks } from '../src/core/preview';
import type { Placed } from '../src/core/types';

const mk = (board: Placed[]) => ({ name: 'x', icon: 'x', maxHp: 500, board, effects: [], relicIds: [] });
const atk = (board: Placed[], uid: number) => { const b = new Battle(mk(board), mk([]), 1); b.step(); const u = b.units[0].find((x) => x.uid === uid)!; return b.valueOf(u, u.actions[0]); };

describe('v2.2 铁匠学徒：磨刀成长', () => {
  it('开战相邻攻击伙伴伤害 +10%；铁匠每出手一次，相邻攻击伙伴 +8（叠加），磨刀成长加在每次的数值上', () => {
    const m: Placed = { uid: 2, defId: 'mantis', star: 1, r: 0, c: 0 };
    const base = atk([m], 2);
    expect(atk([m, { uid: 1, defId: 'smith_apprentice', star: 1, r: 0, c: 1 }], 2)).toBe(Math.round(base * 1.1));
    const run = (forge: number) => {
      const b = new Battle(mk([m, { uid: 1, defId: 'smith_apprentice', star: 1, r: 0, c: 1, forge }]), mk([{ uid: 9, defId: 'moss_turtle', star: 1, r: 0, c: 0 }]), 1);
      for (let i = 0; i < 300; i++) b.step();
      const u = b.units[0].find((x) => x.uid === 2)!;
      return b.valueOf(u, u.actions[0]);
    };
    expect(run(0)).toBe(Math.round((base + 8) * 1.1));
    expect(run(6)).toBe(Math.round((base + 14) * 1.1));
    const marks = adjacentBuffMarks([m, { uid: 1, defId: 'smith_apprentice', star: 1, r: 0, c: 1, forge: 6 }]);
    expect(marks.get(2)?.map((x) => x.text)).toEqual(['+10%', '+14/次']);
  });

  it('在阵上打赢一场 +2，按星级封顶；仓库里的不长', () => {
    const g = Game.newRun('keeper', 5, { difficulty: 'normal' });
    const s: Placed = { uid: 900, defId: 'smith_apprentice', star: 1, r: 2, c: 4 };
    g.s.board.push(s);
    for (let i = 0; i < 10; i++) g.runTriggers(s, 'battleWin');
    expect(s.forge).toBe(6);
    const b = { uid: 901, defId: 'smith_apprentice', star: 1, r: 0, c: 0 } as Placed;
    g.s.bench.push(b);
    g.runTriggers(b, 'battleWin');
    expect(b.forge).toBeUndefined();
  });
});
