import { describe, expect, it } from 'vitest';
import { Game, type TowerStart } from '../src/core/run';
import { Battle } from '../src/core/battle';
import { gearEffects, rollGear, type Gear } from '../src/core/gear';
import { Rng } from '../src/core/rng';
import { masteryLevel } from '../src/data/towerTalents';
import './fixtures';

const start = (over: Partial<TowerStart> = {}): TowerStart => ({ gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false, ...over });

describe('高塔远征', () => {
  it('器物变成词条和额外行动', () => {
    const g: Gear = { id: 'x', base: 'ember', q: 2, lv: 2, affixes: [{ k: 'crit', v: 10 }] };
    const e = gearEffects([g]);
    expect(e.actions[0]).toMatchObject({ kind: 'burn', value: 5 });
    expect(e.affixes).toEqual([{ k: 'crit', v: 10 }]);
  });
  it('装备、卸下、卖掉伙伴时器物回背包', () => {
    const gear = rollGear(new Rng(5), 10);
    const g = Game.newRun('keeper', 21, { mode: 'tower', tower: start({ gear: [gear] }) });
    const u = g.s.board[0];
    expect(g.equipGear(u.uid, gear.id)).toBe(true);
    expect(g.s.gearBag).toEqual([]);
    const lo = g.playerLoadout();
    expect(lo.board.find((p) => p.uid === u.uid)!.gear).toBeUndefined();
    g.sell(u.uid);
    expect(g.s.gearBag!.map((x) => x.id)).toEqual([gear.id]);
  });
  it('燃火护符让攻击伙伴也施加燃烧', () => {
    const g = Game.newRun('keeper', 22, { mode: 'tower', tower: start({ gear: [{ id: 'e', base: 'ember', q: 3, lv: 0, affixes: [] }] }) });
    const u = g.s.board.find((x) => x)!;
    g.equipGear(u.uid, 'e');
    const b = new Battle(g.playerLoadout(), { name: 'd', icon: 'x', maxHp: 99999, board: [], effects: [], relicIds: [] }, 3);
    for (let i = 0; i < 400; i++) b.step();
    expect(b.events.some((e) => e.type === 'apply' && e.side === 1 && e.kind === 'burn')).toBe(true);
  });
  it('天赋：金币、信心', () => {
    const a = Game.newRun('keeper', 23, { mode: 'tower', tower: start() });
    const b = Game.newRun('keeper', 23, { mode: 'tower', tower: start({ talents: { purse: 2, grit: 1 } }) });
    expect(b.s.gold - a.s.gold).toBe(10);
    expect(b.s.confidence - a.s.confidence).toBe(1);
  });
  it('营地存档：继续时信心回满、没有器物、在下一层', () => {
    const g = Game.newRun('keeper', 24, { mode: 'tower', tower: start() });
    g.s.segment = 10;
    g.s.board[0].gear = [rollGear(new Rng(1), 10)];
    const snap = g.campSnapshot();
    expect(snap.board[0].gear).toBeUndefined();
    const h = new Game(JSON.parse(JSON.stringify(snap)));
    h.s.confidence = 1;
    h.initTower(start({ startFloor: 11 }), false, 9);
    expect(h.floor).toBe(11);
    expect(h.s.confidence).toBe(h.maxConf);
    expect(h.s.phase.kind).toBe('map');
  });
  it('熟练度等级', () => {
    expect(masteryLevel(0)).toBe(0);
    expect(masteryLevel(4)).toBe(1);
    expect(masteryLevel(400)).toBe(5);
  });
});

import { decodeHall, hallCode, type HallEntry } from '../src/ui/towerHub';
describe('高塔名人堂', () => {
  it('分享码可以还原', () => {
    const e: HallEntry = { date: '2026-12-2', heroId: 'alchemist', difficulty: 'nightmare', floor: 60, cycle: 0, summit: true, board: [{ defId: 'toad', qual: 3, lv: 15, gear: ['燃火护符 +2'] }], relics: ['heart'] };
    expect(decodeHall(hallCode(e))).toEqual(e);
    expect(decodeHall('乱码')).toBeNull();
  });
});

describe('区规则 / 章节规则', () => {
  it('毒沼区敌人带剧毒开局，熔岩区敌人不怕火', () => {
    const g = Game.newRun('keeper', 61, { mode: 'tower', tower: start() });
    g.s.segment = 24;
    const b = g.towerBoss().loadout;
    expect(b.effects.some((e) => (e.startEnemyPoison ?? 0) > 0)).toBe(true);
    g.s.segment = 14; g.s.floorBoss = undefined;
    expect(g.towerBoss().loadout.traits).toContain('emberHide');
  });
  it('故事二周目每章有章节规则', () => {
    const g = Game.newRun('keeper', 62, { mode: 'story', remix: true });
    expect(g.s.chapterRules?.length).toBe(g.chapters.length);
    expect(g.chapterRule).toBeTruthy();
    expect(Game.newRun('keeper', 62, { mode: 'story' }).chapterRule).toBeUndefined();
  });
});
