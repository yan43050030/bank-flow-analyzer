import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import './fixtures';

describe('输了以后先发育', () => {
  it('擂台前一步输掉野怪：多给一步发育，不直接进擂台', () => {
    const g = Game.newRun('keeper', 7, {});
    g.s.segment = 1;
    g.s.step = g.steps - 1;
    g.s.phase = { kind: 'reward', node: 'wild', won: false, gold: 0, exp: 0, capture: [], relics: [], trophy: false, confLost: true, levelUps: 0 } as never;
    g.advance();
    expect(g.s.step).toBe(g.steps - 1);
    expect(g.s.options).toContain('shop');
    expect(g.s.options.some((o) => o === 'wild' || o === 'elite' || o === 'arena' || o === 'boss')).toBe(false);
    g.chooseNode('shop');
    expect(g.s.recover).toBeUndefined();
  });

  it('神秘旅人：精良伙伴、顶级伙伴、秘宝三选一，买一件后扣对应价格', () => {
    const g = Game.newRun('keeper', 9, {});
    g.s.level = 6;
    g.s.gold = 99;
    g.s.phase = { kind: 'event', eventId: 'traveler', deals: g.travelerDeals() };
    const deals = (g.s.phase as { deals: { type: string; price: number; was: number; star?: number }[] }).deals;
    expect(deals.length).toBe(3);
    expect(deals[0].star).toBe(2);
    expect(deals[2].type).toBe('relic');
    for (const d of deals) expect(d.price).toBeLessThan(d.was);
    g.resolveEvent('buy1');
    expect(g.s.gold).toBe(99 - deals[1].price);
  });
});

import { COMMUNITY_GHOSTS } from '../src/data/lineupsCommunity';
import { BUILTIN_CHAMPIONS } from '../src/data/champions';

describe('真实阵容做高难度对手', () => {
  it('噩梦经典擂台优先用上传的同座擂台阵容', () => {
    const c = BUILTIN_CHAMPIONS.find((x) => x.id === 'community-0-0')!;
    COMMUNITY_GHOSTS.push({ arena: 0, heroId: c.heroId, level: 8, board: c.board, relics: [], difficulty: 'hell', community: true });
    let hits = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = Game.newRun('keeper', seed, { difficulty: 'nightmare' });
      g.s.segment = 2;
      g.s.step = g.steps;
      g.s.phase = { kind: 'map' };
      g.s.options = ['arena'];
      g.chooseNode('arena');
      const ph = g.s.phase as { kind: string; ghost?: boolean; enemy: { name: string } };
      if (ph.ghost && ph.enemy.name.startsWith('挑战者')) hits++;
    }
    COMMUNITY_GHOSTS.length = 0;
    expect(hits).toBeGreaterThan(6);
  });
});
