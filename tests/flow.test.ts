import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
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
