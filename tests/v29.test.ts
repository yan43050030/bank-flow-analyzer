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
