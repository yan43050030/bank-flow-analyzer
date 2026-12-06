import { describe, expect, it } from 'vitest';
import { applyMods, emptyMod } from '../src/core/mods';
import { buildCard } from '../src/ui/cardMaker';
import { budgetCheck } from '../src/core/balance';

describe('v2.8 制作卡牌：多效果 + 手动数值', () => {
  it('攻击 + 治疗 + 燃烧：三个效果都在，总强度和单效果卡差不多', () => {
    const one = buildCard({ id: 'mod_one', name: '单', kind: 'attack', size: 's', tier: 1 })!;
    const tri = buildCard({ id: 'mod_tri', name: '三', kind: 'attack', kinds: ['attack', 'heal', 'burn'], size: 's', tier: 1 })!;
    expect(tri.actions.map((a) => a.kind)).toEqual(['attack', 'heal', 'burn']);
    expect(one.actions[0].kind).toBe('attack');
    applyMods({ ...emptyMod(), partners: [one, tri] });
    try {
      const r3 = budgetCheck('mod_tri').ratio!;
      expect(r3).toBeGreaterThan(0.7);
      expect(r3).toBeLessThan(1.4);
    } finally {
      applyMods(null);
    }
  });

  it('手动改冷却和数值会覆盖自动数值，并记下来供再次修改', () => {
    const c = buildCard({ id: 'mod_cu', name: '改', kind: 'attack', kinds: ['attack', 'heal'], size: 's', tier: 1, custom: { cd: 2.5, vals: [40, 0] } })!;
    expect(c.cd).toBe(2.5);
    expect(c.actions[0].value).toBe(40);
    expect(c.actions[1].value).toBeGreaterThan(0);
    const mk = (c as unknown as { mk: { kinds: string[]; custom: { cd: number } } }).mk;
    expect(mk.kinds).toEqual(['attack', 'heal']);
    expect(mk.custom.cd).toBe(2.5);
  });
});
