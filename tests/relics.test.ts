import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import type { Loadout, Placed, RelicEffect } from '../src/core/types';
import { Game, RELIC_TIER_CAP } from '../src/core/run';
import { PARTNERS } from '../src/data/partners';
import { RELICS, RELIC_MAP, relicDescAt } from '../src/data/relics';
import './fixtures';

const lo = (board: Placed[], effects: RelicEffect[] = [], maxHp = 200): Loadout => ({ name: 't', icon: 'x', maxHp, board, effects, relicIds: [] });
const at = (defId: string, uid = 1): Placed => ({ uid, defId, star: 1, r: 1, c: 0 });
const burner = PARTNERS.find((p) => !p.retired && !p.token && p.size === 's' && p.cd && p.actions.length === 1 && p.actions[0].kind === 'burn' && !p.triggers?.length)!.id;

describe('传说秘宝', () => {
  it('最大生命百分比', () => {
    expect(new Battle(lo([], [{ hpPct: 25 }], 200), lo([]), 1).heroes[0].maxHp).toBe(250);
  });
  it('不灭灯芯：第一次倒下以 40% 生命复活，只一次', () => {
    const b = new Battle(lo([], [{ revive: 40 }], 50), lo([at('iron_wolf')], [], 9999), 3);
    const winner = b.runToEnd();
    const revives = b.events.filter((e) => e.type === 'heal' && e.side === 0 && e.amount === 20);
    expect(revives.length).toBe(1);
    expect(winner).toBe(1);
  });
  it('双生毒焰：施加燃烧时同时施加剧毒', () => {
    const b = new Battle(lo([at(burner)], [{ burnToPoison: 50 }]), lo([], [], 9999), 5);
    for (let i = 0; i < 400 && b.heroes[1].poison === 0; i++) b.step();
    expect(b.events.some((e) => e.type === 'apply' && e.side === 1 && e.kind === 'poison')).toBe(true);
  });
  it('命运刻盘：每第 N 次激活必暴击；升级 N 变小', () => {
    const b = new Battle(lo([at('iron_wolf')], [{ critEvery: 2 }]), lo([], [], 3000), 7);
    b.runToEnd();
    const hits = b.events.filter((e) => e.type === 'damage' && e.side === 1 && e.kind === 'attack') as { crit?: boolean }[];
    expect(hits.filter((e) => e.crit).length).toBeGreaterThanOrEqual(Math.floor(hits.length / 2));
    const g = Game.newRun('keeper', 11);
    g.s.relics.push('fate_dial'); (g.s.relicLv ??= {}).fate_dial = 3;
    expect(g.relicEffect('fate_dial').critEvery).toBe(2);
    expect(relicDescAt(RELIC_MAP.fate_dial, 2)).toContain('第 3 次');
  });
  it('万象棋盘：所有伙伴数值提高', () => {
    const dmg = (fx: RelicEffect[]) => { const b = new Battle(lo([at('iron_wolf')], fx), lo([], [], 9999), 9); b.runToEnd(); const e = b.events.find((x) => x.type === 'damage' && x.side === 1 && !(x as { crit?: boolean }).crit) as { amount: number } | undefined; return e?.amount ?? 0; };
    expect(dmg([{ allPct: 15 }])).toBeGreaterThan(dmg([]));
  });
  it('黎明号角：第一次激活更早', () => {
    const first = (fx: RelicEffect[]) => { const b = new Battle(lo([at('iron_wolf')], fx), lo([], [], 9999), 9); b.runToEnd(); return b.events.find((e) => e.type === 'damage' && e.side === 1)?.t ?? 99; };
    expect(first([{ startProg: 50 }])).toBeLessThan(first([]) - 2);
  });
});

describe('秘宝等级上限', () => {
  it('传说最多 2 件，满了只能换同级', () => {
    const g = Game.newRun('keeper', 12);
    const leg = RELICS.filter((r) => r.tier === 3).map((r) => r.id);
    expect(RELIC_TIER_CAP[3]).toBe(2);
    g.s.relics = ['whetstone'];
    expect(g.addRelic(leg[0])).toBe('ok');
    expect(g.addRelic(leg[1])).toBe('ok');
    expect(g.addRelic(leg[2])).toBe('full');
    expect(g.relicReplaceable(leg[2])).toEqual([1, 2]);
    g.s.pendingRelic = leg[2];
    g.replaceRelic(0); // 不允许用传说换普通
    expect(g.s.relics[0]).toBe('whetstone');
    g.replaceRelic(1);
    expect(g.s.relics).toEqual(['whetstone', leg[2], leg[1]]);
  });
  it('前期不出传说，后期传说更多', () => {
    const g = Game.newRun('keeper', 13, { mode: 'story' });
    let early = 0, late = 0;
    for (let i = 0; i < 300; i++) early += g.relicChoices(3).filter((id) => RELIC_MAP[id].tier === 3).length;
    g.s.segment = 13;
    for (let i = 0; i < 300; i++) late += g.relicChoices(3).filter((id) => RELIC_MAP[id].tier === 3).length;
    expect(early).toBe(0);
    expect(late).toBeGreaterThan(150);
  });
});
