import { describe, expect, it } from 'vitest';
import { Game, VS_LAMP, vsDamage } from '../src/core/run';
import { Battle } from '../src/core/battle';
import { botArrange, botShop, botStep } from '../src/core/bot';

function playArena(seed: number) {
  const g = Game.newRun('keeper', seed, { versus: { kind: 'arena', aiLevel: 1 } });
  for (let guard = 0; guard < 400 && g.s.phase.kind !== 'over'; guard++) {
    const ph = g.s.phase;
    if (ph.kind === 'treasure') { if (ph.relics[0]) g.takeRelic(ph.relics[0]); g.cancelRelic(); g.advance(); }
    else if (ph.kind === 'shop') { botShop(g, 1); botArrange(g, 1); g.advance(); }
    else if (ph.kind === 'battle') g.finishBattle(new Battle(g.playerLoadout(), ph.enemy, ph.seed).runToEnd() === 0);
    else if (ph.kind === 'vsResult') g.advance();
    else throw new Error('unexpected phase ' + ph.kind);
  }
  return g;
}

describe('versus', () => {
  it('arena: rounds alternate shop → duel → result, ends when a lamp hits 0', () => {
    const g = playArena(7);
    expect(g.s.phase.kind).toBe('over');
    const vs = g.s.vs!;
    expect(Math.min(...vs.lamp)).toBe(0);
    expect(vs.history.length).toBe(vs.round);
    // 扣的灯火和记录一致
    const lost = vs.history.reduce((n, h) => { n[h.won ? 1 : 0] += h.dmg; return n; }, [0, 0]);
    expect(VS_LAMP - vs.lamp[0]).toBeLessThanOrEqual(lost[0]);
    expect(VS_LAMP - vs.lamp[1]).toBeLessThanOrEqual(lost[1]);
  });

  it('arena: treasure every 3rd round, gold resets each round', () => {
    const g = Game.newRun('tamer', 11, { versus: { kind: 'arena', aiLevel: 0 } });
    expect(g.s.phase.kind).toBe('shop');
    expect(g.s.gold).toBe(8);
    g.advance(); // 开战
    expect(g.s.phase.kind).toBe('battle');
    const ph = g.s.phase as Extract<typeof g.s.phase, { kind: 'battle' }>;
    g.finishBattle(new Battle(g.playerLoadout(), ph.enemy, ph.seed).runToEnd() === 0);
    g.advance(); // 第 2 回合
    expect(g.s.vs!.round).toBe(2);
    expect(g.s.gold).toBe(10);
    g.advance();
    const ph2 = g.s.phase as Extract<typeof g.s.phase, { kind: 'battle' }>;
    g.finishBattle(new Battle(g.playerLoadout(), ph2.enemy, ph2.seed).runToEnd() === 0);
    g.advance(); // 第 3 回合：先选秘宝
    expect(g.s.phase.kind).toBe('treasure');
  });

  it('race: a duel follows every trophy arena, AI keeps pace', () => {
    const g = Game.newRun('alchemist', 21, { difficulty: 'easy', versus: { kind: 'race', aiLevel: 1 } });
    let duels = 0;
    for (let guard = 0; guard < 2000 && g.s.phase.kind !== 'over'; guard++) {
      const ph = g.s.phase;
      if (ph.kind === 'battle' && ph.node === 'duel') {
        duels++;
        expect(g.s.vs!.ai.arenas).toBeGreaterThanOrEqual(g.s.arenas);
      }
      if (ph.kind === 'vsResult') g.advance();
      else botStep(g, 1);
    }
    expect(g.s.phase.kind).toBe('over');
    expect(duels).toBeGreaterThan(0);
    expect(g.s.vs!.history.length).toBe(duels);
  });

  it('damage formula', () => {
    expect(vsDamage(1, 0)).toBe(1);
    expect(vsDamage(6, 5)).toBe(5);
    expect(vsDamage(40, 20)).toBe(12);
  });
});

describe('deepseek opponent (offline)', () => {
  it('builds a prompt, parses a plan and applies it; falls back when no reply', async () => {
    const { buildState, parsePlan, SYSTEM_PROMPT } = await import('../src/ui/deepseek');
    const g = Game.newRun('keeper', 99, { versus: { kind: 'arena', aiLevel: 2, llm: true } });
    expect(g.s.vs!.aiPending).toBe(true);
    const state = buildState(g);
    expect(state).toContain('商店');
    expect(SYSTEM_PROMPT).toContain('"do":"buy"');
    const plan = parsePlan('```json\n{"actions":[{"do":"buy","item":0},{"do":"buy","item":1},{"do":"sell","unit":999}],"say":"看我的！"}\n```')!;
    expect(plan.actions.length).toBe(3);
    const goldBefore = g.s.vs!.ai.gold;
    const log = g.vsApplyAi(plan.actions, plan.say);
    expect(g.s.vs!.aiPending).toBe(false);
    expect(g.s.vs!.say).toBe('看我的！');
    expect(log.length).toBeGreaterThan(0);
    expect(g.s.vs!.ai.gold).toBeLessThan(goldBefore);
    // 下一回合不回复：开战时自动代打
    g.advance();
    const ph = g.s.phase as Extract<typeof g.s.phase, { kind: 'battle' }>;
    g.finishBattle(new Battle(g.playerLoadout(), ph.enemy, ph.seed).runToEnd() === 0);
    g.advance();
    expect(g.s.vs!.aiPending).toBe(true);
    g.advance(); // 玩家直接开战，DeepSeek 没回
    expect(g.s.vs!.aiPending).toBe(false);
    expect(g.s.phase.kind).toBe('battle');
    expect(parsePlan('不是 JSON')).toBeNull();
  });
});

describe('live badge stats', () => {
  it('war horn lowers cooldown of same-row partners in the badge values', async () => {
    const { liveStatsOf } = await import('../src/core/preview');
    const { partnerDef } = await import('../src/data/partners');
    const { scaledCd } = await import('../src/core/stats');
    const lo = { name: 'x', icon: '', maxHp: 300, effects: [], relicIds: [], board: [
      { uid: 1, defId: 'war_horn', star: 1 as const, r: 1, c: 0 },
      { uid: 2, defId: 'fire_fox', star: 1 as const, r: 1, c: 1 },
      { uid: 3, defId: 'mantis', star: 1 as const, r: 0, c: 3 },
    ] };
    const live = liveStatsOf(lo);
    const base = scaledCd(partnerDef('fire_fox'), 1);
    expect(live.get(2)!.cd!).toBeLessThan(base!); // 同一行：冷却变短
    expect(live.get(3)!.cd!).toBe(scaledCd(partnerDef('mantis'), 1)); // 不同行：不变
  });
});
