import { describe, expect, it } from 'vitest';
import { Battle, CRIT_CAP_ATTACK, CRIT_CAP_OTHER } from '../src/core/battle';
import type { Loadout, Placed, RelicEffect } from '../src/core/types';
import { buildAdjacency, canPlace, cellsAt, unlockedSet } from '../src/core/grid';
import { partnerDef } from '../src/data/partners';
import { CONFIG } from '../src/core/config';
import { Game } from '../src/core/run';
import { genEnemy } from '../src/core/enemy';
import { Rng } from '../src/core/rng';
import './fixtures';

const lo = (board: Placed[], effects: RelicEffect[] = [], maxHp = 200): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [] });
const empty = lo([]);

describe('邻接', () => {
  it('左右上下与多格伙伴', () => {
    const board: Placed[] = [
      { uid: 1, defId: 'iron_wolf', star: 1, r: 1, c: 0 }, // 中·横 占 (1,0)(1,1)
      { uid: 2, defId: 'echo_bat', star: 1, r: 1, c: 2 },
      { uid: 3, defId: 'toad', star: 1, r: 0, c: 1 },
    ];
    const adj = buildAdjacency(board);
    expect(adj.get(2)!.left).toEqual([1]);
    expect(adj.get(1)!.right).toEqual([2]);
    expect(adj.get(1)!.up).toEqual([3]);
    expect(adj.get(3)!.adjacent).toEqual([1]);
  });
  it('锁住的格子不能放', () => {
    const unl = unlockedSet(3);
    expect(canPlace([], unl, 'echo_bat', 1, 1)).toBe(true);
    expect(canPlace([], unl, 'echo_bat', 0, 0)).toBe(false);
    expect(canPlace([], unl, 'iron_wolf', 1, 3)).toBe(false); // 超出解锁范围
  });
});

