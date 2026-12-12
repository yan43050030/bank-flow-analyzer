import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { CONFIG } from '../src/core/config';

describe('敌人校准', () => {
  it('战前侦察看到的就是实际对手（校准和玩家阵容无关）', () => {
    let checked = 0;
    for (const seed of [4242, 77, 913]) {
    if (checked >= 2) break;
    const g = Game.newRun('keeper', seed, { mode: 'story', difficulty: 'normal' });
    for (let k = 0; k < 4000 && checked < 2 && g.s.phase.kind !== 'over'; k++) {
      if (g.s.phase.kind === 'map' && g.s.options.includes(g.goal) && g.s.segment > 0) {
        const seen = g.previewFoe(g.goal);
        // 侦察之后换一下阵容（卖掉一个伙伴），实际对手不应该变
        if (g.s.board.length > 2) g.s.board = g.s.board.slice(1);
        g.chooseNode(g.goal);
        const ph = g.s.phase as { kind: string; enemy?: import('../src/core/types').Loadout };
        if (seen && ph.kind === 'battle' && ph.enemy) {
          expect(ph.enemy.board.map((u) => u.defId)).toEqual(seen.board.map((u) => u.defId));
          expect(ph.enemy.maxHp).toBe(seen.maxHp);
          checked++;
        }
      }
      botStep(g, 2);
    }
    }
    expect(checked).toBeGreaterThan(0);
  }, 120000);

  it('k=1 时不校准，直接用第一个候选', () => {
    const g = Game.newRun('keeper', 7, { mode: 'classic', difficulty: 'normal' });
    const k = CONFIG.calibrate.k;
    CONFIG.calibrate.k = 1;
    let n = 0;
    const r = g.typical(() => ({ loadout: { name: String(++n), icon: '', maxHp: 1, board: [], effects: [], relicIds: [] } }));
    CONFIG.calibrate.k = k;
    expect(n).toBe(1);
    expect(r.loadout.name).toBe('1');
  });
});
