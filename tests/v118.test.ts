import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import type { Loadout, Placed, RelicEffect } from '../src/core/types';
import { partnerDef } from '../src/data/partners';

const lo = (board: Placed[], effects: RelicEffect[] = [], maxHp = 2000): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [] });
const at = (uid: number, defId: string, r: number, c: number): Placed => ({ uid, defId, star: 1, r, c });
const unit = (b: Battle, uid: number) => b.units[0].find((u) => u.uid === uid)!;

describe('v1.18 攻击加成 / 穿甲 / 碎甲 / 剧毒辅助', () => {
  it('头狼：给所有攻击伙伴每下 +3，野兽再 +2；连击每下都加', () => {
    const b = new Battle(lo([at(1, 'alpha_wolf', 0, 0), at(2, 'mantis', 1, 2), at(3, 'ap_magazine', 2, 2)]), lo([]), 1);
    expect(partnerDef('mantis').actions[0].hits).toBe(2);
    expect(unit(b, 2).bonus.attack).toBe(5);
    expect(unit(b, 3).bonus.attack).toBe(3);
  });

  it('穿甲 N（v2.3）：对方有护甲时每下额外打碎 N 点护甲；碎甲 X%：打在护甲上 +X%；没有护甲都没用', () => {
    const hit = (fx: RelicEffect[], shield: number) => {
      const b = new Battle(lo([at(1, 'smith_apprentice', 0, 0)], fx), lo([], [], 2000), 1);
      b.heroes[1].shield = shield;
      while (b.t < 10.5 && !b.over) b.step();
      return { hp: 2000 - b.heroes[1].hp, shield: shield - b.heroes[1].shield };
    };
    expect(hit([], 9999)).toEqual({ hp: 0, shield: 4 });
    expect(hit([{ pierce: 4 }], 9999)).toEqual({ hp: 0, shield: 8 });
    expect(hit([{ shred: 100 }], 9999)).toEqual({ hp: 0, shield: 8 });
    expect(hit([{ pierce: 4, shred: 100 }], 0)).toEqual(hit([], 0));
    // 护甲只剩 3 点：先被碎掉，这一下全部打血
    expect(hit([{ pierce: 4 }], 3)).toEqual({ hp: 4, shield: 3 });
  });

  it('碎甲锤：相邻攻击伙伴打护甲 +50%', () => {
    const b = new Battle(lo([at(1, 'breaker', 0, 0), at(2, 'smith_apprentice', 0, 2)]), lo([]), 1);
    expect(unit(b, 2).bonus.shred).toBe(50);
  });

  it('蛊婆：剧毒伙伴每次多施加 1 层（自己也算）', () => {
    const b = new Battle(lo([at(1, 'gu_witch', 0, 0)]), lo([]), 1);
    expect(unit(b, 1).bonus.poison).toBe(1);
    while (b.t < 6.1) b.step();
    expect(b.heroes[1].poison).toBe(2);
  });

  it('新伙伴都有插画（借用退役伙伴的画）', async () => {
    const { IMAGES } = await import('../src/data/images');
    const { applyImageAliases } = await import('../src/data/imageAliases');
    applyImageAliases();
    for (const id of ['alpha_wolf', 'war_ape', 'ap_magazine', 'smith_apprentice', 'gu_witch', 'miasma_totem', 'oak_warden']) expect(IMAGES[id], id).toBeTruthy();
  });
});

describe('极速：剧毒发作加快有上限', () => {
  const iv = (board: Placed[], fx: RelicEffect[] = []) => new Battle(lo(board, fx), lo([]), 1).poisonIntervalOn(1);
  it('不同极速对应不同发作间隔，最快 0.7 秒', () => {
    expect(iv([])).toBe(1);
    expect(iv([], [{ poisonHaste: 25 }])).toBeCloseTo(0.8);
    expect(iv([at(1, 'venom_bat', 0, 0)])).toBeCloseTo(1 / 1.1);
    expect(iv([at(1, 'venom_bat', 0, 0), at(2, 'venom_bat', 0, 1), at(3, 'miasma_totem', 1, 0)], [{ poisonHaste: 25 }])).toBeCloseTo(1 / 1.43);
  });
  it('毒发技能再翻倍也不快过燃烧的 0.5 秒', () => {
    const b = new Battle(lo([], [{ poisonHaste: 43 }]), lo([]), 1);
    b.sk[0].plagueUntil = 99;
    expect(b.poisonIntervalOn(1)).toBe(0.5);
  });
});