describe('战斗规则', () => {
  it('攻击型：5 秒 8 伤害', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_atk', star: 1, r: 1, c: 1 }]), empty, 1);
    for (let i = 0; i < 100; i++) b.step();
    expect(b.heroes[1].hp).toBe(200 - 8);
  });

  it('剧毒：层数不减、无视护甲', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_poison', star: 1, r: 1, c: 1 }]), lo([], [{ startShield: 100 }]), 1);
    for (let i = 0; i < 140; i++) b.step(); // 7 秒：施加 1×3 = 3 层
    expect(b.heroes[1].poison).toBe(3);
    const hp = b.heroes[1].hp;
    for (let i = 0; i < 40; i++) b.step(); // 再 2 秒 → 6 点，层数不减
    expect(hp - b.heroes[1].hp).toBe(6);
    expect(b.heroes[1].poison).toBe(3);
    expect(b.heroes[1].shield).toBe(100);
  });

  it('治疗会让自己身上的剧毒减半', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_heal', star: 1, r: 1, c: 1 }], [], 200), empty, 1);
    b.heroes[0].poison = 10;
    for (let i = 0; i < 100; i++) b.step(); // 5 秒时治疗一次
    expect(b.heroes[0].poison).toBe(5);
  });

  it('燃烧：每 0.5 秒结算并减 1 层；护甲只挡一半', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_burn', star: 1, r: 1, c: 1 }]), lo([], [{ startShield: 100 }]), 1);
    for (let i = 0; i < 120; i++) b.step(); // 6 秒：施加 6 层，同一时刻结算第一跳 6：护甲挡 3，扣血 3
    expect(b.heroes[1].shield).toBe(97);
    expect(b.heroes[1].hp).toBe(197);
    expect(b.heroes[1].burn).toBe(5);
  });

  it('触发型：左侧伤害伙伴激活时跟着打', () => {
    const b = new Battle(lo([
      { uid: 1, defId: 't_atk', star: 1, r: 1, c: 1 },
      { uid: 2, defId: 't_left', star: 1, r: 1, c: 2 },
    ]), empty, 1);
    for (let i = 0; i < 100; i++) b.step();
    expect(b.heroes[1].hp).toBe(200 - 8 - 9);
    const b2 = new Battle(lo([
      { uid: 1, defId: 't_atk', star: 1, r: 1, c: 2 },
      { uid: 2, defId: 't_left', star: 1, r: 1, c: 1 },
    ]), empty, 1);
    for (let i = 0; i < 100; i++) b2.step();
    expect(b2.heroes[1].hp).toBe(200 - 8);
  });

  it('冰冻会暂停冷却；大型伙伴自带抗控 40、中型 20', () => {
    const mk = (id: string) => {
      const b = new Battle(lo([{ uid: 1, defId: 't_freeze', star: 1, r: 0, c: 1 }]), lo([{ uid: 9, defId: id, star: 1, r: 1, c: 0 }]), 1);
      for (let i = 0; i < 120; i++) b.step(); // 6 秒：冻结 2 秒
      return b.unitByUid(1, 9)!.frozen;
    };
    expect(mk('t_atk')).toBeCloseTo(2, 1);
    expect(mk('t_mid')).toBeCloseTo(1.6, 1);
    expect(mk('t_big')).toBeCloseTo(1.2, 1);
  });

  it('机械：耐久耗尽自毁，造成伤害并在原位生成召唤物', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_bomb', star: 1, r: 1, c: 1 }]), empty, 1);
    for (let i = 0; i < 240; i++) b.step(); // 12 秒：激活 3 次 → 自毁
    const ev = b.events.map((e) => e.type);
    expect(ev).toContain('destroy');
    expect(ev).toContain('spawn');
    expect(b.units[0].map((u) => u.def.id)).toEqual(['t_token']);
    expect(b.units[0][0].r).toBe(1);
    expect(b.heroes[1].hp).toBe(200 - 18 - 20);
  });

  it('机关师：耐久 +1', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_bomb', star: 1, r: 1, c: 1 }], [{ mechDurability: 1 }]), empty, 1);
    for (let i = 0; i < 240; i++) b.step();
    expect(b.events.some((e) => e.type === 'destroy')).toBe(false);
  });

  it('其他机械自毁时触发', () => {
    const b = new Battle(lo([
      { uid: 1, defId: 't_bomb', star: 1, r: 1, c: 0 },
      { uid: 2, defId: 't_mechfan', star: 1, r: 0, c: 4 },
    ]), empty, 1);
    for (let i = 0; i < 240; i++) b.step();
    expect(b.events.some((e) => e.type === 'apply' && e.kind === 'shield' && e.from === 2)).toBe(true);
  });

  it('召唤多个：第一个在原位，其余放到最近的空格', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_seed', star: 1, r: 1, c: 2 }]), empty, 1);
    for (let i = 0; i < 125; i++) b.step();
    const spawns = b.units[0].filter((u) => u.def.id === 't_token');
    expect(spawns.length).toBe(2);
    expect(spawns[0]).toMatchObject({ r: 1, c: 2 });
    expect(Math.abs(spawns[1].r - 1) + Math.abs(spawns[1].c - 2)).toBe(1);
  });

  it('蛋孵化后越打越强', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_egg', star: 1, r: 1, c: 1 }]), empty, 1);
    for (let i = 0; i < 160; i++) b.step();
    expect(b.units[0].map((u) => u.def.id)).toEqual(['t_grow']);
    for (let i = 0; i < 240; i++) b.step(); // 再 12 秒：激活 2 次 → 10 + 12
    expect(b.heroes[1].hp).toBe(200 - 10 - 12);
  });

  it('种族数量加成', () => {
    const b = new Battle(lo([
      { uid: 1, defId: 't_king', star: 1, r: 0, c: 0 },
      { uid: 2, defId: 't_grow', star: 1, r: 2, c: 0 },
      { uid: 3, defId: 't_egg', star: 1, r: 2, c: 4 },
    ]), empty, 1);
    expect(b.units[0][0].bonus.attack).toBe(16);
  });

  it('连发：每第 2 次激活再打一遍', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_recast', star: 1, r: 1, c: 1 }]), empty, 1);
    for (let i = 0; i < 200; i++) b.step(); // 10 秒：激活 2 次 + 连发 1 次
    expect(b.heroes[1].hp).toBe(200 - 30);
  });

  it('引爆：按全部燃烧每层 2 点，只烧掉一半层数', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_det', star: 1, r: 1, c: 1 }]), lo([], [], 5000), 1);
    b.heroes[1].burn = 40; // 9 秒后引爆：按剩下的燃烧每层 2 点，烧掉一半
    let before = 0;
    for (let i = 0; i < 180; i++) { before = b.heroes[1].burn; b.step(); }
    const det = b.events.find((e) => e.type === 'damage' && e.kind === 'detonate');
    expect(det && det.type === 'damage' && det.amount).toBeGreaterThan(0);
    expect((det as { amount: number }).amount % 2).toBe(0);
    expect((det as { amount: number }).amount / 2).toBeLessThanOrEqual(before);
    expect(b.heroes[1].burn).toBeGreaterThan(0);
    expect(b.heroes[1].burn).toBeLessThan(before);
  });

  it('同列 / 同行联动', () => {
    const b = new Battle(lo([
      { uid: 1, defId: 't_lance', star: 1, r: 1, c: 2 },
      { uid: 2, defId: 't_atk', star: 1, r: 0, c: 2 },
      { uid: 3, defId: 't_atk', star: 1, r: 2, c: 2 },
      { uid: 4, defId: 't_horn', star: 1, r: 1, c: 4 },
      { uid: 5, defId: 't_atk', star: 1, r: 1, c: 0 },
    ]), empty, 1);
    expect(b.unitByUid(0, 1)!.bonus.attack).toBe(14); // 同列 2 个
    expect(b.unitByUid(0, 5)!.bonus.cdPct).toBe(20); // 同行
    expect(b.unitByUid(0, 2)!.bonus.cdPct ?? 0).toBe(0); // 不同行
  });

  it('暴击让剧毒、护甲等所有数值翻倍', () => {
    // 非攻击伙伴暴击率上限 40%，用命运罗盘（每次必暴）来测翻倍
    const b = new Battle(lo([{ uid: 1, defId: 't_crit', star: 1, r: 1, c: 1 }], [{ critEvery: 1 }]), empty, 1);
    for (let i = 0; i < 100; i++) b.step();
    expect(b.heroes[1].poison).toBe(4);
    expect(b.heroes[0].shield).toBe(10);
  });

  it('荆棘反伤：每获得 10 护甲，反弹伤害', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_reflect', star: 1, r: 1, c: 1 }]), empty, 1);
    for (let i = 0; i < 100; i++) b.step();
    expect(b.heroes[1].hp).toBe(200 - 4);
  });

  it('主角：溢出治疗转护甲、开战冻结全体', () => {
    const b = new Battle(lo([{ uid: 1, defId: 't_heal', star: 1, r: 1, c: 1 }], [{ overhealShield: 50, startFreezeAll: 1.5 }]), lo([{ uid: 9, defId: 't_atk', star: 1, r: 1, c: 1 }]), 1);
    expect(b.unitByUid(1, 9)!.frozen).toBe(1.5);
    for (let i = 0; i < 100; i++) b.step();
    expect(b.heroes[0].shield).toBe(5); // 满血治疗 10，溢出一半转护甲
  });

  it('战斗一定会结束', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 30; i++) {
      const a = genEnemy(rng, 1 + (i % 12), 'arena').loadout;
      const c = genEnemy(rng, 1 + ((i * 7) % 12), 'arena').loadout;
      const b = new Battle(a, c, i);
      b.runToEnd();
      expect(b.over).toBe(true);
      expect(b.t).toBeLessThanOrEqual(120.05);
    }
  });
});

