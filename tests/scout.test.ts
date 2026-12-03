import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/run';
import { scoutFoe } from '../src/core/scout';
import './fixtures';

const sig = (l: { name: string; maxHp: number; board: { defId: string; r: number; c: number }[] }) => `${l.name}|${l.maxHp}|${l.board.map((u) => `${u.defId}@${u.r},${u.c}`).join(';')}`;

describe('战前侦察', () => {
  for (const mode of ['classic', 'story'] as const) {
    it(`${mode}：段首看到的关键战对手，走到终点时还是它`, () => {
      for (let seed = 1; seed <= 6; seed++) {
        const g = Game.newRun('keeper', seed, { mode, difficulty: 'hard' });
        g.s.segment = 1;
        g.s.step = 0;
        g.s.phase = { kind: 'map' };
        const goal = g.goal;
        const seen = g.previewFoe(goal);
        expect(seen).toBeTruthy();
        // 路上做点别的事：消耗主随机数
        for (let i = 0; i < 20; i++) g.rng.next();
        g.s.step = g.steps;
        g.s.options = [goal];
        g.chooseNode(goal);
        if (goal === 'boss') {
          // 首领先播剧情：直接开战对比
          (g as unknown as { startBattle: (n: string, gh: unknown[]) => void }).startBattle('boss', []);
        }
        const now = g.s.phase as { kind: string; enemy: Parameters<typeof sig>[0] };
        expect(now.kind).toBe('battle');
        expect(sig(now.enemy)).toBe(sig(seen!));
      }
    });
  }

  it('能读出主要打法并给出克制伙伴', () => {
    const g = Game.newRun('keeper', 3, { difficulty: 'hard' });
    g.s.segment = 2;
    g.s.phase = { kind: 'map' };
    const foe = g.previewFoe('arena')!;
    const tags = scoutFoe(foe);
    expect(tags.length).toBeGreaterThan(0);
    for (const t of tags) expect(t.tip.length).toBeGreaterThan(5);
    const burny = { ...foe, board: foe.board.map((u, i) => ({ ...u, defId: i % 2 ? 'ember_imp' : 'spark_wisp' })) };
    expect(scoutFoe(burny)[0].id).toBe('burn');
    expect(scoutFoe(burny)[0].counters.length).toBeGreaterThan(0);
  });
});
