import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';

// v2.14：清单里的野怪 / 精英排清单时就定了，侦察看到的就是实际要打的
describe('野怪 / 精英提前侦察', () => {
  it('侦察结果 = 实际对手（中途消耗主随机数也不变）', () => {
    let checked = 0;
    for (const seed of [11, 23, 57]) {
      const g = Game.newRun('tamer', seed, { mode: 'classic', difficulty: 'normal' });
      for (let k = 0; k < 600 && checked < 6 && g.s.phase.kind !== 'over'; k++) {
        const t = g.s.phase.kind === 'map' ? g.s.options.find((o) => o === 'wild' || o === 'elite') : undefined;
        if (t && !(g.s.roster ?? []).find((f) => f.node === t)?.enemy) {
          const seen = g.previewFoe(t);
          expect(seen).toBeTruthy();
          for (let i = 0; i < 7; i++) g.rng.next();
          g.chooseNode(t);
          const ph = g.s.phase as { kind: string; enemy?: import('../src/core/types').Loadout };
          expect(ph.kind).toBe('battle');
          expect(ph.enemy!.board.map((u) => `${u.defId}${u.star}${u.r}${u.c}`)).toEqual(seen!.board.map((u) => `${u.defId}${u.star}${u.r}${u.c}`));
          expect(ph.enemy!.maxHp).toBe(seen!.maxHp);
          checked++;
        }
        botStep(g, 2);
      }
    }
    expect(checked).toBeGreaterThanOrEqual(4);
  });
});
