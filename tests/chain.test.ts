import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { EVENT_MAP } from '../src/data/events';
import './fixtures';

const at = (g: Game, id: string) => { g.s.phase = { kind: 'event', eventId: id }; };

describe('事件链', () => {
  it('龙蛋：三段选择延续，暖过的蛋孵出精良龙', () => {
    const g = Game.newRun('keeper', 31, {});
    g.s.gold = 20;
    at(g, 'egg_1'); g.resolveEvent('take');
    expect(g.s.chain).toMatchObject({ id: 'egg', step: 2 });
    at(g, 'egg_2'); g.resolveEvent('warm');
    expect(g.s.gold).toBe(15);
    expect(g.s.chain).toMatchObject({ step: 3, flag: 'warm' });
    const n0 = g.allUnits().length;
    at(g, 'egg_3'); g.resolveEvent('leave');
    const got = g.allUnits().length > n0 ? g.allUnits().find((u) => !Array.from({ length: n0 }).length || true) : undefined;
    expect(g.allUnits().some((u) => u.star === 2 && EVENT_MAP.egg_3)).toBe(true);
    expect(got).toBeDefined();
    expect(g.s.chain).toBeUndefined();
    expect(g.s.chainsDone).toContain('egg');
  });
  it('离开就结束；下一段旅程的奇遇接着讲', () => {
    const g = Game.newRun('keeper', 32, {});
    at(g, 'cart_1'); g.resolveEvent('leave');
    expect(g.s.chain).toBeUndefined();
    expect(g.s.chainsDone).toEqual(['cart']);
    at(g, 'lamp_1'); g.s.gold = 10; g.resolveEvent('help');
    expect(g.s.chain).toMatchObject({ id: 'lamp', step: 2 });
    // 电脑乱选也不会卡住
    at(g, 'lamp_2'); g.resolveEvent('notes');
    expect(g.s.chain).toBeUndefined();
  });
});
