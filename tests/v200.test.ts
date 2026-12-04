import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { applyMods, emptyMod } from '../src/core/mods';
import { PARTNER_MAP } from '../src/data/partners';
import { CARD_STYLES, buildCard, options } from '../src/ui/cardMaker';
import { CONFIG } from '../src/core/config';

describe('v2.0 制作卡牌', () => {
  it('每个流派都能做出合法的中立卡，数值来自同品质模板', () => {
    for (const [kind] of CARD_STYLES) {
      const o = options(kind);
      expect(o.sizes.length).toBeGreaterThan(0);
      for (const s of o.sizes) for (const t of o.tiers) if (o.has(s, t)) {
        const c = buildCard({ id: 'mod_t', name: '测试', kind, size: s, tier: t })!;
        expect(c).toBeTruthy();
        expect(c.race).toBe('neutral');
        expect(c.size).toBe(s);
        expect(c.tier).toBe(t);
        expect(c.actions[0].kind).toBe(kind);
        expect(c.cd).toBeGreaterThan(0);
      }
    }
  });

  it('自制卡加入后出现在任何种族组合的卡池；开局选不加入就没有', () => {
    const c = buildCard({ id: 'mod_tcard', name: '小明', kind: 'attack', size: 's', tier: 1 })!;
    applyMods({ ...emptyMod(), partners: [c] });
    try {
      expect(PARTNER_MAP.mod_tcard).toBeTruthy();
      const g = Game.newRun('keeper', 3, { races: ['beast'] });
      expect(g.pool.some((p) => p.id === 'mod_tcard')).toBe(true);
      const g2 = Game.newRun('keeper', 3, { races: ['beast'], noCustom: true });
      expect(g2.pool.some((p) => p.id === 'mod_tcard')).toBe(false);
    } finally {
      applyMods(null);
    }
  });
});

describe('v2.0 商店保底与金币', () => {
  it('全种族多次刷新：每张普通伙伴都能刷到', () => {
    const g = Game.newRun('keeper', 7, { races: ['beast', 'dragon', 'mech', 'plant', 'spirit'] });
    g.s.level = 5;
    const t1 = g.pool.filter((p) => p.tier === 1 && !p.token).map((p) => p.id);
    const seen = new Set<string>();
    let n = 0;
    while (seen.size < t1.length && n < 120) { for (const it of g.genShop()) if (it.type === "partner" && t1.includes(it.id)) seen.add(it.id); n++; }
    expect(seen.size).toBe(t1.length);
  });
  it('低难度金币更多', () => {
    expect(CONFIG.difficulty.easy.gold).toBeGreaterThan(CONFIG.difficulty.normal.gold);
    expect(CONFIG.difficulty.normal.gold).toBeGreaterThan(CONFIG.difficulty.hard.gold);
  });
});
