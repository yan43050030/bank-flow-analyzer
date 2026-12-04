import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import './fixtures';

describe('输了以后先发育', () => {
  it('擂台前一步输掉野怪：多给一步发育，不直接进擂台', () => {
    const g = Game.newRun('keeper', 7, { oldFlow: true });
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

describe('故事模式也用真实阵容', () => {
  it('噩梦故事的同一段擂台用上传的故事阵容', () => {
    const c = BUILTIN_CHAMPIONS.find((x) => x.id === 'community-0-0')!;
    COMMUNITY_GHOSTS.push({ arena: 0, heroId: c.heroId, level: 8, board: c.board, relics: [], difficulty: 'hell', community: true, mode: 'story', segment: 1 });
    let hits = 0, tried = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = Game.newRun('keeper', seed, { mode: 'story', difficulty: 'nightmare' });
      g.s.segment = 1;
      if (g.goal !== 'arena') continue;
      tried++;
      g.s.step = g.steps;
      g.s.phase = { kind: 'map' };
      g.s.options = ['arena'];
      g.chooseNode('arena');
      const ph = g.s.phase as { kind: string; ghost?: boolean; enemy: { name: string } };
      if (ph.ghost && ph.enemy.name.startsWith('挑战者')) hits++;
    }
    COMMUNITY_GHOSTS.length = 0;
    expect(tried).toBeGreaterThan(0);
    expect(hits).toBeGreaterThan(tried / 2);
  });
});

import { weeklyRival } from '../src/data/weekly';
import { championScore } from '../src/core/champion';

describe('本周擂主', () => {
  it('每周固定一支，最后一座擂台对阵它', () => {
    const a = weeklyRival(BUILTIN_CHAMPIONS, championScore, new Date('2026-12-02'))!;
    const b = weeklyRival(BUILTIN_CHAMPIONS, championScore, new Date('2026-12-04'))!;
    expect(a.champion.id).toBe(b.champion.id);
    const g = Game.newRun('keeper', 5, { mode: 'classic', difficulty: 'hard', rival: { id: a.champion.id, week: a.week } });
    expect(g.s.champPlan).toBe('final');
    g.s.trophies = 6;
    g.s.segment = 6;
    g.s.step = g.steps;
    g.s.phase = { kind: 'map' };
    g.s.options = ['arena'];
    g.chooseNode('arena', [], BUILTIN_CHAMPIONS);
    const ph = g.s.phase as { kind: string; enemy: { name: string } };
    expect(ph.kind).toBe('battle');
    expect(ph.enemy.name.startsWith('本周擂主')).toBe(true);
  });
});

import { weeklyTower } from '../src/data/weekly';

describe('每周塔战', () => {
  it('全塔套用本周规则，打穿第 30 层算通关', () => {
    for (const day of ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23']) {
      const wt = weeklyTower(new Date(day));
      const g = Game.newRun(wt.heroId, wt.seed, { mode: 'tower', difficulty: 'hard', tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false, weekly: { week: wt.week, rule: wt.rule, miasma: wt.miasma, cap: wt.cap, name: wt.name } } });
      expect(g.s.tower?.weekly?.cap).toBe(30);
      const boss = g.towerBoss().loadout;
      if (wt.rule) expect(boss.traits).toContain(wt.rule);
      else expect(boss.effects.some((e) => (e.startEnemyPoison ?? 0) >= (wt.miasma ?? 0))).toBe(true);
      // 打赢第 30 层塔主（segment 从 0 起算）
      g.s.segment = 29;
      g.s.phase = { kind: 'reward', node: 'arena', won: true, gold: 0, exp: 0, capture: [], relics: [], trophy: true, confLost: false, levelUps: 0 } as never;
      g.advance();
      expect((g.s.phase as { kind: string }).kind).toBe('over');
      expect((g.s.phase as { won: boolean }).won).toBe(true);
      expect(g.s.tower?.campSnaps).toBeUndefined();
    }
  });
});
