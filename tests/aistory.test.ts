import { describe, expect, it } from 'vitest';
import { sanitizeStory } from '../src/core/aiStory';
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';

const raw = {
  title: '深海来客', summary: '渔村被怪物袭击。',
  chapters: [
    { name: '渔村', race: 'beast', bg: 'bg_ch1', intro: [{ who: 'narrator', text: '海雾弥漫。' }, { who: 'hero', text: '走吧。' }], bossIntro: [{ who: 'boss', text: '吼！' }], outro: [{ who: 'hero', text: '赢了。' }],
      boss: { name: '巨蟹', title: '礁石之主', icon: '🦀', img: 'nope', fixed: [['iron_wolf', 2], ['bogus', 1]], hpMul: 9, relics: ['heart', 'xx'], traits: ['ironHide', 'bad', 'thorns'] } },
    { name: '海沟', race: 'unknown', bg: 'bad', intro: [{ who: '老渔夫', text: '小心。' }], bossIntro: [{ who: 'boss', text: '……' }], outro: [], boss: { name: '深渊', fixed: [], traits: ['purify'] } },
    { name: '无效章', intro: [], bossIntro: [] },
  ],
};

describe('AI story', () => {
  it('sanitizes chapters, bosses, traits and assets', () => {
    const s = sanitizeStory(raw)!;
    expect(s.chapters.length).toBe(2);
    const b = s.chapters[0].boss;
    expect(b.fixed).toEqual([['iron_wolf', 2]]);
    expect(b.hpMul).toBe(1.6);
    expect(b.relics).toEqual(['heart']);
    expect(b.traits).toEqual(['ironHide', 'thorns']);
    expect(b.img).toBeUndefined();
    expect(s.chapters[1].bg).toMatch(/^bg_/);
    expect(['beast', 'dragon', 'mech', 'plant', 'spirit']).toContain(s.chapters[1].race);
    expect(sanitizeStory({ chapters: [] })).toBeNull();
  });

  it('plays a custom story to the end with its own chapters and boss traits', () => {
    const s = sanitizeStory(raw)!;
    const g = Game.newRun('keeper', 77, { mode: 'story', difficulty: 'easy', story: s.chapters });
    expect(g.chapters.length).toBe(2);
    let sawBoss = false;
    for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) {
      const ph = g.s.phase;
      if (ph.kind === 'battle' && ph.node === 'boss') { sawBoss = true; expect(ph.enemy.name).toMatch(/巨蟹|深渊/); expect((ph.enemy.traits ?? []).length).toBeGreaterThan(0); }
      botStep(g, 2);
    }
    expect(sawBoss).toBe(true);
    expect(g.s.phase.kind).toBe('over');
    expect(g.s.segment).toBeLessThanOrEqual(6);
  });
});