describe('一局流程', () => {
  it('主角技能：下一场战斗加成、冷却、商店折扣、重随路线', () => {
    const g = Game.newRun('keeper', 11);
    expect(g.useSkill()).toContain('灯火庇护');
    expect(g.playerLoadout().effects.some((e) => e.startShield === 60)).toBe(true);
    expect(g.skillBlock()).toContain('冷却');
    g.chooseNode(g.s.options[0]);
    if (g.s.phase.kind === 'battle') g.finishBattle(true);
    expect(g.s.nextFx).toBeUndefined(); // 只对一场有效
    for (let i = 0; i < 4; i++) g.advance();
    expect(g.skillBlock()).toBeNull();

    const m = Game.newRun('machinist', 12);
    expect(m.useSkill()).toContain('只能在商店');
    m.s.phase = { kind: 'shop', items: [{ type: 'partner', id: 't_atk', price: 10 }], refreshes: 0 };
    expect(m.useSkill()).toContain('8 折');
    expect(m.priceOf({ type: 'partner', id: 't_atk', price: 10 })).toBe(8);

    const c = Game.newRun('chronomancer', 13);
    c.s.step = 1;
    expect(c.useSkill()).toContain('重新随机');
  });

  it('出售触发：获得金币，相邻伙伴永久成长；赢擂台永久成长', () => {
    const g = Game.newRun('keeper', 3);
    g.s.board = [
      { uid: 50, defId: 't_seller', star: 1, r: 1, c: 1 },
      { uid: 51, defId: 't_atk', star: 1, r: 1, c: 2 },
      { uid: 52, defId: 't_hound', star: 1, r: 1, c: 3 },
    ];
    const gold = g.s.gold;
    g.sell(50);
    expect(g.s.gold).toBe(gold + 2 + 2); // 触发 2 金 + 卖价（3 × 60% ≈ 2）
    expect(g.s.board.find((u) => u.uid === 51)!.perm?.attack).toBe(2);
    g.runTriggers(g.s.board.find((u) => u.uid === 52)!, 'arenaWin');
    const b = new Battle(g.playerLoadout(), lo([]), 1);
    expect(b.unitByUid(0, 52)!.bonus.attack).toBe(5);
    expect(b.unitByUid(0, 51)!.bonus.attack).toBe(2);
  });

  it('升级后自选解锁格子', () => {
    const g = Game.newRun('keeper', 3);
    expect(g.cellCount).toBe(4);
    g.gainExp(3); // Lv2
    expect(g.s.pendingUnlocks).toBe(1);
    expect(g.unlockCell(0, 0)).toBe(true); // 角落也能选
    expect(g.unlockCell(0, 4)).toBe(false); // 没有剩余次数
    expect(g.unlocked.has(0)).toBe(true);
  });

  it('自定义种族：商店、初始伙伴、敌人都只出所选种族', () => {
    const g = Game.newRun('keeper', 5, { races: ['dragon', 'mech'] });
    const ok = (id: string) => ['dragon', 'mech', 'neutral'].includes(partnerDef(id).race);
    expect(g.allUnits().every((u) => ok(u.defId))).toBe(true);
    for (let i = 0; i < 20; i++) expect(g.genShop().filter((x) => x.type === 'partner').every((x) => ok(x.id))).toBe(true);
    const e = genEnemy(new Rng(1), 6, 'arena', undefined, g.pool);
    expect(e.loadout.board.every((u) => ok(u.defId))).toBe(true);
  });

  it('难度越高，敌人格子和血量越多', () => {
    const n = genEnemy(new Rng(2), 5, 'arena', CONFIG.difficulty.normal);
    const h = genEnemy(new Rng(2), 5, 'arena', CONFIG.difficulty.nightmare);
    const cells = (b: Placed[]) => b.reduce((s, u) => s + cellsAt(partnerDef(u.defId), 0, 0).length, 0);
    expect(cells(h.loadout.board)).toBeGreaterThan(cells(n.loadout.board));
    expect(h.loadout.maxHp).toBeGreaterThan(n.loadout.maxHp);
  });

  it('后期商店会出售 ★2', () => {
    const g = Game.newRun('keeper', 9);
    g.s.segment = 6;
    let star2 = 0;
    for (let i = 0; i < 60; i++) star2 += g.genShop().filter((x) => x.star === 2 || x.star === 3).length;
    expect(star2).toBeGreaterThan(0);
  });

  it('品质合成：2 个普通 → 精良，2 个精良 → 史诗（内部 star 1/2/3）', () => {
    const g = Game.newRun('keeper', 3);
    g.s.board = []; g.s.bench = [];
    g.acquire('toad');
    g.acquire('toad');
    expect(g.allUnits().length).toBe(1);
    expect(g.allUnits()[0].star).toBe(2);
    g.acquire('toad');
    expect(g.allUnits().map((u) => u.star).sort()).toEqual([1, 2]);
    g.acquire('toad');
    // 精良 → 史诗要升华石：没有石头时两个精良都留着
    expect(g.allUnits().map((u) => u.star)).toEqual([2, 2]);
    expect(g.ascendable()).toEqual(['toad']);
    expect(g.ascend('toad')).toBe(false);
    g.gainStones(1);
    expect(g.ascend('toad')).toBe(true);
    expect(g.allUnits().length).toBe(1);
    expect(g.allUnits()[0].star).toBe(3);
    expect(g.s.stones).toBe(0);
  });

  it('对战模式不需要升华石', () => {
    const g = Game.newRun('keeper', 3);
    g.s.freeAscend = true;
    g.s.board = []; g.s.bench = [];
    for (let i = 0; i < 4; i++) g.acquire('toad');
    expect(g.allUnits().map((u) => u.star)).toEqual([3]);
  });

  it('第 5 格时中间一列已全开，可以放竖排大型', () => {
    const unl = unlockedSet(5);
    expect(canPlace([], unl, 'ancient_tree', 0, 2)).toBe(true);
    expect(canPlace([], unl, 'moss_turtle', 1, 1)).toBe(true);
  });

  it('仓库是格子：放不下时进仓库，并能拖回阵上', () => {
    const g = Game.newRun('keeper', 3);
    g.s.board = []; g.s.bench = [];
    g.acquire('toad'); g.acquire('fire_fox'); g.acquire('mantis'); // 3 格占满
    g.acquire('moss_turtle'); // 大型·横 → 仓库
    expect(g.s.bench.length).toBe(1);
    expect(g.s.bench[0].r).toBeDefined();
    expect(g.benchUsed()).toBe(3);
    const turtle = g.s.bench[0].uid;
    const toad = g.s.board.find((u) => u.defId === 'toad')!.uid;
    expect(g.toBench(toad)).toBe(true);
    expect(g.toBench(g.s.board[0].uid)).toBe(true);
    expect(g.toBench(g.s.board[0].uid)).toBe(true);
    expect(g.moveUnit(turtle, 1, 1, 'board')).toBe(true);
    expect(g.s.board.map((u) => u.defId)).toEqual(['moss_turtle']);
  });

  it('阵上与仓库之间交换', () => {
    const g = Game.newRun('keeper', 3);
    g.s.board = [{ uid: 50, defId: 'toad', star: 1, r: 1, c: 1 }];
    g.s.bench = [{ uid: 51, defId: 'fire_fox', star: 1, r: 0, c: 0 }];
    expect(g.moveUnit(51, 1, 1, 'board')).toBe(true);
    expect(g.s.board.map((u) => u.uid)).toEqual([51]);
    expect(g.s.bench.map((u) => [u.uid, u.r, u.c])).toEqual([[50, 0, 0]]);
  });

  it('旧存档的仓库会自动排到格子里', () => {
    const g0 = Game.newRun('keeper', 3);
    const st = g0.toJSON();
    st.bench = [{ uid: 77, defId: 'toad', star: 1 } as never];
    const g = new Game(st);
    expect(g.s.bench[0].r).toBe(0);
  });

  it('中型拖到两个小型上：两个小型整体挪到中型原来的位置', () => {
    const g = Game.newRun('keeper', 3);
    g.s.board = [
      { uid: 60, defId: 'iron_wolf', star: 1, r: 1, c: 1 }, // 占 (1,1)(1,2)
      { uid: 61, defId: 'toad', star: 1, r: 1, c: 3 },
    ];
    g.s.cells = [...unlockedSet(7)];
    // 把小型放到 (0,2)，狼拖到 (1,2)-(1,3)：盖住蟾蜍
    expect(g.moveUnit(60, 1, 2)).toBe(true);
    expect(g.s.board.find((u) => u.uid === 60)).toMatchObject({ r: 1, c: 2 });
    expect(g.s.board.find((u) => u.uid === 61)).toMatchObject({ r: 1, c: 1 });
  });

  it('中型拖到两个小型上（完全覆盖）', () => {
    const g = Game.newRun('keeper', 3);
    g.s.cells = [...unlockedSet(15)];
    g.s.board = [
      { uid: 70, defId: 'iron_wolf', star: 1, r: 0, c: 0 },
      { uid: 71, defId: 'toad', star: 1, r: 1, c: 0 },
      { uid: 72, defId: 'mantis', star: 1, r: 1, c: 1 },
    ];
    expect(g.moveUnit(70, 1, 0)).toBe(true);
    expect(g.s.board.find((u) => u.uid === 70)).toMatchObject({ r: 1, c: 0 });
    expect(g.s.board.find((u) => u.uid === 71)).toMatchObject({ r: 0, c: 0 });
    expect(g.s.board.find((u) => u.uid === 72)).toMatchObject({ r: 0, c: 1 });
  });

  it('换位放不下时不改动任何东西', () => {
    const g = Game.newRun('keeper', 3);
    g.s.cells = [...unlockedSet(3)]; // 只有中排 (1,1)(1,2)(1,3)
    g.s.board = [
      { uid: 80, defId: 'iron_wolf', star: 1, r: 1, c: 1 },
      { uid: 81, defId: 'toad', star: 1, r: 1, c: 3 },
    ];
    g.s.bench = [];
    for (let i = 0; i < 15; i++) g.s.bench.push({ uid: 200 + i, defId: 'mantis', star: 1, r: Math.floor(i / 5), c: i % 5 });
    const before = JSON.stringify([g.s.board, g.s.bench]);
    // 蟾蜍拖到 (1,2)：狼被挤开，但阵上没有两格连续空位、仓库也满 → 失败且不改动
    expect(g.moveUnit(81, 1, 2)).toBe(false);
    expect(JSON.stringify([g.s.board, g.s.bench])).toBe(before);
  });

  it('交换位置', () => {
    const g = Game.newRun('keeper', 3);
    g.s.board = [
      { uid: 50, defId: 'toad', star: 1, r: 1, c: 1 },
      { uid: 51, defId: 'fire_fox', star: 1, r: 1, c: 2 },
    ];
    expect(g.moveUnit(50, 1, 2)).toBe(true);
    expect(g.s.board.find((u) => u.uid === 50)!.c).toBe(2);
    expect(g.s.board.find((u) => u.uid === 51)!.c).toBe(1);
  });

  it('自动跑完整局不崩溃', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const g = Game.newRun(["keeper", "tamer", "alchemist", "machinist"][seed % 4], seed, { oldFlow: true });
      let guard = 0;
      while (g.s.phase.kind !== 'over' && guard++ < 400) {
        g.autoUnlock();
        const ph = g.s.phase;
        if (ph.kind === 'map') g.chooseNode(g.s.options[0]);
        else if (ph.kind === 'battle') {
          const b = new Battle(g.playerLoadout(), ph.enemy, ph.seed);
          g.finishBattle(b.runToEnd() === 0);
        } else if (ph.kind === 'reward') {
          if (ph.capture[0]) g.takeCapture(ph.capture[0]);
          if (ph.relics[0]) g.takeRelic(ph.relics[0]);
          g.cancelRelic();
          g.advance();
        } else if (ph.kind === 'shop') { g.buy(0); g.s.pendingEnchant = undefined; g.advance(); }
        else if (ph.kind === 'event') { g.resolveEvent('leave'); g.s.pendingEnchant = undefined; g.advance(); }
        else if (ph.kind === 'training') { g.trainExp(); g.advance(); }
        else if (ph.kind === 'treasure') { g.takeRelic(ph.relics[0]); g.cancelRelic(); g.advance(); }
      }
      expect(g.s.phase.kind).toBe('over');
      JSON.stringify(g.toJSON());
    }
  });
});

