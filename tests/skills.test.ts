import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import type { Loadout, Placed, RelicEffect } from '../src/core/types';
import { Game } from '../src/core/run';
import { SK, SKILL_CHARGE_T } from '../src/data/skills';
import './fixtures';

const lo = (board: Placed[], effects: RelicEffect[] = [], maxHp = 400, extra: Partial<Loadout> = {}): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [], ...extra });
const atk = (uid: number, c = 1): Placed => ({ uid, defId: 't_atk', star: 1, r: 1, c });

describe('战斗技能', () => {
  it('开场 1 个技能点，第 12 秒再攒 1 个，只攒一次', () => {
    const b = new Battle(lo([atk(1)], [], 400, { skills: [{ id: 'sig_keeper', lv: 1 }] }), lo([atk(2)]), 1);
    expect(b.sk[0].pts).toBe(1);
    expect(b.cast('sig_keeper')).toBe(true);
    expect(b.cast('sig_keeper')).toBe(false);
    while (b.t < SKILL_CHARGE_T + 0.1) b.step();
    expect(b.sk[0].pts).toBe(1);
    while (b.t < 40 && !b.over) b.step();
    expect(b.sk[0].pts).toBe(1);
  });

  it('秘宝可以多攒一个技能点', () => {
    const b = new Battle(lo([atk(1)], [{ skillPts: 1 }], 400, { skills: [{ id: 'sig_keeper', lv: 1 }] }), lo([atk(2)], [], 4000), 1);
    while (b.t < SKILL_CHARGE_T * 2 + 0.1) b.step();
    expect(b.sk[0].pts).toBe(3);
  });

  it('护甲技能按最大生命和主角等级成长', () => {
    const b = new Battle(lo([], [], 500, { skills: [{ id: 'sig_keeper', lv: 10 }] }), lo([]), 1);
    b.cast('sig_keeper');
    expect(b.heroes[0].shield).toBe(Math.round((500 * SK.keeperShieldPct(10)) / 100));
  });

  it('手动施放记录：重算时在同一时刻施放，结果完全一样', () => {
    const me = lo([atk(1), { uid: 3, defId: 't_poison', star: 1, r: 1, c: 2 }], [], 300, { skills: [{ id: 'sig_alch', lv: 5 }, { id: 'war', lv: 5 }] });
    const foe = lo([atk(2), atk(4, 2)], [], 300);
    const live = new Battle(me, foe, 42);
    while (live.t < 3.2) live.step();
    expect(live.cast('sig_alch')).toBe(true);
    while (live.t < 14) live.step();
    expect(live.cast('war')).toBe(true);
    live.runToEnd();
    expect(me.casts).toEqual([{ t: 3.2, id: 'sig_alch' }, { t: 14, id: 'war' }]);
    const again = new Battle(JSON.parse(JSON.stringify(me)), foe, 42);
    again.runToEnd();
    expect(again.winner).toBe(live.winner);
    expect(again.t).toBe(live.t);
    expect(again.heroes.map((h) => h.hp)).toEqual(live.heroes.map((h) => h.hp));
  });

  it('自动施放：机器人和模拟不需要点按钮', () => {
    const b = new Battle(lo([atk(1)], [], 400, { skills: [{ id: 'sig_dragon', lv: 3 }], skillAuto: 0 }), lo([atk(2)]), 1);
    for (let i = 0; i < 20; i++) b.step();
    expect(b.sk[0].used).toBe(1);
    expect(b.heroes[1].burn).toBeGreaterThan(0);
  });

  it('极速：剧毒每 0.8 秒发作一次', () => {
    const run = (fx: RelicEffect[]) => {
      const b = new Battle(lo([], fx), lo([], [], 1000), 1);
      b.heroes[1].poison = 10;
      for (let i = 0; i < 80; i++) b.step(); // 4 秒
      return 1000 - b.heroes[1].hp;
    };
    const normal = run([]);
    const fast = run([{ poisonHaste: 25 }]);
    expect(fast).toBeGreaterThan(normal);
  });

  it('蚀毒：敌方没有抗毒时也能降到 -15，剧毒伤害更高', () => {
    const b = new Battle(lo([], [{ penPoison: 30 }]), lo([], [{ resPoison: 50 }]), 1);
    expect(b.resistOf(1, 'poison')).toBe(20);
    const c = new Battle(lo([], [{ penPoison: 30 }]), lo([]), 1);
    expect(c.resistOf(1, 'poison')).toBe(-15);
  });

  it('避毒：清除剧毒并且几秒内不再中毒', () => {
    const b = new Battle(lo([], [], 400, { skills: [{ id: 'antidote', lv: 1 }] }), lo([{ uid: 2, defId: 't_poison', star: 1, r: 1, c: 1 }]), 1);
    b.heroes[0].poison = 20;
    b.cast('antidote');
    expect(b.heroes[0].poison).toBe(0);
    for (let i = 0; i < 90; i++) b.step();
    expect(b.heroes[0].poison).toBe(0);
  });

  it('局内：主角带招牌技能；技能商店学被动，栏位满了要替换', () => {
    const g = Game.newRun('alchemist', 5, { mode: 'classic', difficulty: 'normal' });
    expect(g.playerLoadout().skills?.[0].id).toBe('sig_alch');
    g.s.gold = 999;
    g.s.phase = { kind: 'map' };
    const offers = g.skillOffers();
    expect(offers.length).toBe(3);
    const passive = ['corrode', 'swift', 'keen'];
    g.s.skillShop = { seg: g.s.segment, offers: passive, bought: [] };
    expect(g.buySkill('corrode')).toBeNull();
    expect(g.buySkill('swift')).toBeNull();
    expect(g.buySkill('keen')).toMatch(/已满/);
    expect(g.buySkill('keen', 'corrode')).toBeNull();
    expect(g.s.learnP).toEqual(['swift', 'keen']);
    expect(g.playerLoadout().effects.some((e) => e.poisonHaste)).toBe(true);
  });
});
