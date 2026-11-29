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
