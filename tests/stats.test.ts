import { describe, expect, it } from 'vitest';
import { Battle, GAP_PCT, MIN_GAP } from '../src/core/battle';
import type { Loadout } from '../src/core/types';

const lo = (name: string, hp: number, ids: [string, number, number][], uid0 = 1, effects: Loadout['effects'] = []): Loadout => ({
  name, icon: '', maxHp: hp, effects, relicIds: [],
  board: ids.map(([id, r, c], i) => ({ uid: uid0 + i, defId: id, star: 2 as const, r, c })),
});

describe('battle stats', () => {
  it('burn / poison tick damage is credited to the partner that applied it; all damage is accounted for', () => {
    const me = lo('me', 5000, [['fire_fox', 1, 0], ['mantis', 1, 1]], 1, [{ startEnemyBurn: 10 }]);
    const foe = lo('foe', 4000, [['pebble_golem', 0, 0]], 500);
    const b = new Battle(me, foe, 7);
    for (let i = 0; i < 400; i++) b.step();
    const fox = b.roster[0].find((u) => u.def.id === 'fire_fox')!;
    const burnTaken = b.events.filter((e) => e.type === 'damage' && e.side === 1 && e.kind === 'burn').reduce((n, e) => n + (e as { amount: number }).amount, 0);
    expect(burnTaken).toBeGreaterThan(0);
    // 燃烧伤害按层数分给狐狸和主角（开局燃烧）
    expect(fox.dmg).toBeGreaterThan(0);
    expect(b.heroDmg[0]).toBeGreaterThan(0);
    const allDealt = b.events.filter((e) => e.type === 'damage' && e.side === 1 && e.kind !== 'fatigue').reduce((n, e) => n + (e as { amount: number }).amount, 0);
    const credited = b.roster[0].reduce((n, u) => n + u.dmg, 0) + b.heroDmg[0];
    expect(Math.abs(credited - allDealt)).toBeLessThan(2);
  });

  it('mutual haste chains cannot make a partner fire faster than the minimum gap', () => {
    // 三个装配工匠互相加速：以前会无限连锁
    const me = lo('me', 9000, [['assembler', 0, 0], ['assembler', 0, 1], ['assembler', 0, 2]]);
    const foe = lo('foe', 9000, [['pebble_golem', 0, 0]], 500);
    const b = new Battle(me, foe, 3);
    for (let i = 0; i < 200; i++) b.step(); // 10 秒
    for (const u of b.roster[0]) {
      const gap = Math.max(MIN_GAP, u.baseCd! * GAP_PCT);
      expect(u.activations).toBeLessThanOrEqual(Math.ceil(10 / gap) + 1);
    }
  });
});
