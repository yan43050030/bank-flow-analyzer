import { describe, expect, it } from 'vitest';
import { Game, sellPrice } from '../src/core/run';
import { botStep } from '../src/core/bot';

describe('tower mode', () => {
  it('2 same name + quality + star merge; different quality does not', () => {
    const g = Game.newRun('keeper', 41, { mode: 'tower' });
    g.s.board = []; g.s.bench = [];
    g.acquire('mantis', 1, { qual: 2, affixes: [{ k: 'power', v: 15 }, { k: 'crit', v: 12 }] });
    g.acquire('mantis', 1, { qual: 1, affixes: [{ k: 'haste', v: 7 }] });
    expect(g.allUnits().length).toBe(2); // 品质不同不合成
    g.acquire('mantis', 1, { qual: 2, affixes: [{ k: 'power', v: 20 }, { k: 'crit', v: 18 }] });
    const units = g.allUnits();
    expect(units.length).toBe(2);
    const merged = units.find((u) => u.star === 2)!;
    expect(merged.qual).toBe(2);
    // 保留更好的一组（20 / 18），再 +15%
    expect(merged.affixes!.find((a) => a.k === 'power')!.v).toBe(23);
    expect(sellPrice(merged)).toBeGreaterThan(sellPrice(units.find((u) => u.star === 1)!));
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
    g.forge('upgrade', u.uid);
    expect(u.affixes!.length).toBe(2);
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
