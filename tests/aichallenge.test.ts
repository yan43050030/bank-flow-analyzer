import { describe, expect, it } from 'vitest';
import { sanitizeChallenge } from '../src/core/aiChallenge';
import { Game } from '../src/core/run';
import { parseWorkshopReply, challengePrompt, workshopPrompt } from '../src/ui/aiStudio';

const raw = {
  title: '剧毒沼泽', story: '毒雾弥漫', heroId: 'alchemist', rules: { startGold: 20, lives: 3, races: ['plant', 'spirit', 'nope'], goldMul: 9 },
  arenas: [
    { name: '毒蛙王', img: 'enemy_bog_witch', hp: 250, relics: ['venom_vial', 'fake'], units: [{ id: 'toad', star: 1 }, { id: 'thorn_poison', star: 2 }, { id: 'nope', star: 1 }] },
    { name: '藤蔓守卫', hp: 99999, relics: [], units: [{ id: 'maneater', star: 5 }] },
    { name: '腐沼女巫', hp: 500, relics: ['miasma'], units: [{ id: 'miasma_bog', star: 2 }, { id: 'mushroom', star: 2 }] },
  ],
};

describe('AI challenge', () => {
  it('sanitizes a challenge: drops unknown ids, clamps numbers, fills to 7 arenas', () => {
    const c = sanitizeChallenge(raw)!;
    expect(c.arenas.length).toBe(7);
    expect(c.arenas[0].units.map((u) => u.id)).toEqual(['toad', 'thorn_poison']);
    expect(c.arenas[0].relics).toEqual(['venom_vial']);
    expect(c.arenas[1].hp).toBe(3000);
    expect(c.arenas[1].units[0].star).toBe(3);
    expect(c.rules.races).toEqual(['plant', 'spirit']);
    expect(c.rules.goldMul).toBe(2);
    expect(sanitizeChallenge({ arenas: [] })).toBeNull();
  });

  it('a run with a custom challenge uses the designed arena opponents and rules', () => {
    const c = sanitizeChallenge(raw)!;
    const g = Game.newRun(c.heroId, 5, { mode: 'classic', races: c.rules.races, custom: c });
    expect(g.s.gold).toBe(20);
    expect(g.s.confidence).toBe(3);
    expect(g.maxConf).toBe(3);
    g.s.step = g.steps; g.s.options = ['arena']; g.s.phase = { kind: 'map' };
    g.chooseNode('arena');
    const ph = g.s.phase as unknown as { enemy: { name: string; board: { defId: string }[] } };
    expect(ph.enemy.name).toBe('毒蛙王');
    expect(ph.enemy.board.map((u) => u.defId).sort()).toEqual(['thorn_poison', 'toad']);
  });

  it('prompts include catalogs; workshop replies are parsed into safe mods', () => {
    expect(challengePrompt()).toContain('mantis|');
    expect(workshopPrompt()).toContain('ai_');
    const msg = parseWorkshopReply(JSON.stringify({
      reply: '加了一只会加速的蘑菇', mod: { partners: [{ id: 'ai_shroom', name: '疾风菇', race: 'plant', size: 's', tier: 1, cd: 5, img: 'enemy_imp', actions: [{ kind: 'haste', value: 1, sel: 'adjacent' }, { kind: 'bogus', value: 3 }], triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'attack', amount: 1, target: 'self' }] }, { on: 'hack' }] }], relics: [] },
    }));
    expect(msg.mod!.partners[0].actions.length).toBe(1);
    expect(msg.mod!.partners[0].triggers!.length).toBe(1);
    expect(msg.mod!.images.ai_shroom).toContain('art/');
  });

  it('workshop tune proposals only accept known numeric paths, clamped', () => {
    const msg = parseWorkshopReply(JSON.stringify({ reply: '金币多一点', tune: { 'config.reward.wildGold': 12, 'config.reward.eliteGold': 99999, 'config.nope': 3, 'window.x': 1 } }));
    expect(msg.tune!['config.reward.wildGold']).toBe(12);
    expect(msg.tune!['config.reward.eliteGold']).toBeLessThanOrEqual(15 * 5);
    expect(msg.tune!['config.nope']).toBeUndefined();
    expect(msg.tune!['window.x']).toBeUndefined();
  });
});
