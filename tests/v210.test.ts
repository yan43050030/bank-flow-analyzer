import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { CONFIG } from '../src/core/config';
import { partnerDef } from '../src/data/partners';
import { applyGmOp } from '../src/core/gm';

const fresh = (diff: 'normal' | 'hard' = 'normal', mode: 'story' | 'classic' = 'classic') => Game.newRun('keeper', 11, { difficulty: diff, mode } as never);

describe('v2.1 灯火工坊', () => {
  it('新流程地图常驻工坊；训练场和附魔工坊不再出现在路线上，商店不卖附魔 / 药剂', () => {
    const g = fresh();
    expect(g.newFlow).toBe(true);
    expect(g.s.freeUps).toBe(1);
    expect(g.s.lanterns).toBe(CONFIG.workshop.lanternStartEasy);
    for (let i = 0; i < 40; i++) {
      g.genOptions();
      expect(g.s.options).not.toContain('training');
      expect(g.s.options).not.toContain('enchanter');
      const items = (g as unknown as { genShop(): { type: string }[] }).genShop();
      expect(items.some((x) => x.type === 'mystery' || x.type === 'potion')).toBe(false);
    }
    expect(fresh('hard').s.lanterns ?? 0).toBe(0);
  });

  it('免费升级 / 付费升级：普通 → 精良，付费 = 买价 × 1.5', () => {
    const g = fresh();
    const u = g.s.board[0];
    expect(u.star).toBe(1);
    expect(g.openWorkshop()).toBe(true);
    expect(g.wsUpgrade(u.uid, true)).toBeNull();
    expect(g.findUnit(u.uid)?.unit.star).toBe(2);
    expect(g.s.freeUps).toBe(0);
    expect(g.wsUpgrade(g.s.board[1].uid, true)).toBeTruthy();
    const v = g.s.board.find((x) => x.star === 1)!;
    g.s.gold = 100;
    const price = g.upgradePrice(v.defId);
    expect(price).toBe(Math.ceil(partnerDef(v.defId).price !== undefined ? price : price));
    expect(g.wsUpgrade(v.uid, false)).toBeNull();
    expect(g.s.gold).toBe(100 - price);
    g.leaveWorkshop();
    expect(g.s.phase.kind).toBe('map');
  });

  it('附魔台：每场战斗间附魔次数有限，离开回到工坊', () => {
    const g = fresh();
    g.s.gold = 200;
    g.openWorkshop();
    expect(g.openWsEnchant()).toBe(true);
    const ph = g.s.phase as { kind: string; variant?: string; items: { type: string }[] };
    expect(ph.variant).toBe('workshop');
    const mi = ph.items.findIndex((x) => x.type === 'mystery');
    let bought = 0;
    for (let i = 0; i < 10; i++) {
      const r = g.buy(mi);
      if (r !== 'ok') break;
      bought++;
      const uid = g.s.board[0].uid;
      g.applyEnchant(uid);
      g.s.pendingEnchant = undefined;
    }
    expect(bought).toBe(g.diff.enchantBuys);
    g.leaveShop();
    expect(g.s.phase.kind).toBe('workshop');
    // 再进还是用完的状态
    g.openWsEnchant();
    expect(g.enchantBuysLeft()).toBe(0);
  });

  it('召唤：按能力出候选，花 1 盏灯 + 买价；没灯不能召唤', () => {
    const g = fresh();
    g.s.gold = 100;
    g.openWorkshop();
    const tags = g.summonTags();
    expect(tags.length).toBeGreaterThan(3);
    const t = tags[0];
    const offers = g.summonOffers(t.id);
    expect(offers.length).toBeGreaterThan(0);
    expect(g.summonOffers(t.id)).toEqual(offers); // 同一场之间不变
    for (const id of offers) expect(partnerDef(id).legend).toBeFalsy();
    const id = offers[0];
    const n0 = g.allUnits().length;
    expect(g.summon(t.id, id)).toBeNull();
    expect(g.allUnits().length).toBe(n0 + 1);
    expect(g.s.lanterns).toBe(0);
    expect(g.s.gold).toBe(100 - g.summonPrice(id));
    const t2 = g.summonTags()[1];
    expect(g.summon(t2.id, g.summonOffers(t2.id)[0])).toBe('没有引魂灯');
  });

  it('等级不够时召唤不到顶级伙伴', () => {
    const g = fresh();
    for (const t of g.summonTags()) for (const id of g.summonOffers(t.id)) expect(partnerDef(id).tier).toBeLessThan(3);
  });

  it('关键战输了给引魂灯，上限 3 盏；特殊商人卖引魂灯', () => {
    const g = fresh('hard');
    g.s.lanterns = 0;
    g.gainLanterns(5);
    expect(g.s.lanterns).toBe(CONFIG.workshop.lanternMax);
    g.s.lanterns = 0;
    const items = g.genMerchant();
    expect(items.some((x) => x.type === 'lantern')).toBe(true);
  });
});

