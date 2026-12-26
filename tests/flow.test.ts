import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { CONFIG } from '../src/core/config';
import { LEGENDS, partnerDef } from '../src/data/partners';
import './fixtures';

const lose = (g: Game) => g.finishBattle(false);
const win = (g: Game) => g.finishBattle(true);

describe('v1.16 新流程：怪物清单 + 常驻商店 + 特殊商人', () => {
  it('每段有固定的怪物清单，打完才出现擂台', () => {
    const g = Game.newRun('keeper', 11, { difficulty: 'normal' });
    expect(g.newFlow).toBe(true);
    expect(g.s.roster!.map((f) => f.node)).toEqual(['wild', 'wild']);
    expect(g.s.options).toContain('wild');
    expect(g.s.options).not.toContain('arena');
    for (let i = 0; i < 2; i++) {
      g.chooseNode('wild');
      win(g);
      g.advance();
    }
    expect(g.s.roster).toEqual([]);
    expect(g.s.options).toContain('arena');
  });

  it('野怪输了不扣信心，留在清单里，再打还是同一批敌人', () => {
    const g = Game.newRun('keeper', 12, { difficulty: 'hard' });
    const conf = g.s.confidence;
    g.chooseNode('wild');
    const ph = g.s.phase as { enemy: { board: { defId: string }[] } };
    const foe = ph.enemy.board.map((u) => u.defId).join();
    lose(g);
    expect(g.s.confidence).toBe(conf);
    g.advance();
    expect(g.s.roster!.length).toBe(2);
    expect(g.s.roster![0].lost).toBe(1);
    g.chooseNode('wild');
    const again = (g.s.phase as { enemy: { board: { defId: string }[] } }).enemy.board.map((u) => u.defId).join();
    expect(again).toBe(foe);
  });

  it('精英输了扣 1 点信心', () => {
    const g = Game.newRun('keeper', 13, { difficulty: 'normal' });
    g.s.segment = 1;
    g.startSegment();
    g.genOptions();
    expect(g.s.roster!.some((f) => f.node === 'elite')).toBe(true);
    const conf = g.s.confidence;
    g.chooseNode('elite');
    lose(g);
    expect(g.s.confidence).toBe(conf - 1);
  });

  it('同一支精英只扣一次信心：重打再输不扣，也不再给引魂灯；换一支精英照常扣', () => {
    const g = Game.newRun('keeper', 13, { difficulty: 'hard' });
    g.s.segment = 1;
    g.startSegment();
    g.genOptions();
    const conf = g.s.confidence;
    const fight = () => { g.chooseNode('elite'); lose(g); return g.s.phase as { confLost: boolean }; };
    expect(fight().confLost).toBe(true);
    const lamps = g.s.lanterns ?? 0;
    g.advance();
    expect(fight().confLost).toBe(false);
    expect(g.s.confidence).toBe(conf - 1);
    expect(g.s.lanterns ?? 0).toBe(lamps);
    g.advance();
    g.chooseNode('elite');
    win(g);
    g.s.segment = 3;
    g.startSegment();
    g.s.phase = { kind: 'map' };
    g.genOptions();
    expect(fight().confLost).toBe(true);
    expect(g.s.confidence).toBe(conf - 2);
  });

  it('同一场敌人输满两次后逐次变弱，有上限，侦察看到的一致', () => {
    const g = Game.newRun('keeper', 12, { difficulty: 'hard' });
    const hp: number[] = [];
    for (let i = 0; i < 10; i++) {
      const seen = i ? g.previewFoe('wild')!.maxHp : 0;
      g.chooseNode('wild');
      hp.push((g.s.phase as unknown as { enemy: { maxHp: number } }).enemy.maxHp);
      if (i) expect(seen).toBe(hp[i]);
      lose(g);
      g.advance();
    }
    expect(hp[1]).toBe(hp[0]);
    expect(hp[2]).toBe(Math.round(hp[0] * 0.92));
    expect(hp[7]).toBe(Math.round(hp[0] * 0.52));
    expect(hp[9]).toBe(hp[7]);
  });

  it('故事难度加成逐步加满：第 1 段的敌人不受满额加成，加满后恢复原强度', () => {
    const level = (seg: number, ramp: number) => {
      const old = CONFIG.flow.storyEaseRamp;
      CONFIG.flow.storyEaseRamp = ramp;
      let n = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const g = Game.newRun('keeper', seed, { mode: 'story', difficulty: 'nightmare' });
        g.s.segment = seg;
        g.startSegment();
        g.s.phase = { kind: 'map' };
        g.genOptions();
        g.chooseNode('wild');
        n += (g.s.phase as unknown as { enemyLevel: number }).enemyLevel;
      }
      CONFIG.flow.storyEaseRamp = old;
      return n;
    };
    expect(level(0, 6)).toBeLessThan(level(0, 0.5));
    expect(level(6, 6)).toBe(level(6, 0.5));
  });

  it('常驻商店不占步数，打完一场换一批货', () => {
    const g = Game.newRun('keeper', 14);
    const step = g.s.step;
    expect(g.openStore()).toBe(true);
    const ids = (g.s.phase as { items: { id: string }[] }).items.map((x) => x.id).join();
    g.advance();
    expect(g.s.phase.kind).toBe('map');
    expect(g.s.step).toBe(step);
    g.openStore();
    expect((g.s.phase as { items: { id: string }[] }).items.map((x) => x.id).join()).toBe(ids);
    g.leaveShop();
    g.chooseNode('wild');
    win(g);
    g.advance();
    expect(g.s.store).toBeUndefined();
  });

  it('训练场可以稍后再来：留在地图上，也不占去别处的次数', () => {
    const g = Game.newRun('keeper', 15);
    g.s.options = ['wild', 'training'];
    const extras = g.s.extras!;
    g.chooseNode('training');
    expect(g.s.extras).toBe(extras - 1);
    g.leaveTraining(true);
    expect(g.s.phase.kind).toBe('map');
    expect(g.s.extras).toBe(extras);
    expect(g.s.options).toContain('training');
    g.chooseNode('training');
    expect(g.s.extras).toBe(extras);
    const u = g.s.board[0];
    expect(g.trainUpgrade(u.uid)).toBe(true);
  });

  it('特殊商人卖传说碎片：凑齐 3 片合成最高品质的传说，传说不会出现在商店和敌人池', () => {
    const g = Game.newRun('keeper', 16, { difficulty: 'hell' });
    g.s.gold = 500;
    g.s.merchant = { items: g.genMerchant() };
    expect(g.openMerchant()).toBe(true);
    const ph = g.s.phase as { items: { type: string; id: string; star?: number }[] };
    const li = ph.items.findIndex((it) => it.type === 'shard');
    expect(li).toBeGreaterThanOrEqual(0);
    const id = ph.items[li].id;
    expect(g.buy(li)).toBe('ok');
    g.gainShard(id, 2);
    expect(g.craftLegend(id)).toBeNull();
    const got = g.allUnits().find((u) => partnerDef(u.defId).legend)!;
    expect(got.star).toBe(3);
    const pool = g.pool.map((p) => p.id);
    for (const d of LEGENDS) expect(pool).not.toContain(d.id);
  });

  it('机器人能用新流程打完整局', async () => {
    const { botStep } = await import('../src/core/bot');
    const g = Game.newRun('keeper', 21, { difficulty: 'normal' });
    for (let i = 0; i < 3000 && g.s.phase.kind !== 'over'; i++) botStep(g, 2);
    expect(g.s.phase.kind).toBe('over');
    expect(g.s.stats.battles).toBeGreaterThan(15);
  });
});

describe('故事首领补辅助 / 控制时不换掉招牌伙伴', () => {
  it('招牌伙伴都留在场上，只换其他伙伴', () => {
    const g = Game.newRun('keeper', 5, { mode: 'story', difficulty: 'hard' });
    const board = ['mantis', 'iron_wolf', 'hawk', 'gale_hare'].map((defId, i) => ({ uid: 900 + i, defId, star: 1 as const, r: 0, c: i }));
    const lo = { name: '', icon: '', maxHp: 500, board, effects: [], relicIds: [] };
    g.strengthenBoss(lo, 0, ['mantis', 'iron_wolf']);
    const ids = lo.board.map((u) => u.defId);
    expect(ids).toContain('mantis');
    expect(ids).toContain('iron_wolf');
    // 角色还是补上了：至少有一个伙伴被换掉
    expect(ids.filter((id) => ['hawk', 'gale_hare'].includes(id)).length).toBeLessThan(2);
  });
});