describe('故事模式', () => {
  it('开场剧情 → 路线 → 首领战（失败可重试）→ 章节结尾 → 下一章；最终首领胜利通关', () => {
    const g = Game.newRun('keeper', 42, { mode: 'story', oldFlow: true });
    expect(g.s.phase.kind).toBe('story');
    g.continueStory();
    expect(g.s.phase.kind).toBe('map');
    expect(g.steps).toBe(3);
    // 跳到第 1 章最后一段的终点
    g.s.segment = 2; g.s.step = 3; g.genOptions();
    expect(g.s.options).toEqual(['boss']);
    g.chooseNode('boss');
    expect(g.s.phase.kind).toBe('story');
    g.continueStory();
    const ph = g.s.phase;
    expect(ph.kind).toBe('battle');
    if (ph.kind === 'battle') {
      expect(ph.enemy.name).toBe('灰鬃狼王');
      // 首领每次随机用一套招牌阵容，三套里总有一个 ★2 主力
      expect(ph.enemy.board.some((u) => (u.defId === 'iron_wolf' || u.defId === 'rage_boar') && u.star === 2)).toBe(true);
    }
    g.s.confidence = 3;
    g.finishBattle(false);
    g.advance();
    // 输给首领：先整顿两步（不出精英、至少有一个能发育的地方），再回来挑战
    expect(g.s.phase.kind).toBe('map');
    expect(g.s.options).not.toContain('boss');
    expect(g.s.options).not.toContain('elite');
    expect(g.s.options.some((t) => ['shop', 'training', 'enchanter', 'treasure'].includes(t))).toBe(true);
    for (let i = 0; i < 2; i++) {
      g.s.phase = { kind: 'map' };
      g.advance();
    }
    expect(g.s.options).toEqual(['boss']);
    expect(g.s.segment).toBe(2);
    expect(g.s.bossLosses).toBe(1);
    g.chooseNode('boss'); g.continueStory();
    g.finishBattle(true);
    g.advance();
    const st = g.s.phase;
    expect(st.kind).toBe('story');
    if (st.kind === 'story') expect(st.scenes).toEqual(['ch1:outro', 'ch2:intro']);
    expect(g.s.segment).toBe(3);
    expect(g.s.confidence).toBe(3); // 3 - 1 + 1
    g.continueStory(); g.continueStory();
    expect(g.s.phase.kind).toBe('map');
    // 最终章
    g.s.segment = 14; g.s.step = 3; g.genOptions();
    g.chooseNode('boss'); g.continueStory();
    g.finishBattle(true);
    g.advance();
    g.continueStory();
    expect(g.s.phase).toEqual({ kind: 'over', won: true });
  });

  it('经典模式每段 4 步后是擂台', () => {
    const g = Game.newRun('keeper', 7, { oldFlow: true });
    expect(g.steps).toBe(4);
    g.s.step = 4; g.genOptions();
    expect(g.s.options).toEqual(['arena']);
  });
});