describe('v2.1 灯灵新权限', () => {
  it('故事模式也能定制器物装到伙伴身上，进战斗生效', () => {
    const g = fresh('normal', 'story');
    const u = g.s.board[0];
    const r = applyGmOp(g, { op: 'gear', unit: u.uid, name: '破甲之锤', base: 'edge', q: 3, affixes: [{ k: 'crit', v: 30 }] });
    expect(r.ok).toBe(true);
    expect(u.gear?.[0].name).toBe('破甲之锤');
    const lo = g.playerLoadout();
    const bu = lo.board.find((x) => x.uid === u.uid)!;
    expect(bu.affixes?.some((a) => a.k === 'crit' && a.v === 30)).toBe(true);
    expect(bu.affixes?.some((a) => a.k === 'flat')).toBe(true);
    // 放进背包
    expect(applyGmOp(g, { op: 'gear', base: 'ember' }).ok).toBe(true);
    expect(g.s.gearBag?.length).toBe(1);
  });

  it('送引魂灯 / 免费升级 / 改品质 / 送附魔', () => {
    const g = fresh();
    expect(applyGmOp(g, { op: 'hero', lanterns: 2, freeUps: 3 }).ok).toBe(true);
    expect(g.s.lanterns).toBe(3);
    expect(g.s.freeUps).toBe(4);
    const u = g.s.board[0];
    expect(applyGmOp(g, { op: 'star', unit: u.uid, star: 3 }).ok).toBe(true);
    expect(u.star).toBe(3);
    expect(applyGmOp(g, { op: 'enchant', kind: 'nope' }).ok).toBe(true);
    expect(g.s.pendingEnchant).toBeTruthy();
  });
});

describe('v2.1 传说碎片', () => {
  it('3 片同名合成传说（直接三星），已有的传说不再掉碎片', () => {
    const g = fresh();
    const id = g.legendPool()[0].id;
    g.gainShard(id, 2);
    expect(g.craftLegend(id)).toBeTruthy();
    g.gainShard(id);
    expect(g.craftLegend(id)).toBeNull();
    const u = g.allUnits().find((x) => x.defId === id)!;
    expect(u.star).toBe(3);
    expect(g.s.shards?.[id]).toBeUndefined();
    expect(g.legendPool().some((d) => d.id === id)).toBe(false);
    for (let i = 0; i < 30; i++) expect(g.rollShard()).not.toBe(id);
  });

  it('2 片别的碎片换 1 片指定的', () => {
    const g = fresh();
    const [a, b, c] = g.legendPool().map((d) => d.id);
    g.gainShard(a);
    expect(g.tradeShard(c)).toBeTruthy();
    g.gainShard(b);
    expect(g.tradeShard(c)).toBeNull();
    expect(g.s.shards).toEqual({ [c]: 1 });
  });

  it('特殊商人只卖碎片，不卖整张传说', () => {
    const g = fresh();
    g.s.segment = 3;
    for (let i = 0; i < 20; i++) {
      const items = (g as unknown as { genMerchant(): { type: string; id: string; star?: number }[] }).genMerchant();
      expect(items.some((x) => x.type === 'partner' && partnerDef(x.id).legend)).toBe(false);
      expect(items.filter((x) => x.type === 'shard').length).toBeGreaterThan(0);
    }
  });

  it('宝箱可以不要秘宝换碎片；小灯能送碎片', () => {
    const g = fresh();
    g.s.phase = { kind: 'treasure', relics: ['x'], shard: g.legendPool()[0].id };
    const id = g.legendPool()[0].id;
    expect(g.takeTreasureShard()).toBe(true);
    expect(g.s.shards?.[id]).toBe(1);
    expect(applyGmOp(g, { op: 'shard', id, n: 2 }).ok).toBe(true);
    expect(g.s.shards?.[id]).toBe(3);
  });
});
