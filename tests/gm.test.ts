import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { applyGmOp, GM_CARD_MAX_RATIO } from '../src/core/gm';
import { EXTRA_DEFS, partnerDef } from '../src/data/partners';
import { GM_ITEMS } from '../src/data/items';
import { rate } from '../src/core/rating';
import { Battle } from '../src/core/battle';
import './fixtures';

const shopPhase = (g: Game) => { g.s.phase = { kind: 'shop', items: [], refreshes: 0 }; };

describe('灯灵：DeepSeek 局内助手', () => {
  it('定制伙伴：太强会被压到强度上限，能上场打仗，读档后还在', () => {
    const g = Game.newRun('keeper', 11, {});
    shopPhase(g);
    const r = applyGmOp(g, { op: 'card', card: { name: '烈焰神龙', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 2, look: 'lava_drake', actions: [{ kind: 'attack', value: 500 }, { kind: 'burn', value: 80 }] } as never });
    expect(r.ok).toBe(true);
    const def = g.s.gmDefs![0];
    expect(def.id.startsWith('gm_')).toBe(true);
    expect(def.cd).toBeGreaterThanOrEqual(2);
    expect(rate(def.id, 1).ratio).toBeLessThanOrEqual(GM_CARD_MAX_RATIO * 1.05);
    expect(g.allUnits().some((u) => u.defId === def.id)).toBe(true);
    expect(g.s.gm?.gifts).toBe(1);
    // 能打一场
    const b = new Battle(g.playerLoadout(), { name: '靶子', icon: '', maxHp: 300, board: [], effects: [], relicIds: [] } as never, 1);
    b.runToEnd();
    expect(b.heroes[1].hp).toBeLessThan(300);
    // 读档：清掉登记后从存档恢复
    const saved = JSON.parse(JSON.stringify(g.toJSON()));
    delete EXTRA_DEFS[def.id];
    const g2 = new Game(saved);
    expect(partnerDef(def.id).name).toBe('烈焰神龙');
    expect(g2.allUnits().some((u) => u.defId === def.id)).toBe(true);
  });

  it('设计不完整的伙伴会被拒绝', () => {
    const g = Game.newRun('keeper', 12, {});
    expect(applyGmOp(g, { op: 'card', card: { name: '空卡', actions: [] } as never }).ok).toBe(false);
    expect(g.s.gm).toBeUndefined();
  });

  it('制作道具：数值限幅、放进背包、使用生效、读档后还能用', () => {
    const g = Game.newRun('keeper', 13, {});
    shopPhase(g);
    const gold0 = g.s.gold, hp0 = g.maxHp;
    const r = applyGmOp(g, { op: 'item', item: { name: '幸运灯油', icon: '🪔', fx: { gold: 999, maxHp: 30, shield: 50 } } });
    expect(r.ok).toBe(true);
    const id = g.s.items![g.s.items!.length - 1];
    expect(GM_ITEMS[id].fx.gold).toBe(30);
    expect(g.itemBlock(id)).toBeNull();
    const g2 = new Game(JSON.parse(JSON.stringify(g.toJSON())));
    const msg = g2.useItem(g2.s.items!.indexOf(id));
    expect(msg).toContain('幸运灯油');
    expect(g2.s.gold).toBe(gold0 + 30);
    expect(g2.maxHp).toBe(hp0 + 30);
    expect(g2.s.nextFx?.startShield).toBe(50);
    expect(g2.s.items).not.toContain(id);
  });

  it('需要目标的道具：选一个伙伴永久强化', () => {
    const g = Game.newRun('keeper', 14, {});
    shopPhase(g);
    applyGmOp(g, { op: 'item', item: { name: '磨刀油', fx: { boostPct: 30 } } });
    const id = g.s.items![g.s.items!.length - 1];
    expect(GM_ITEMS[id].target).toBe('unit');
    const u = g.s.board.find((x) => partnerDef(x.defId).actions.length)!;
    expect(g.useItem(g.s.items!.indexOf(id))).toBeNull(); // 没选目标
    expect(g.useItem(g.s.items!.indexOf(id), u.uid)).toContain('永久');
    expect(Object.values(u.perm ?? {}).some((v) => (v as number) > 0)).toBe(true);
  });

  it('提升品质：经典模式升星（最高史诗），难度调整限幅', () => {
    const g = Game.newRun('keeper', 15, {});
    const u = g.s.board[0];
    expect(applyGmOp(g, { op: 'upgrade', unit: u.uid }).ok).toBe(true);
    expect(u.star).toBe(2);
    applyGmOp(g, { op: 'upgrade', unit: u.uid });
    expect(u.star).toBe(3);
    expect(applyGmOp(g, { op: 'upgrade', unit: u.uid }).ok).toBe(false);
    applyGmOp(g, { op: 'difficulty', hp: 999, atk: 20 });
    expect(g.s.adjust).toMatchObject({ hp: 200, atk: 20 });
  });

  it('提升品质：高塔模式升品质并重新随机词条', () => {
    const g = Game.newRun('keeper', 16, { mode: 'tower', difficulty: 'hard', tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });
    const u = g.s.board[0];
    const q0 = u.qual ?? 0;
    expect(applyGmOp(g, { op: 'upgrade', unit: u.uid }).ok).toBe(true);
    expect(u.qual).toBe(q0 + 1);
    expect(u.affixes?.length).toBeGreaterThan(0);
  });

  it('送伙伴 / 秘宝 / 金币', () => {
    const g = Game.newRun('keeper', 17, {});
    shopPhase(g);
    const gold0 = g.s.gold;
    expect(applyGmOp(g, { op: 'gold', amount: 50 }).ok).toBe(true);
    expect(g.s.gold).toBe(gold0 + 30);
    expect(applyGmOp(g, { op: 'give', partner: 'hawk', star: 2 }).ok).toBe(true);
    expect(g.allUnits().some((u) => u.defId === 'hawk' && u.star === 2)).toBe(true);
    expect(applyGmOp(g, { op: 'give', partner: 'no_such', star: 1 }).ok).toBe(false);
    expect(applyGmOp(g, { op: 'relic', id: 'nope' }).ok).toBe(false);
    expect(g.s.gm?.gifts).toBe(2);
  });
});