describe('附魔分级 / 药剂 / 神秘附魔', () => {
  it('附魔档次越高效果越强，合成保留高档附魔', () => {
    const run = (lv: 1 | 2 | 3) => {
      const mine: Placed[] = [{ uid: 1, defId: 't_atk', star: 1, r: 1, c: 2, enchant: 'shield', enchantLv: lv }];
      const b = new Battle(lo(mine, [], 5000), lo([], [], 5000), 3);
      while (b.t < 10) b.step();
      return b.heroes[0].shield;
    };
    expect(run(1)).toBeLessThan(run(3));
    expect(run(2)).toBeGreaterThanOrEqual(run(1));
    const g = Game.newRun('keeper', 5);
    for (const u of [...g.allUnits()]) g.removeUnit(u.uid);
    g.acquire('mantis');
    const [a] = g.allUnits();
    a.enchant = 'burn'; a.enchantLv = 1;
    // 新的一张带高档剧毒附魔，和已有的合成
    (g as unknown as { mergeInto(n: unknown, s: unknown[]): void }).mergeInto({ uid: 998, defId: 'mantis', star: 1, enchant: 'poison', enchantLv: 3 }, [a]);
    const m = g.allUnits().find((u) => u.defId === 'mantis')!;
    expect(m.star).toBe(2);
    // 只有 1 个附魔位：合成保留档次最高的
    expect(m.enchants!.map((e) => [e.k, e.lv])).toEqual([['poison', 3]]);
  });

  it('每个伙伴 1 个附魔位：新附魔直接覆盖；品质随机；按难度限购', () => {
    const g = Game.newRun('keeper', 21);
    const u = g.s.board[0];
    const give = (k: 'poison' | 'burn' | 'freeze', lv: 1 | 2 | 3) => { g.s.pendingEnchant = k; g.s.pendingEnchantLv = lv; };
    give('poison', 1);
    expect(g.applyEnchant(u.uid)).toBe('ok');
    const q = u.enchants![0].q!;
    expect(q).toBeGreaterThanOrEqual(0);
    expect(q).toBeLessThanOrEqual(1);
    give('burn', 3);
    expect(g.applyEnchant(u.uid)).toBe('ok');
    expect(u.enchants!.map((e) => [e.k, e.lv])).toEqual([['burn', 3]]);
    u.star = 3;
    give('freeze', 2);
    expect(g.applyEnchant(u.uid)).toBe('ok');
    expect(u.enchants!.length).toBe(1);
    // 限购：普通难度每次最多 3 个附魔
    g.s.gold = 999;
    g.s.pendingEnchant = undefined;
    g.s.phase = { kind: 'shop', items: [0, 1, 2, 3].map(() => ({ type: 'mystery' as const, id: 'mystery', price: 1 })), refreshes: 0 };
    const res = [0, 1, 2, 3].map((i) => { const r = g.buy(i); g.s.pendingEnchant = undefined; return r; });
    expect(res).toEqual(['ok', 'ok', 'ok', 'limit']);
  });

  it('生命药剂永久加血并涨价；神秘附魔给出随机附魔；附魔工坊', () => {
    const g = Game.newRun('keeper', 9);
    g.s.gold = 100;
    const hp0 = g.maxHp;
    g.s.phase = { kind: 'shop', items: [{ type: 'potion', id: 'potion', price: 4 }, { type: 'mystery', id: 'mystery', price: 5 }], refreshes: 0 };
    expect(g.buy(0)).toBe('ok');
    expect(g.maxHp).toBe(hp0 + CONFIG.potionHp);
    expect(g.buy(1)).toBe('ok');
    expect(g.s.pendingEnchant).toBeTruthy();
    expect([1, 2, 3]).toContain(g.s.pendingEnchantLv);
    const uid = g.s.board[0].uid;
    expect(g.applyEnchant(uid)).toBe('ok');
    expect(g.s.board[0].enchants?.length).toBe(1);
    const items = g.genEnchanter();
    expect(items.filter((i) => i.type === 'mystery' && i.repeat).length).toBe(1); // 只有一种附魔
    expect(items.find((i) => i.type === 'potion')!.price).toBe(CONFIG.potionPrice + CONFIG.potionStep);
    // 工坊的随机附魔可以反复买，越买越贵
    g.s.phase = { kind: 'shop', items, refreshes: 0, variant: 'enchanter' };
    g.s.pendingEnchant = undefined;
    const p0 = items[0].price;
    expect(g.buy(0)).toBe('ok');
    g.s.pendingEnchant = undefined;
    expect(items[0].sold).toBeFalsy();
    expect(items[0].price).toBe(p0 + 2);
  });
});

