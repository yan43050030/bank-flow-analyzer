import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { RELIC_MAP } from '../src/data/relics';
import './fixtures';

describe('秘宝获取收紧', () => {
  it('商店不卖传说秘宝，前期只卖普通', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = Game.newRun('keeper', seed, {});
      for (const seg of [0, 4]) {
        g.s.segment = seg;
        for (const it of g.genShop()) if (it.type === 'relic') {
          expect(RELIC_MAP[it.id].tier).toBeLessThan(3);
          if (seg === 0) expect(RELIC_MAP[it.id].tier).toBe(1);
        }
        expect(g.genShop().some((it) => it.type === 'item' && it.id === 'refine' && it.repeat)).toBe(false);
      }
    }
  });
  it('精炼不能升传说秘宝，越买越贵', () => {
    const g = Game.newRun('keeper', 3, {});
    g.s.relics = ['twin_venom', 'oil'];
    expect(g.refinable).toEqual(['oil']);
    g.s.relicLv = { oil: 3 };
    expect(g.refinable).toEqual([]);
    g.s.relicLv = {};
    g.s.refineBought = 2;
    let price = 0;
    for (let i = 0; i < 40 && !price; i++) price = g.genShop().find((it) => it.id === 'refine')?.price ?? 0;
    expect(price).toBeGreaterThanOrEqual(16 + 8 * 2);
  });
});
