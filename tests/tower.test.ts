import { describe, expect, it } from 'vitest';
import { Game, sellPrice } from '../src/core/run';
import { botStep } from '../src/core/bot';

describe('tower mode', () => {
  it('no stars in tower: 2 same name + quality merge into the next quality; different quality does not', () => {
    const g = Game.newRun('keeper', 41, { mode: 'tower' });
    g.s.board = []; g.s.bench = [];
    g.acquire('mantis', 1, { qual: 2, affixes: [{ k: 'power', v: 15 }, { k: 'crit', v: 12 }] });
    g.acquire('mantis', 1, { qual: 1, affixes: [{ k: 'haste', v: 7 }] });
    expect(g.allUnits().length).toBe(2); // 品质不同不合成
    g.acquire('mantis', 1, { qual: 2, affixes: [{ k: 'power', v: 20 }, { k: 'crit', v: 18 }] });
    const units = g.allUnits();
    expect(units.length).toBe(2);
    expect(units.every((u) => u.star === 1)).toBe(true);
    const merged = units.find((u) => u.qual === 3)!;
    // 保留更好的一组（不低于 20 / 18），再多一条词条
    expect(merged.affixes!.length).toBe(3);
    expect(merged.affixes!.find((a) => a.k === 'power')!.v).toBeGreaterThanOrEqual(20);
    expect(sellPrice(merged)).toBeGreaterThan(sellPrice(units.find((u) => u.qual === 1)!));
    // 带星的奖励在塔里换算成品质
    g.acquire('toad', 2);
    expect(g.allUnits().find((u) => u.defId === 'toad')!.qual).toBe(1);
  });

  it('shop items carry quality and affixes; prices rise with floor', () => {
    const g = Game.newRun('keeper', 42, { mode: 'tower' });
    const p0 = g.genShop().filter((x) => x.type === 'partner');
    expect(p0.every((x) => x.qual !== undefined && (x.affixes ?? []).length === x.qual)).toBe(true);
    g.s.segment = 10;
    let hi = 0;
    for (let i = 0; i < 30; i++) hi += g.genShop().filter((x) => x.type === 'partner' && (x.qual ?? 0) >= 2).length;
    g.s.segment = 0;
    let lo = 0;
    for (let i = 0; i < 30; i++) lo += g.genShop().filter((x) => x.type === 'partner' && (x.qual ?? 0) >= 2).length;
    expect(hi).toBeGreaterThan(lo);
  });

  it('forge upgrades quality and adds an affix', () => {
    const g = Game.newRun('keeper', 43, { mode: 'tower' });
    g.s.gold = 500;
    g.s.phase = { kind: 'forge', uses: 0 };
    const u = g.s.board[0];
    expect(u.qual).toBe(0);
    g.forge('upgrade', u.uid);
    expect(u.qual).toBe(1);
    expect(u.affixes!.length).toBe(1);
    // 每次工坊只能升一次品质
    expect(g.forge('upgrade', u.uid)).toContain('升过一次');
    g.s.phase = { kind: 'forge', uses: 0 };
    g.forge('upgrade', u.uid);
    expect(u.affixes!.length).toBe(2);
    // 工坊最多升到史诗
    g.s.phase = { kind: 'forge', uses: 0 };
    expect(g.forge('upgrade', u.uid)).toContain('最多升到史诗');
    const before = JSON.stringify(u.affixes);
    g.forge('reset', u.uid);
    expect(u.affixes!.length).toBe(2);
    expect(JSON.stringify(u.affixes)).not.toBe(before);
  });

  it('a bot can climb several floors; game ends with a floor record', () => {
    const g = Game.newRun('tamer', 44, { mode: 'tower', difficulty: 'normal' });
    for (let k = 0; k < 3000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
    expect(g.s.phase.kind).toBe('over');
    expect(g.s.trophies).toBeGreaterThan(1);
  });
});

describe('tower growth', () => {
  it('units gain xp and levels from battles; levels boost effect values', async () => {
    const { Battle } = await import('../src/core/battle');
    const g = Game.newRun('keeper', 51, { mode: 'tower' });
    const u = g.s.board[0];
    const ups = g.grantUnitXp(10); // Lv1 → 2 需 4，Lv2 → 3 需 6
    expect(u.lv).toBe(3);
    expect(ups.length).toBe(g.s.board.length);
    const lo = (lv: number) => ({ name: 'x', icon: '', maxHp: 999, effects: [], relicIds: [], board: [{ uid: 1, defId: 'mantis', star: 1 as const, r: 0, c: 0, lv }] });
    const v1 = new Battle(lo(1), lo(1), 1);
    const v5 = new Battle(lo(5), lo(1), 1);
    expect(v5.valueOf(v5.units[0][0], v5.units[0][0].actions[0])).toBeGreaterThan(v1.valueOf(v1.units[0][0], v1.units[0][0].actions[0]));
  });

  it('inherit scroll moves level; forge move transfers quality + affixes', () => {
    const g = Game.newRun('keeper', 52, { mode: 'tower' });
    const [a, b] = g.s.board;
    a.lv = 6; a.xp = 2; a.qual = 3; a.affixes = [{ k: 'power', v: 25 }, { k: 'crit', v: 20 }, { k: 'guard', v: 50 }];
    g.s.items = ['inherit'];
    g.useItem(0, a.uid, b.uid);
    expect(b.lv).toBe(6);
    expect(a.lv).toBe(1);
    g.s.gold = 99;
    g.s.phase = { kind: 'forge', uses: 0 };
    g.forgeMove(a.uid, b.uid);
    expect(b.qual).toBe(3);
    expect(b.affixes!.length).toBe(3);
    expect(a.qual).toBe(0);
  });

  it('floor hub: fight as often as you like, boss whenever ready; win goes up, loss stays', async () => {
    const { Battle } = await import('../src/core/battle');
    const g = Game.newRun('keeper', 53, { mode: 'tower' });
    expect(g.s.options).toContain('arena');
    expect(g.s.options).toContain('wild');
    // 打两场野怪：本层被惊动
    for (let i = 0; i < 2; i++) {
      g.chooseNode('wild');
      const ph = g.s.phase as Extract<typeof g.s.phase, { kind: 'battle' }>;
      g.finishBattle(true);
      void ph;
      g.advance();
    }
    expect(g.s.floorFights).toBe(2);
    expect(g.floorAlert.power).toBeCloseTo(0.12);
    expect(g.floor).toBe(1);
    // 输给塔主：还在第 1 层
    g.chooseNode('arena');
    g.finishBattle(false);
    g.advance();
    expect(g.floor).toBe(1);
    expect(g.s.phase.kind).toBe('map');
    // 赢了塔主：上到第 2 层，惊动清零
    g.chooseNode('arena');
    g.finishBattle(true);
    g.advance();
    expect(g.floor).toBe(2);
    expect(g.s.floorFights).toBe(0);
    void Battle;
  });
});

describe('tower boss preview', () => {
  it('previewed boss is the one you fight, stays the same after a loss, odds are computed', () => {
    const g = Game.newRun('keeper', 71, { mode: 'tower' });
    const preview = JSON.stringify(g.towerBoss().loadout);
    const t0 = Date.now();
    const o = g.towerOdds();
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(o.win).toBeGreaterThanOrEqual(0);
    g.chooseNode('arena');
    const ph = g.s.phase as Extract<typeof g.s.phase, { kind: 'battle' }>;
    expect(JSON.stringify(ph.enemy)).toBe(preview);
    g.finishBattle(false);
    g.advance();
    expect(JSON.stringify(g.towerBoss().loadout)).toBe(preview);
    g.chooseNode('arena');
    g.finishBattle(true);
    g.advance();
    expect(g.floor).toBe(2);
    expect(JSON.stringify(g.towerBoss().loadout)).not.toBe(preview);
  });
});

describe('floor alert cap', () => {
  it('monsters never get stronger than the floor boss no matter how much you farm', async () => {
    const { FLOOR_ALERT_CAP } = await import('../src/core/run');
    const g = Game.newRun('keeper', 81, { mode: 'tower' });
    g.s.floorFights = 50;
    expect(g.floorAlert.power).toBe(FLOOR_ALERT_CAP);
    void FLOOR_ALERT_CAP;
    expect(g.floorAlert.capped).toBe(true);
    expect(g.floorAlert.gold).toBe(0.5);
    // 精英：本层基准 +0.1 + 上限，仍低于塔主的 +0.7
    expect(0.1 + FLOOR_ALERT_CAP).toBeLessThan(0.7);
  });
});

describe('tower partner replacement', () => {
  it('new partners join near team level; sold partners leave xp in the pool for the lowest-level partner', () => {
    const g = Game.newRun('keeper', 61, { mode: 'tower' });
    for (const u of g.s.board) { u.lv = 10; u.xp = 0; }
    g.acquire('toad', 1, { qual: 0, affixes: [] });
    const toad = g.allUnits().find((u) => u.defId === 'toad')!;
    expect(toad.lv).toBe(7);
    const victim = g.s.board[0];
    g.sell(victim.uid);
    expect(g.s.xpPool ?? 0).toBeGreaterThan(20);
    const low = [...g.s.board].sort((a, b) => (a.lv ?? 1) - (b.lv ?? 1))[0];
    const lv0 = low.lv ?? 1, pool0 = g.s.xpPool!;
    g.grantUnitXp(0);
    expect((g.s.xpPool ?? 0)).toBeLessThan(pool0);
    expect((low.lv ?? 1) * 100 + (low.xp ?? 0)).toBeGreaterThan(lv0 * 100);
  });
});
