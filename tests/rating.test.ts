import { describe, expect, it } from 'vitest';
import { rate, ratingType, formulaScore } from '../src/core/rating';
import { partnerDef } from '../src/data/partners';

describe('strength rating (1 = 1 damage per second)', () => {
  it('a plain attacker scores about its damage per second', () => {
    // 双刃螳螂：每 4 秒 4×2 = 每秒 2 点
    expect(formulaScore(partnerDef('mantis'), 1)).toBe(2);
    const r = rate('mantis', 1);
    expect(r.score).toBeGreaterThan(1.5);
    expect(r.score).toBeLessThan(3);
    expect(r.type).toBe('stable');
  });
  it('classifies growth, cross-battle growth, economy and combo partners', () => {
    expect(ratingType(partnerDef('red_whelp'))).toBe('growth');
    expect(ratingType(partnerDef('treasure_mimic'))).toBe('cross');
    expect(ratingType(partnerDef('gold_beetle'))).toBe('econ');
    expect(ratingType(partnerDef('pebble_golem'))).toBe('combo');
    const w = rate('red_whelp', 1);
    expect(w.peak!).toBeGreaterThan(w.score); // 长战斗更强
    const m = rate('treasure_mimic', 1);
    expect(m.peak!).toBeGreaterThan(m.score); // 成长后更强
  });
  it('higher stars score higher', () => {
    expect(rate('iron_wolf', 3).score).toBeGreaterThan(rate('iron_wolf', 2).score);
    expect(rate('iron_wolf', 2).score).toBeGreaterThan(rate('iron_wolf', 1).score);
  });
});
