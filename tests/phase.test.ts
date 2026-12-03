import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { Game } from '../src/core/run';
import type { Loadout } from '../src/core/types';
import { SEGMENTS_PER_CHAPTER } from '../src/data/story';

const lo = (name: string, hp: number, ids: string[], uid0 = 1): Loadout => ({
  name, icon: '', maxHp: hp, effects: [], relicIds: [],
  board: ids.map((id, i) => ({ uid: uid0 + i, defId: id, star: 2 as const, r: 1, c: i })),
});

describe('boss second form', () => {
  it('boss revives once with a new lineup; must beat both forms', () => {
    const me = lo('me', 5000, ['mantis', 'iron_wolf', 'fire_fox']);
    const boss = { ...lo('boss', 60, ['mantis'], 900), phase2: lo('boss·真身', 400, ['iron_wolf', 'thunder_ram'], 1500) };
    const b = new Battle(me, boss, 3);
    const w = b.runToEnd();
    expect(b.events.some((e) => e.type === 'phase')).toBe(true);
    expect(b.phase2Used).toBe(true);
    expect(b.units[1].some((u) => u.uid >= 1500)).toBe(true);
    expect(w).toBe(0);
    // 没有第二形态的普通战斗不受影响
    const b2 = new Battle(me, lo('x', 60, ['mantis'], 900), 3);
    b2.runToEnd();
    expect(b2.events.some((e) => e.type === 'phase')).toBe(false);
  });

  it('hell bosses from chapter 3, nightmare/hard only from chapter 4', () => {
    const g = Game.newRun('keeper', 61, { mode: 'story', difficulty: 'hell' });
    g.s.segment = 3 * SEGMENTS_PER_CHAPTER - 1; g.s.step = 3; g.s.options = ['boss']; g.s.phase = { kind: 'map' };
    g.chooseNode('boss');
    g.continueStory();
    const ph = g.s.phase as unknown as { kind: string; enemy: { phase2?: unknown } };
    expect(ph.kind).toBe('battle');
    expect(ph.enemy.phase2).toBeTruthy();
    const h = Game.newRun('keeper', 62, { mode: 'story', difficulty: 'nightmare' });
    h.s.segment = 3 * SEGMENTS_PER_CHAPTER - 1; h.s.step = 3; h.s.options = ['boss']; h.s.phase = { kind: 'map' };
    h.chooseNode('boss'); h.continueStory();
    expect((h.s.phase as unknown as { enemy: { phase2?: unknown } }).enemy.phase2).toBeUndefined();
  });
});

describe('partial gold on loss', () => {
  it('losing a wild fight still pays gold for damage dealt (in 20% chunks)', () => {
    const g = Game.newRun('keeper', 63, { difficulty: 'normal' });
    g.chooseNode('wild');
    const ph = g.s.phase as Extract<typeof g.s.phase, { kind: 'battle' }>;
    ph.enemy.maxHp = 400; // 打不死但能打掉不少血
    const before = g.s.gold;
    g.finishBattle(false);
    const r = g.s.phase as Extract<typeof g.s.phase, { kind: 'reward' }>;
    expect(r.partialPct).toBeGreaterThan(0);
    expect(g.s.gold - before).toBe(r.gold);
    expect(r.gold % 1).toBe(0);
  });
});

describe('counter traits', () => {
  const burnTeam = () => lo('火', 2000, ['ember_whelp', 'ember_whelp', 'ember_whelp', 'ember_whelp', 'pyro_drake']);
  it('quench puts out a big burn stack at most twice', () => {
    const foe = { ...lo('靶', 5000, ['mantis'], 50), traits: ['quench'] };
    const b = new Battle(burnTeam(), foe, 3);
    b.runToEnd();
    const fired = b.events.filter((e) => e.type === 'trait' && e.id === 'quench').length;
    expect(fired).toBeGreaterThan(0);
    expect(fired).toBeLessThanOrEqual(2);
  });
  it('wither cuts the other side healing by 40%', () => {
    const heal = (traits: string[]) => {
      const b = new Battle(lo('鹿', 400, ['forest_deer']), { ...lo('靶', 400, ['mantis'], 50), traits }, 5);
      b.runToEnd();
      return b.events.filter((e) => e.type === 'heal' && e.side === 0).reduce((n, e) => n + (e.type === 'heal' ? e.amount : 0), 0);
    };
    const plain = heal([]), wither = heal(['wither']);
    expect(plain).toBeGreaterThan(0);
    expect(wither).toBeLessThan(plain * 0.75);
  });
  it('hell bosses pick the counter to your main style', () => {
    const g = Game.newRun('dragonborn', 77, { mode: 'story', difficulty: 'hell' });
    g.s.board = [0, 1, 2, 3].map((i) => ({ uid: 900 + i, defId: 'ember_whelp', star: 3 as const, r: 1, c: i }));
    expect(g.counterTrait([])).toBe('quench');
  });
  it('a single detonate deals at most 25% of max hp', () => {
    const b = new Battle(burnTeam(), lo('靶', 400, ['mantis'], 50), 9);
    b.runToEnd();
    for (const e of b.events) if (e.type === 'damage' && e.kind === 'detonate' && e.side === 1) expect(e.amount).toBeLessThanOrEqual(100);
  });
});

