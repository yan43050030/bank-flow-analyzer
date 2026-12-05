import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { CONFIG } from '../src/core/config';
import { LAMP_TOOL_MAP } from '../src/data/lampTools';
import { partnerDef } from '../src/data/partners';
import { QUALITY_PRICE } from '../src/core/affix';
import { starPrice } from '../src/core/run';
import { Battle } from '../src/core/battle';
import type { Loadout, Placed } from '../src/core/types';

const tower = (seed = 31) => Game.newRun('keeper', seed, { mode: 'tower', difficulty: 'normal', tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });

describe('v2.3 高塔：随身灯器', () => {
  it('开局给 3 盏挑一盏，第一盏自动点亮，效果进入战斗', () => {
    const g = tower();
    expect(g.s.lamps).toEqual([]);
    expect(g.s.lampOffer).toHaveLength(3);
    expect(g.s.lanterns).toBe(CONFIG.lamp.startLanterns);
    const id = g.s.lampOffer![0];
    expect(g.pickLamp(id)).toBeNull();
    expect(g.s.lampOffer).toBeUndefined();
    expect(g.activeLamp?.id).toBe(id);
    expect(g.playerLoadout().effects).toContainEqual(LAMP_TOOL_MAP[id].fx(1));
  });

  it('带满 3 盏要换掉一盏；只有点亮的那盏涨经验、会升级', () => {
    const g = tower();
    g.s.lamps = [{ id: 'lt_edge', lv: 1, xp: 0 }, { id: 'lt_pierce', lv: 1, xp: 0 }, { id: 'lt_heart', lv: 1, xp: 0 }];
    g.s.lampOffer = ['lt_antidote', 'lt_steady', 'lt_firewall'];
    expect(g.pickLamp('lt_antidote')).toMatch(/换掉/);
    expect(g.pickLamp('lt_antidote', 2)).toBeNull();
    expect(g.s.lamps.map((x) => x.id)).toEqual(['lt_edge', 'lt_pierce', 'lt_antidote']);
    expect(g.setLamp(1)).toBe(true);
    const ups = (g as unknown as { gainLampXp(n: number): number }).gainLampXp(CONFIG.lamp.xpNeed[0] + 1);
    expect(ups).toBe(1);
    expect(g.s.lamps[1]).toMatchObject({ lv: 2, xp: 1 });
    expect(g.s.lamps[0].lv).toBe(1);
  });

  it('添灯油：花金币升 1 级，满级不能再升', () => {
    const g = tower();
    g.s.lamps = [{ id: 'lt_edge', lv: 4, xp: 3 }];
    g.s.lampOn = 0;
    g.s.gold = 999;
    const p = g.lampUpPrice();
    expect(p).toBe(Math.round(CONFIG.lamp.upGold * 4 * g.towerInflation));
    expect(g.lampUp()).toBeNull();
    expect(g.s.gold).toBe(999 - p);
    expect(g.s.lamps[0]).toMatchObject({ lv: 5, xp: 0 });
    expect(g.lampUp()).toMatch(/满级/);
  });

  it('打赢涨经验，第 5 层塔主送新灯器', () => {
    const g = tower();
    g.pickLamp(g.s.lampOffer![0]);
    g.s.segment = 4; // 第 5 层
    g.s.phase = { kind: 'battle', node: 'arena', enemy: g.playerLoadout(), seed: 1 } as never;
    (g as unknown as { s: { phase: { enemyLevel: number } } }).s.phase.enemyLevel = 1;
    g.finishBattle(true);
    const ph = g.s.phase as { kind: string; lampXp?: number };
    expect(ph.kind).toBe('reward');
    expect(ph.lampXp).toBe(CONFIG.lamp.xpBoss);
    expect(g.s.lampOffer?.length).toBe(3);
    expect(g.s.lampOffer).not.toContain(g.s.lamps![0].id);
  });
});

describe('v2.3 高塔：工坊召唤', () => {
  it('高塔能进工坊召唤，价格 = 普通品质商店价 × 楼层物价，得到普通品质', () => {
    const g = tower();
    g.s.gold = 500;
    g.s.segment = 6;
    expect(g.openWorkshop()).toBe(true);
    const tag = g.summonTags()[0].id;
    const id = g.summonOffers(tag)[0];
    const price = g.summonPrice(id);
    expect(price).toBe(Math.round(starPrice(partnerDef(id), 1) * QUALITY_PRICE[0] * CONFIG.lamp.summonMul * g.towerInflation));
    const n = g.allUnits().length;
    expect(g.summon(tag, id)).toBeNull();
    expect(g.s.lanterns).toBe(CONFIG.lamp.startLanterns - 1);
    expect(g.s.gold).toBe(500 - price);
    expect(g.allUnits().length).toBeGreaterThanOrEqual(n);
    g.advance();
    expect(g.s.phase.kind).toBe('map');
  });

  it('精英 / 塔主输了给 1 盏引魂灯', () => {
    const g = tower();
    g.s.lanterns = 0;
    g.s.phase = { kind: 'battle', node: 'elite', enemy: g.playerLoadout(), seed: 1, enemyLevel: 1 } as never;
    g.finishBattle(false);
    expect(g.s.lanterns).toBe(1);
  });
});

describe('v2.3 辅助加成跟着辅助者成长', () => {
  const lo = (board: Placed[]): Loadout => ({ name: 't', icon: 'x', maxHp: 2000, board, effects: [], relicIds: [] });
  const bonusOf = (smith: Partial<Placed>) => {
    const b = new Battle(lo([{ uid: 1, defId: 'whetsmith', star: 1, r: 0, c: 0, ...smith }, { uid: 2, defId: 'mantis', star: 1, r: 0, c: 1 }, { uid: 3, defId: 'mantis', star: 1, r: 2, c: 4 }]), lo([]), 1);
    return b.units[0].find((u) => u.uid === 2)!.bonus.attack;
  };
  it('磨刀獾：等级 / 品质越高，相邻攻击加成越多（百分比类不放大）', () => {
    const base = bonusOf({});
    expect(base).toBe(10);
    expect(bonusOf({ lv: 11 })).toBe(Math.round(10 * (1 + (CONFIG.tower.levelPct * 10 * CONFIG.buffGrow) / 100)));
    expect(bonusOf({ qual: 2 })).toBeGreaterThan(base!);
  });
});
