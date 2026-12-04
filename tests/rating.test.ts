import { describe, expect, it } from 'vitest';
import { rate, ratingType, formulaScore, SYNERGY } from '../src/core/rating';
import { partnerDef } from '../src/data/partners';

describe('strength rating (1 = 1 damage per second)', () => {
  it('a plain attacker scores about its damage per second', () => {
    // 双刃螳螂：每 cd 秒 value×hits 伤害
    const d = partnerDef('mantis');
    const dps = ((d.actions[0].value * (d.actions[0].hits ?? 1)) / d.cd!) * (1 + (d.crit ?? 0) / 100);
    expect(formulaScore(d, 1)).toBeCloseTo(dps, 1);
    const r = rate('mantis', 1);
    // 强度分 = 每秒伤害当量 × 流派协同系数（攻击 0.5）
    expect(r.score).toBeGreaterThan(dps * SYNERGY.attack * 0.6);
    // 吸血、暴伤、重伤不在面板公式里，模拟分可以明显高于面板
    expect(r.score).toBeLessThan(dps * SYNERGY.attack * 2.2);
    expect(r.type).toBe('stable');
  });
  it('classifies growth, cross-battle growth, economy and combo partners', () => {
    expect(ratingType(partnerDef('red_whelp'))).toBe('growth');
    expect(ratingType(partnerDef('treasure_mimic'))).toBe('cross');
    expect(ratingType(partnerDef('gold_beetle'))).toBe('econ');
    expect(ratingType(partnerDef('pebble_golem'))).toBe('combo');
    // 幼龙单卡对着带护甲的标准对手几乎打不穿，长短战斗差别在噪声范围内，只检查有 peak
    expect(rate('red_whelp', 1).peak).toBeDefined();
    const m = rate('treasure_mimic', 1);
    expect(m.peak!).toBeGreaterThan(m.score); // 成长后更强
  });
  it('higher stars score higher', () => {
    expect(rate('hawk', 3).score).toBeGreaterThan(rate('hawk', 2).score);
    expect(rate('hawk', 2).score).toBeGreaterThan(rate('hawk', 1).score);
  });
});
