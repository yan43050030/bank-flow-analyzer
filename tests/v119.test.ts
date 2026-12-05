import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { Game } from '../src/core/run';
import type { Loadout, Placed, RelicEffect } from '../src/core/types';
import { PARTNER_MAP } from '../src/data/partners';
import { RELIC_MAP } from '../src/data/relics';
import { isTrait } from '../src/data/bossTraits';
import { BOOKS, CHAPTERS2, bossImg } from '../src/data/story';

const lo = (board: Placed[], effects: RelicEffect[] = [], maxHp = 2000): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [] });
const at = (uid: number, defId: string, r: number, c: number): Placed => ({ uid, defId, star: 1, r, c });
const unit = (b: Battle, uid: number) => b.units[0].find((u) => u.uid === uid)!;

/** 铁匠学徒（攻击 4、冷却 10）打第一下造成的伤害 */
const firstHit = (fx: RelicEffect[]) => {
  const b = new Battle(lo([at(1, 'smith_apprentice', 0, 0)], fx), lo([], [], 2000), 1);
  while (b.t < 10.5 && !b.over) b.step();
  return 2000 - b.heroes[1].hp;
};

describe('v1.18 新秘宝', () => {
  it('砺石 +2、战旗 +5：每下直接伤害固定加', () => {
    const g = Game.newRun('keeper', 1);
    expect(firstHit([])).toBe(4);
    expect(firstHit([g.relicEffect('grit_stone')])).toBe(6);
    expect(firstHit([g.relicEffect('war_banner')])).toBe(9);
  });
  it('穿甲箭头：每下额外打碎 3 点护甲，打护甲再 +20%', () => {
    const g = Game.newRun('keeper', 1);
    expect(g.relicEffect('ap_arrow')).toMatchObject({ pierce: 3, shred: 20 });
    const b = new Battle(lo([at(1, 'smith_apprentice', 0, 0)], [g.relicEffect('ap_arrow')]), lo([], [], 2000), 1);
    b.heroes[1].shield = 9999;
    while (b.t < 10.5 && !b.over) b.step();
    expect(9999 - b.heroes[1].shield).toBe(3 + Math.round(4 * 1.2));
  });
  it('原来的磨刀石还在（按百分比），和砺石不冲突', () => {
    expect(RELIC_MAP.whetstone.effect.attackPct).toBe(15);
    expect(RELIC_MAP.grit_stone.effect.attackPlus).toBe(2);
  });
});

describe('v1.18 新伙伴', () => {
  it('战鼓猩猩：野兽每行动 2 次，全体野兽攻击 +1（永久叠加）', () => {
    const b = new Battle(lo([at(1, 'war_ape', 0, 0), at(2, 'mantis', 0, 2), at(3, 'iron_wolf', 1, 2)]), lo([], [], 99999), 1);
    while (b.t < 12.5) b.step();
    const m = unit(b, 2).bonus.attack ?? 0;
    expect(m).toBeGreaterThanOrEqual(2);
    expect(unit(b, 1).bonus.attack ?? 0).toBe(m);
  });
  it('橡树守卫：护甲伙伴 +6、恢复伙伴 +3', () => {
    const b = new Battle(lo([at(1, 'oak_warden', 0, 0), at(2, 'guard_mech', 0, 2), at(3, 'thorn_poison', 2, 0)]), lo([]), 1);
    expect(unit(b, 1).bonus.shield).toBe(6);
    expect(unit(b, 2).bonus.shield ?? 0).toBe(PARTNER_MAP.guard_mech.actions.some((a) => a.kind === 'shield') ? 6 : 0);
    expect(unit(b, 3).bonus.regen).toBe(3);
  });
  it('毒雾图腾：剧毒伙伴冷却 -12%，自己也有极速', () => {
    const b = new Battle(lo([at(1, 'miasma_totem', 0, 0), at(2, 'toad', 0, 2)]), lo([]), 1);
    expect(unit(b, 2).bonus.cdPct).toBe(12);
    expect(b.poisonIntervalOn(1)).toBeCloseTo(1 / 1.12);
  });
});

