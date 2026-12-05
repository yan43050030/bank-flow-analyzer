import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import type { Loadout, Placed } from '../src/core/types';
import './fixtures';

const lo = (board: Placed[], maxHp = 9999, effects = [] as Loadout['effects']): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [] });
const at = (defId: string, uid: number, r: number, c: number, star: 1 | 2 | 3 = 1): Placed => ({ uid, defId, star, r, c });

describe('克制机制', () => {
  it('霜眸狙手专冻冷却最长的敌人', () => {
    const b = new Battle(lo([at('frost_sniper', 1, 1, 2)]), lo([at('toad', 11, 1, 0), at('ancient_tree', 12, 0, 2)]), 3);
    for (let i = 0; i < 400 && !b.events.some((e) => e.type === 'unitFx' && e.kind === 'freeze'); i++) b.step();
    const ev = b.events.find((e) => e.type === 'unitFx' && e.kind === 'freeze') as { target: number };
    expect(ev.target).toBe(12);
  });
  it('石肤卫士：每下先 -3 点，再 -9%', () => {
    const run = (withSkin: boolean) => {
      const b = new Battle(lo([at('iron_wolf', 1, 1, 0)]), lo(withSkin ? [at('stone_skin', 11, 2, 0)] : [], 9999), 5);
      for (let i = 0; i < 400 && !b.events.some((e) => e.type === 'damage' && e.side === 1 && e.kind === 'attack'); i++) b.step();
      return (b.events.find((e) => e.type === 'damage' && e.side === 1 && e.kind === 'attack') as { amount: number; blocked: number });
    };
    const a = run(false), c = run(true);
    expect(c.amount + c.blocked).toBe(Math.round((a.amount + a.blocked - 3) * 0.91));
  });
  it('碎甲锤打护甲翻倍', () => {
    const b = new Battle(lo([at('breaker', 1, 1, 0)]), lo([], 9999, [{ startShield: 200 }]), 7);
    for (let i = 0; i < 400 && !b.events.some((e) => e.type === 'damage' && e.side === 1); i++) b.step();
    // v2.5：碎甲锤一下 = 攻击 + 撕裂，两段都破甲翻倍
    const t0 = b.events.find((e) => e.type === 'damage' && e.side === 1)!.t;
    const blocked = b.events.filter((e) => e.type === 'damage' && e.side === 1 && e.t === t0).reduce((s, e) => s + ((e as { blocked: number }).blocked ?? 0), 0);
    expect(b.heroes[1].shield).toBe(200 - blocked * 2);
  });
});