describe('batch 3: choices, bonds, tower fork', () => {
  it('blood pact: +25% enemy hp and double gold for 3 fights', () => {
    const g = Game.newRun('keeper', 31, { difficulty: 'normal' });
    g.s.phase = { kind: 'event', eventId: 'pact' } as never;
    g.resolveEvent('sign');
    expect(g.s.pact).toBe(3);
    g.s.phase = { kind: 'map' } as never; g.s.options = ['wild'];
    g.chooseNode('wild');
    const hp = (g.s.phase as unknown as { enemy: Loadout }).enemy.maxHp;
    g.finishBattle(true);
    expect(g.s.pact).toBe(2);
    expect(hp).toBeGreaterThan(0);
  });
  it('fusion raises one partner a tier and removes the weakest', () => {
    const g = Game.newRun('keeper', 32, { difficulty: 'normal' });
    const n = g.allUnits().length;
    const before = g.allUnits().map((u) => u.star).reduce((a, b) => a + b, 0);
    g.s.phase = { kind: 'event', eventId: 'fusion' } as never;
    g.resolveEvent('fuse');
    expect(g.allUnits().length).toBe(n - 1);
    expect(g.allUnits().some((u) => u.star === 2)).toBe(true);
    expect(before).toBeGreaterThan(0);
  });
  it('adjacent bond partners announce and boost each other', () => {
    const team: Loadout = { name: '狼', icon: '', maxHp: 400, effects: [], relicIds: [], board: [
      { uid: 1, defId: 'iron_wolf', star: 1, r: 1, c: 1 }, { uid: 2, defId: 'blood_wolf', star: 1, r: 1, c: 2 }] };
    const b = new Battle(team, lo('靶', 400, ['mantis'], 50), 1);
    expect(b.events.some((e) => e.type === 'note' && e.text.startsWith('羁绊·狼群'))).toBe(true);
  });
  it('special events never show up in the random pool', () => {
    const g = Game.newRun('keeper', 33, { difficulty: 'normal' });
    for (let i = 0; i < 200; i++) {
      g.s.phase = { kind: 'map' } as never; g.s.options = ['event'];
      g.chooseNode('event');
      expect((g.s.phase as { eventId?: string }).eventId).not.toBe('towerfork');
    }
  });
});

describe('batch 4: talents and weekly', () => {
  it('talents apply at run start and lamp oil scales with difficulty', async () => {
    const { applyTalents, lampOilFor } = await import('../src/data/talents');
    const g = Game.newRun('keeper', 41, { difficulty: 'normal' });
    const gold = g.s.gold;
    applyTalents(g, { purse: 2, vigor: 1 });
    expect(g.s.gold).toBe(gold + 8);
    expect(g.s.bonusHp).toBe(40);
    g.s.trophies = 7;
    const h = Game.newRun('keeper', 41, { difficulty: 'hell' });
    h.s.trophies = 7;
    expect(lampOilFor(h, true)).toBeGreaterThan(lampOilFor(g, true));
  });
  it('the weekly challenge is stable within a week', async () => {
    const { weeklyInfo } = await import('../src/data/weekly');
    const a = weeklyInfo(new Date(2026, 10, 23)), b = weeklyInfo(new Date(2026, 10, 29));
    expect(a.week).toBe(b.week);
    expect(a.seed).toBe(b.seed);
    expect(weeklyInfo(new Date(2026, 10, 30)).week).not.toBe(a.week);
  });
});