describe('故事第二部', () => {
  it('选第二部开局走第二部的章节', () => {
    const g = Game.newRun('keeper', 7, { mode: 'story', book: 2 });
    expect(g.chapters).toBe(CHAPTERS2);
    expect(g.chapter.id).toBe('p2c1');
    expect(Game.newRun('keeper', 7, { mode: 'story' }).chapter.id).toBe('ch1');
    expect(new Game(JSON.parse(JSON.stringify(g.toJSON()))).chapter.id).toBe('p2c1');
  });
  it('首领阵容、秘宝、技能都存在；五章五个种族', () => {
    expect(BOOKS.length).toBe(2);
    expect(new Set(CHAPTERS2.map((c) => c.race)).size).toBe(5);
    for (const c of CHAPTERS2) {
      for (const team of [c.boss.fixed, ...(c.boss.alts ?? [])]) for (const [id] of team) expect(PARTNER_MAP[id], `${c.id} ${id}`).toBeTruthy();
      for (const r of c.boss.relics) expect(RELIC_MAP[r], r).toBeTruthy();
      for (const t of c.boss.traits ?? []) expect(isTrait(t), t).toBe(true);
    }
  });
  it('首领有图（专属图到之前借用伙伴插画）', async () => {
    const { IMAGES } = await import('../src/data/images');
    const { applyImageAliases } = await import('../src/data/imageAliases');
    applyImageAliases();
    for (const c of CHAPTERS2) {
      expect(IMAGES[bossImg(c.boss)], c.boss.id).toBeTruthy();
      expect(IMAGES[bossImg(c.boss) + '_full'], c.boss.id).toBeTruthy();
    }
  });
});

describe('v1.20 奇遇与特殊商人', () => {
  const ev = (g: Game, id: string, opt: string) => { g.s.phase = { kind: 'event', eventId: id }; return g.resolveEvent(opt); };
  it('奇遇金币随旅程变大，提示里写的是实际数字', () => {
    const g = Game.newRun('keeper', 3, { mode: 'story' });
    g.s.segment = 0;
    expect(g.eventHint('获得 {g6} 金')).toBe('获得 6 金');
    g.s.segment = 14;
    expect(g.eventHint('获得 {g6} 金')).toBe('获得 15 金');
    const before = g.s.gold;
    ev(g, 'camp', 'loot');
    expect(g.s.gold - before).toBe(15);
  });
  it('不利奇遇不会再让你失去伙伴', () => {
    const g = Game.newRun('keeper', 3, { mode: 'story' });
    const n = g.allUnits().length;
    ev(g, 'storm', 'push');
    expect(g.allUnits().length).toBe(n);
    expect(g.s.nextFx?.cdPct).toBe(-10);
    ev(g, 'cursed', 'refuse');
    expect(g.allUnits().length).toBe(n);
    expect(g.s.evNext?.foeHpPct).toBe(20);
  });
  it('流浪老兵：阵上最强的未满星伙伴品质 +1', () => {
    const g = Game.newRun('keeper', 3, { mode: 'story' });
    const stars = g.s.board.map((u) => u.star).reduce((a, b) => a + b, 0);
    ev(g, 'mentor', 'drill');
    expect(g.s.board.map((u) => u.star).reduce((a, b) => a + b, 0)).toBe(stars + 1);
  });
  it('特殊商人只在打赢精英 / 擂台 / 首领后出现，第 1 段旅程不来', () => {
    const src = Game.prototype as unknown as Record<string, unknown>;
    expect(typeof src.genMerchant).toBe('function');
    const g = Game.newRun('keeper', 3, { mode: 'story' });
    const after = (node: 'wild' | 'elite', seg: number) => {
      let hits = 0;
      for (let i = 0; i < 200; i++) {
        g.s.merchant = undefined; g.s.segment = seg; g.s.roster = [];
        (g as unknown as { flowAfterBattle(n: string, w: boolean, e: unknown, l: number): void }).flowAfterBattle(node, true, { name: '', icon: '', maxHp: 1, board: [], effects: [], relicIds: [] }, 1);
        if (g.s.merchant) hits++;
      }
      return hits;
    };
    expect(after('wild', 3)).toBe(0);
    expect(after('elite', 0)).toBe(0);
    expect(after('elite', 3)).toBeGreaterThan(0);
  });
});