describe('冠军阵容', () => {
  it('阵容码可往返编码，伙伴不存在时拒绝', async () => {
    const { encodeChampion, decodeChampion } = await import('../src/core/champion');
    const g = Game.newRun('tamer', 11);
    const c = g.championSnapshot();
    const code = encodeChampion(c);
    expect(code.startsWith('HDQX1:')).toBe(true);
    const back = decodeChampion('  ' + code + '\n')!;
    expect(back.heroId).toBe('tamer');
    expect(back.board.length).toBe(c.board.length);
    const bad = encodeChampion({ ...c, board: [{ uid: 1, defId: 'no_such', star: 1, r: 0, c: 0 }] });
    expect(decodeChampion(bad)).toBeNull();
    expect(decodeChampion('garbage')).toBeNull();
  });

  it('经典模式第 7 座奖杯的擂台对阵冠军，赢了记录', async () => {
    const { BUILTIN_CHAMPIONS } = await import('../src/data/champions');
    expect(BUILTIN_CHAMPIONS.length).toBeGreaterThan(0);
    const g = Game.newRun('keeper', 3, { championFight: true, oldFlow: true });
    g.s.trophies = 6; g.s.step = g.steps; g.genOptions();
    g.chooseNode('arena', [], BUILTIN_CHAMPIONS);
    const ph = g.s.phase;
    expect(ph.kind === 'battle' && ph.champion).toBe(true);
    g.finishBattle(true);
    expect(g.s.championBeaten).toBe(true);
    const off = Game.newRun('keeper', 3, { championFight: false, oldFlow: true });
    off.s.trophies = 6; off.s.step = off.steps; off.genOptions();
    off.chooseNode('arena', [], BUILTIN_CHAMPIONS);
    expect(off.s.phase.kind === 'battle' && !off.s.phase.champion).toBe(true);
  });

  it('成就检查', async () => {
    const { checkAchievements } = await import('../src/data/achievements');
    const g = Game.newRun('keeper', 3);
    const got = checkAchievements({ g, won: true }, []).map((a) => a.id);
    expect(got).toContain('first_win');
    expect(got).toContain('hero_keeper');
    expect(got).not.toContain('story_clear');
    expect(checkAchievements({ g, won: true }, got).length).toBe(0);
  });
});

