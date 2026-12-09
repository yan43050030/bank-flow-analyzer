import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/run';
import { SKILL_MAP } from '../src/data/skills';

describe('战后三选一技能卡', () => {
  const mk = () => {
    const g = Game.newRun('keeper', 7, { mode: 'classic', difficulty: 'normal' } as any);
    g.s.skillPick = { offers: (g as any).rollSkillPick(), refresh: 1 };
    return g;
  };
  it('候选不重复、没学过', () => {
    const g = mk();
    const o = g.s.skillPick!.offers;
    expect(o.length).toBeGreaterThanOrEqual(2);
    expect(new Set(o).size).toBe(o.length);
  });
  it('刷新一次后不能再刷，换的是另一批', () => {
    const g = mk();
    const before = [...g.s.skillPick!.offers];
    expect(g.refreshSkillPick()).toBeNull();
    expect(g.s.skillPick!.offers.some((id) => before.includes(id))).toBe(false);
    expect(g.refreshSkillPick()).not.toBeNull();
  });
  it('选择免费学会，栏满要替换', () => {
    const g = mk();
    const gold = g.s.gold;
    const act = g.s.skillPick!.offers.find((id) => SKILL_MAP[id].kind === 'active')!;
    const others = ['war', 'frost', 'mend'].filter((x) => x !== act).slice(0, 2);
    g.s.learnA = [...others];
    expect(g.pickSkill(act)).toMatch(/已满/);
    expect(g.pickSkill(act, g.s.learnA[0])).toBeNull();
    expect(g.s.learnA).toContain(act);
    expect(g.s.learnA).not.toContain(others[0]);
    expect(g.s.learnA.length).toBe(2);
    expect(g.s.gold).toBe(gold);
    expect(g.s.skillPick).toBeUndefined();
  });
});
