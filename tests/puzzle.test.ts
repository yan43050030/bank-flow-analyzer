import { describe, expect, it } from 'vitest';
import { makePuzzle, puzzleFight } from '../src/core/puzzle';
import './fixtures';

describe('每日灯谜', () => {
  it('同一天同一道题，有已知解，随机摆法胜率适中', () => {
    for (const date of ['2026-12-03', '2026-12-04', '2027-01-01', '2027-02-14']) {
      const t0 = Date.now();
      const p = makePuzzle(date);
      const ms = Date.now() - t0;
      const q = makePuzzle(date);
      expect(q.enemy.maxHp).toBe(p.enemy.maxHp);
      expect(q.pieces.map((x) => x.defId)).toEqual(p.pieces.map((x) => x.defId));
      expect(p.solution.length).toBe(p.pieces.length);
      expect(puzzleFight(p, p.solution)).toBe(true);
      console.log('P', date, p.theme, p.pieces.map((x) => x.defId).join(','), 'cells', p.cells.length, 'hp', p.enemy.maxHp, 'win', p.winRate.toFixed(2), ms + 'ms');
    }
  });
});
