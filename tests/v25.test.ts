import { afterEach, describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { CONFIG } from '../src/core/config';
import { registerExtraDef } from '../src/data/partners';
import { describe as describeDef } from '../src/ui/describe';
import { partnerDef } from '../src/data/partners';
import { sanitizePartner } from '../src/core/mods';
import type { Loadout, PartnerDef, Placed } from '../src/core/types';
import './fixtures';

const lo = (board: Placed[], maxHp = 9999, effects = [] as Loadout['effects']): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [] });
const at = (defId: string, uid: number, r: number, c: number, star: 1 | 2 | 3 = 1): Placed => ({ uid, defId, star, r, c });
const run = (b: Battle, secs: number) => { while (b.t < secs && !b.over) b.step(); };
const def = (d: Partial<PartnerDef> & { id: string }): string => {
  registerExtraDef({ name: d.id, icon: 'x', art: 'mouse', race: 'neutral', size: 's', orient: 'h', tier: 1, actions: [], styles: ['attack'], ...d } as PartnerDef);
  return d.id;
};

describe('v2.5 新机制', () => {
  afterEach(() => { CONFIG.cushionK = 0; CONFIG.hitCapPct = 100; });

  it('撕裂：按敌方最大生命千分比造成伤害，单下最多 10%', () => {
    const id = def({ id: 'v25_rend', cd: 5, actions: [{ kind: 'rend', value: 20 }] });
    const b = new Battle(lo([at(id, 1, 0, 0)]), lo([], 5000), 1);
    run(b, 5.2);
    const ev = b.events.find((e) => e.type === 'damage' && e.side === 1) as { amount: number };
    expect(ev.amount).toBe(100); // 5000 × 2%
    const big = def({ id: 'v25_rend2', cd: 5, actions: [{ kind: 'rend', value: 500 }] });
    const b2 = new Battle(lo([at(big, 1, 0, 0)]), lo([], 5000), 1);
    run(b2, 5.2);
    expect((b2.events.find((e) => e.type === 'damage' && e.side === 1) as { amount: number }).amount).toBe(500);
  });

  it('其他伙伴暴击时：触发充能（冷却条前进）', () => {
    const critter = def({ id: 'v25_crit', cd: 3, crit: 100, critDmg: 0, actions: [{ kind: 'attack', value: 5 }] });
    const b = new Battle(lo([at(critter, 1, 0, 0), at('mantis', 2, 2, 4)]), lo([]), 1);
    run(b, 30);
    const fx = b.events.find((e) => e.type === 'unitFx' && e.kind === 'haste') as { target: number; from: number };
    expect(fx).toBeTruthy();
    expect(fx.target).toBe(2);
    expect(fx.from).toBe(2);
  });

  it('我方从别处获得护甲：每第 N 次触发（自己的护甲不算）', () => {
    const shielder = def({ id: 'v25_sh', cd: 2, actions: [{ kind: 'shield', value: 5 }] });
    const b = new Battle(lo([at(shielder, 1, 0, 0), at('hearth_keeper', 2, 2, 3)]), lo([]), 1);
    run(b, 8.05);
    const burns = b.events.filter((e) => e.type === 'apply' && e.kind === 'burn' && (e as { from: number }).from === 2);
    expect(burns.length).toBe(2); // 4 次护甲 → 第 2、4 次各点一次火
  });

  it('敌方伙伴每出手 N 次触发', () => {
    const foe = def({ id: 'v25_foe', cd: 2, actions: [{ kind: 'attack', value: 1 }] });
    const b = new Battle(lo([at('brood_mother', 1, 0, 0)]), lo([at(foe, 11, 0, 0)]), 1);
    run(b, 16.05);
    const extra = b.events.filter((e) => e.type === 'apply' && e.kind === 'poison' && (e as { amount: number }).amount === 2);
    expect(extra.length).toBe(2); // 敌人出手 8 次 → 每 4 次一下 → 2 次
  });

  it('阵容条件：独行 / 纯血 / 背水', () => {
    const solo = new Battle(lo([at('lone_knight', 1, 0, 0)]), lo([]), 1);
    expect(solo.units[0][0].bonus.atkPct).toBe(45);
    const duo = new Battle(lo([at('lone_knight', 1, 0, 0), at('mantis', 2, 2, 4)]), lo([]), 1);
    expect(duo.units[0][0].bonus.atkPct ?? 0).toBe(0);
    const pure = new Battle(lo([at('moon_cat', 1, 0, 0), at('wind_chime', 2, 2, 4)]), lo([]), 1);
    expect(pure.units[0][0].bonus.crit).toBe(40); // 自带 20 + 纯血 20
    const mixed = new Battle(lo([at('moon_cat', 1, 0, 0), at('mantis', 2, 2, 4)]), lo([]), 1);
    expect(mixed.units[0][0].bonus.crit).toBe(20);
    // 背水：生命过半时逆鳞龙崽不连发，低于一半时连发
    const full = new Battle(lo([at('rev_scale', 1, 0, 0)], 1000), lo([]), 1);
    run(full, 6.05);
    expect(full.events.filter((e) => e.type === 'damage' && e.side === 1).length).toBe(1);
    const low = new Battle(lo([at('rev_scale', 1, 0, 0)], 1000), lo([]), 1);
    low.heroes[0].hp = 400;
    run(low, 6.05);
    expect(low.events.filter((e) => e.type === 'damage' && e.side === 1).length).toBe(2);
  });

  it('单下封顶：一下最多打掉 20% 最大生命', () => {
    CONFIG.hitCapPct = 20;
    const big = def({ id: 'v25_big', cd: 2, actions: [{ kind: 'attack', value: 900 }] });
    const b = new Battle(lo([at(big, 1, 0, 0)]), lo([], 1000), 1);
    run(b, 6);
    expect((b.events.find((e) => e.type === 'damage' && e.side === 1) as { amount: number }).amount).toBe(200);
  });

  it('护体：生命低时双方开战多一截生命', () => {
    CONFIG.cushionK = 0.3;
    const b = new Battle(lo([], 500), lo([], 1500), 1);
    expect(b.heroes[0].maxHp).toBe(650);
    expect(b.heroes[1].maxHp).toBe(1500);
  });

  it('疲惫：40 秒后治疗逐秒变弱', () => {
    const healer = def({ id: 'v25_heal', cd: 2, actions: [{ kind: 'heal', value: 50 }] });
    const b = new Battle(lo([at(healer, 1, 0, 0)], 600), lo([], 99999), 1);
    b.heroes[0].hp = 1;
    run(b, 6);
    const early = (b.events.filter((e) => e.type === 'heal' && e.side === 0).pop() as { amount: number }).amount;
    run(b, 50.05);
    b.heroes[0].hp = 1;
    run(b, 56);
    const late = (b.events.filter((e) => e.type === 'heal' && e.side === 0 && !(e as { regen?: boolean }).regen).pop() as { amount: number }).amount;
    expect(late).toBeLessThan(early * 0.5);
  });

  it('描述与模组：新触发 / 条件 / 撕裂都有文字，乱填的条件被丢掉', () => {
    expect(describeDef(partnerDef('lone_knight'), 1).lines.join()).toContain('【独行】');
    expect(describeDef(partnerDef('ancient_jaw'), 1).lines.join()).toContain('撕裂');
    expect(describeDef(partnerDef('wick_mouse'), 1).lines.join()).toContain('敌方伙伴每出手 3 次');
    expect(describeDef(partnerDef('wick_mouse'), 1).lines.join()).toContain('⚡充能');
    const q = sanitizePartner({ id: 'mod_t', name: 'x', icon: 'x', art: 'x', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 5, actions: [{ kind: 'rend', value: 10 }], triggers: [{ on: 'allyCrit', cond: 'nope', actions: [{ kind: 'attack', value: 3 }] }, { on: 'shieldGained', cond: 'solo', nth: 2, actions: [{ kind: 'burn', value: 2 }] }] } as never)!;
    expect(q.actions[0].kind).toBe('rend');
    expect(q.triggers![0].cond).toBeUndefined();
    expect(q.triggers![1].cond).toBe('solo');
  });
});
