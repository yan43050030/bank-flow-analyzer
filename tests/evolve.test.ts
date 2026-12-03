import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { Battle } from '../src/core/battle';
import './fixtures';

describe('★3 进化分支', () => {
  it('升到史诗后等待选择，选了以后有词条、战斗更强', () => {
    const g = Game.newRun('keeper', 21, {});
    const u = g.s.board[0];
    u.star = 3;
    g.syncEvo();
    expect(g.s.pendingEvo).toContain(u.uid);
    const base = new Battle(g.playerLoadout(), { name: '靶', icon: '', maxHp: 99999, board: [], effects: [], relicIds: [] } as never, 1);
    while (base.t < 20) base.step();
    expect(g.chooseEvo(u.uid, 'might')).toBe(true);
    expect(g.chooseEvo(u.uid, 'swift')).toBe(false);
    expect(u.evo).toBe('might');
    expect(g.s.pendingEvo).toBeUndefined();
    const b = new Battle(g.playerLoadout(), { name: '靶', icon: '', maxHp: 99999, board: [], effects: [], relicIds: [] } as never, 1);
    while (b.t < 20) b.step();
    expect(99999 - b.heroes[1].hp).toBeGreaterThan(99999 - base.heroes[1].hp);
    // 读档保留
    const g2 = new Game(JSON.parse(JSON.stringify(g.toJSON())));
    expect(g2.findUnit(u.uid)!.unit.evo).toBe('might');
  });
  it('高塔模式不进化', () => {
    const g = Game.newRun('keeper', 22, { mode: 'tower', difficulty: 'hard', tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });
    g.s.board[0].star = 3;
    g.syncEvo();
    expect(g.s.pendingEvo).toBeUndefined();
  });
});
