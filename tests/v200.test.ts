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

describe('v2.0.1 高塔光环类数值随品质成长', () => {
  it('抗火：经典按星级，高塔按品质', async () => {
    const { Battle } = await import('../src/core/battle');
    const lo = (board: any[]) => ({ name: 't', icon: 'x', maxHp: 2000, board, effects: [], relicIds: [] });
    const res = (p: any) => new Battle(lo([{ uid: 1, defId: 'pangolin', r: 0, c: 0, ...p }]) as any, lo([]) as any, 1).resistOf(0, 'burn');
    expect(res({ star: 1 })).toBe(10);
    expect(res({ star: 2 })).toBe(15);
    expect(res({ star: 1, qual: 3 })).toBeGreaterThan(15);
    expect(res({ star: 1, qual: 0 })).toBe(10);
  });
});

describe('v2.0.2 灯灵特性与高塔技能', () => {
  it('灯灵 trait：给伙伴加重伤和暴击，战斗里生效；skill：直接学会技能', async () => {
    const { applyGmOp } = await import('../src/core/gm');
    const { Battle } = await import('../src/core/battle');
    const g = Game.newRun('keeper', 5);
    g.s.board.push({ uid: 901, defId: 'smith_apprentice', star: 1, r: 0, c: 0 } as any);
    expect(applyGmOp(g, { op: 'trait', unit: 901, grievous: 40, crit: 50 } as any).ok).toBe(true);
    const u = g.s.board.find((x) => x.uid === 901)!;
    expect(u.tr).toEqual({ crit: 50, grievous: 40 });
    const b = new Battle({ name: 't', icon: 'x', maxHp: 2000, board: [u], effects: [], relicIds: [] } as any, { name: 'f', icon: 'x', maxHp: 2000, board: [], effects: [], relicIds: [] } as any, 1);
    const st = b.units[0][0];
    expect(st.def.grievous).toBe(40);
    expect(st.def.crit).toBe(50);
    expect(applyGmOp(g, { op: 'skill', id: 'nope' } as any).ok).toBe(false);
  });
  it('高塔有技能商店，每 5 层换一批，价格随楼层上涨', () => {
    const g = Game.newRun('keeper', 9, { mode: 'tower', tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });
    expect(g.isTower).toBe(true);
    expect(g.hasSkillShop).toBe(true);
    const a = g.skillOffers();
    expect(a.length).toBeGreaterThan(0);
    const p1 = g.skillPrice(a[0]);
    g.s.segment = 3; expect(g.skillOffers()).toEqual(a);
    g.s.segment = 5; expect(g.skillOffers()).not.toBe(a);
    g.s.segment = 29; expect(g.skillPrice(a[0])).toBeGreaterThan(p1);
  });
});

describe('v2.0.3 详情页预览', () => {
  it('戴燃火护符（多出额外行动）的伙伴也能算出实际数值', async () => {
    const { previewUnit } = await import('../src/core/preview');
    const g = Game.newRun('dragonborn', 3, { mode: 'tower', tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });
    g.s.board = [{ uid: 777, defId: 'elder_dragon', star: 1, r: 0, c: 0, qual: 3, lv: 15, gear: [{ id: 'x', base: 'ember', q: 3, lv: 2, affixes: [] }] } as any];
    const pv = previewUnit(g.playerLoadout(), 777, [{ name: 'h', fx: g.hero.effect }]);
    expect(pv).toBeTruthy();
    expect(pv!.lines.some((l) => l.label.includes('燃烧'))).toBe(true);
  });
});
