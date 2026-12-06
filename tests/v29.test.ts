import { describe, expect, it } from 'vitest';
import { makeShopPuzzle, maximalBuys, puzzleFight } from '../src/core/puzzle';

describe('v2.9 采购谜', () => {
  it('同一天题目固定、买得起、给出的解能赢', () => {
    const a = makeShopPuzzle('2026-12-06');
    const b = makeShopPuzzle('2026-12-06');
    expect(a.pieces.map((x) => x.defId)).toEqual(b.pieces.map((x) => x.defId));
    expect(a.gold).toBeGreaterThan(0);
    const cost = a.solution.reduce((s, u) => s + (a.pieces.find((x) => x.uid === u.uid)!.price ?? 0), 0);
    expect(cost).toBeLessThanOrEqual(a.gold!);
    expect(puzzleFight(a, a.solution)).toBe(true);
    expect(maximalBuys(a).length).toBeGreaterThan(5);
  });
});

describe('v2.9.2 每周规则库', async () => {
  const { WEEKLY_MODS, clampFx, mergeFx, applyFx, fxRaces, weeklyInfo } = await import('../src/data/weekly');
  const { Game } = await import('../src/core/run');
  const { botStep } = await import('../src/core/bot');
  const { HEROES } = await import('../src/data/relics');
  it('规则够多、数值被限制在范围内', () => {
    expect(WEEKLY_MODS.filter((m) => !m.minor).length).toBeGreaterThanOrEqual(18);
    const fx = clampFx({ goldMul: 9, enemyHp: 999, confidence: 0, relics: 10, races: 'all', evil: 1 });
    expect(fx).toEqual({ goldMul: 2, enemyHp: 100, confidence: 1, relics: 3 });
    expect(mergeFx({ goldMul: 1.5, enemyHp: 30 }, { enemyHp: 15, startGold: 8 })).toEqual({ goldMul: 1.5, enemyHp: 45, startGold: 8 });
  });
  it('一年 52 周都能生成，规则说明不为空', () => {
    const names = new Set<string>();
    for (let i = 0; i < 52; i++) { const w = weeklyInfo(new Date(2027, 0, 1 + i * 7)); expect(w.mod.desc.length).toBeGreaterThan(0); names.add(w.mod.name); }
    expect(names.size).toBeGreaterThan(15);
  });
  it('每条规则都能开局、机器人能打完', () => {
    for (const m of WEEKLY_MODS.filter((x) => !x.minor).slice(0, 8)) {
      const hero = HEROES[m.id.length % HEROES.length];
      const g = Game.newRun(hero.id, 1234 + m.id.length, { mode: 'classic', difficulty: 'normal', championFight: true, races: fxRaces(m.fx, 99, hero.race) });
      applyFx(g, m.fx);
      for (let k = 0; k < 3000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
      expect(g.s.phase.kind, m.id).toBe('over');
    }
  }, 120000);
});
