import { describe, it, expect, beforeEach } from 'vitest';
import { slotOf, saveRun, loadRun } from '../src/ui/storage';
import { Game } from '../src/core/run';

const mem: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k];
  (globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
});

describe('故事模式两部分开存档', () => {
  it('第一部和第二部各用一个槽', () => {
    const g1 = Game.newRun('knight', 1, { mode: 'story', difficulty: 'normal' } as any);
    const g2 = Game.newRun('knight', 2, { mode: 'story', difficulty: 'normal', book: 2 } as any);
    expect(slotOf(g1.s)).toBe('story');
    expect(slotOf(g2.s)).toBe('story2');
    saveRun(slotOf(g1.s), g1.toJSON());
    saveRun(slotOf(g2.s), g2.toJSON());
    expect(loadRun('story')?.book ?? 1).toBe(1);
    expect(loadRun('story2')?.book).toBe(2);
  });
  it('旧版存在 story 槽的第二部存档会被搬走', () => {
    const g2 = Game.newRun('knight', 2, { mode: 'story', difficulty: 'normal', book: 2 } as any);
    saveRun('story', g2.toJSON());
    expect(loadRun('story')).toBeNull();
    expect(loadRun('story2')?.book).toBe(2);
  });
});