describe('数值调整', () => {
  it('套用和重置：伙伴数值、经济、附魔', async () => {
    const { applyTuning, setPath } = await import('../src/core/tuning');
    const { ENCHANT_CFG } = await import('../src/core/enchant');
    const before = partnerDef('mantis').actions[0].value;
    const t = { partners: { mantis: { values: [before + 50], cd: 9 } } } as Parameters<typeof applyTuning>[0] & object;
    setPath(t, 'config.startGold', 42);
    setPath(t, 'enchant.price.1', 2);
    applyTuning(t);
    expect(partnerDef('mantis').actions[0].value).toBe(before + 50);
    expect(partnerDef('mantis').cd).toBe(9);
    expect(CONFIG.startGold).toBe(42);
    expect(ENCHANT_CFG.price[1]).toBe(2);
    applyTuning(JSON.parse(JSON.stringify(t)));
    expect(CONFIG.startGold).toBe(42);
    applyTuning({});
    expect(partnerDef('mantis').actions[0].value).toBe(before);
    expect(CONFIG.startGold).toBe(12);
    expect(ENCHANT_CFG.price[1]).toBe(4);
  });
});

describe('秘宝升级 / 背包道具', () => {
  it('再次获得同一秘宝升级，效果按等级放大；精炼石升级', () => {
    const g = Game.newRun('keeper', 31);
    expect(g.addRelic('whetstone')).toBe('ok');
    expect(g.relicEffect('whetstone').attackPct).toBe(15);
    expect(g.addRelic('whetstone')).toBe('up');
    expect(g.relicEffect('whetstone').attackPct).toBe(22.5);
    g.s.items = ['refine'];
    g.s.phase = { kind: 'map' };
    expect(g.useItem(0, 'whetstone')).toContain('Lv3');
    expect(g.relicEffect('whetstone').attackPct).toBe(30);
    expect(g.addRelic('whetstone')).toBe('max');
  });

  it('强化石、护盾卷轴、烟雾弹', () => {
    const g = Game.newRun('keeper', 32);
    g.s.phase = { kind: 'map' };
    g.s.items = ['whet', 'armor_scroll', 'smoke'];
    const u = g.s.board[0];
    expect(g.useItem(0, u.uid)).toBeTruthy();
    expect(Object.values(u.perm ?? {})[0]).toBeGreaterThanOrEqual(2);
    expect(g.useItem(0)).toContain('60');
    expect(g.s.nextFx?.startShield).toBe(60);
    expect(g.useItem(0)).toBeTruthy();
    g.s.options = ['wild'];
    const gold = g.s.gold;
    g.chooseNode('wild');
    expect(g.s.phase.kind).toBe('reward');
    expect(g.s.gold).toBeGreaterThan(gold);
    expect(g.s.items).toEqual([]);
  });
});

describe('开局祝福', () => {
  it('祝福在开局生效', () => {
    const a = Game.newRun('keeper', 41);
    const b = Game.newRun('keeper', 41, { blessing: 'gold' });
    expect(b.priceOf({ type: 'partner', id: 'toad', price: 10 })).toBe(9);
    const c = Game.newRun('keeper', 41, { blessing: 'conf' });
    expect(c.maxConf).toBe(a.maxConf + 1);
    expect(c.s.confidence).toBe(a.s.confidence + 1);
    const d = Game.newRun('keeper', 41, { blessing: 'whet' });
    expect(d.s.stones).toBe(2);
    const e = Game.newRun('keeper', 41, { blessing: 'hellfire' });
    expect(e.playerLoadout().effects.some((x) => x.allPct === 10)).toBe(true);
    const f = Game.newRun('keeper', 41, { blessing: 'scout' });
    expect(f.relicSlots).toBe(a.relicSlots + 1);
    const h = Game.newRun('keeper', 41, { blessing: 'star' });
    expect(h.allUnits().some((u) => u.defId && h.allUnits().length > a.allUnits().length)).toBe(true);
  });

  describe('v1.15 抗性 / 重伤 / 韧性', () => {
    it('燃烧不能暴击，剧毒暴击层数翻倍', () => {
      const b = new Battle(lo([{ uid: 1, defId: 't_burncrit', star: 1, r: 0, c: 0 }]), empty, 1);
      while (b.t < 5.01) b.step();
      expect((b.events.find((e) => e.type === 'apply' && e.kind === 'burn') as { amount?: number } | undefined)?.amount).toBe(6);
      const c = new Battle(lo([{ uid: 1, defId: 't_crit', star: 1, r: 0, c: 0 }], [{ critEvery: 1 }]), empty, 1);
      while (c.t < 5.01) c.step();
      expect((c.events.find((e) => e.type === 'apply' && e.kind === 'poison') as { amount?: number } | undefined)?.amount).toBe(4);
    });
    it('暴击率上限：攻击伙伴 75%，其他 40%', () => {
      const b = new Battle(lo([{ uid: 1, defId: 't_crit', star: 1, r: 0, c: 0 }, { uid: 2, defId: 't_atk', star: 1, r: 0, c: 2 }]), empty, 1);
      expect(b.critCapOf(b.unitByUid(0, 1)!)).toBe(CRIT_CAP_OTHER);
      expect(b.critCapOf(b.unitByUid(0, 2)!)).toBe(CRIT_CAP_ATTACK);
    });
    it('恢复每跳减 1 层剧毒', () => {
      const b = new Battle(lo([{ uid: 1, defId: 't_regen', star: 1, r: 0, c: 0 }]), empty, 1);
      b.heroes[0].poison = 10;
      while (b.t < 2.01) b.step();
      expect(b.heroes[0].poison).toBeLessThan(10);
    });
    it('抗毒累加到主角，按百分比减剧毒伤害，上限 60%', () => {
      const one = new Battle(lo([{ uid: 1, defId: 't_respoison', star: 1, r: 0, c: 0 }]), empty, 1);
      expect(one.resistOf(0, 'poison')).toBe(30);
      const three = new Battle(lo([0, 1, 2].map((c) => ({ uid: 1 + c, defId: 't_respoison', star: 1 as const, r: 0, c }))), empty, 1);
      expect(three.resistOf(0, 'poison')).toBe(60);
      const hp0 = one.heroes[0].hp;
      one.heroes[0].poison = 10;
      while (one.t < 1.01) one.step();
      expect(hp0 - one.heroes[0].hp).toBe(7);
    });
    it('暴击附带重伤，减少对方治疗', () => {
      const b = new Battle(lo([{ uid: 1, defId: 't_grievous', star: 1, r: 0, c: 0 }]), lo([{ uid: 9, defId: 't_heal', star: 1, r: 0, c: 0 }], [], 500), 1);
      b.heroes[1].hp = 100;
      while (b.t < 5.01) b.step();
      expect(b.heroes[1].grievous).toBe(40);
      const heal = b.events.filter((e) => e.type === 'heal' && e.side === 1).pop() as { amount?: number } | undefined;
      expect(heal?.amount).toBeLessThan(10);
    });
    it('韧性：同一个伙伴连续被控，时间变短', () => {
      const b = new Battle(lo([{ uid: 1, defId: 't_freeze', star: 1, r: 0, c: 0 }]), lo([{ uid: 9, defId: 't_atk', star: 1, r: 0, c: 0 }]), 1);
      while (b.t < 5.9) b.step();
      b.units[1][0].tenacity = 41; // 刚被控过：韧性约 40 → 控制时间 -40%
      while (b.t < 6.01) b.step();
      const e = b.events.find((x) => x.type === 'unitFx' && x.kind === 'freeze');
      expect(e && e.type === 'unitFx' ? e.secs : 0).toBeCloseTo(1.2, 1);
      expect(b.units[1][0].tenacity).toBeGreaterThan(40);
    });
  });
});
