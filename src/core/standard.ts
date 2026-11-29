// 强度标准：用同一把尺子衡量伙伴、秘宝和流派，以后按这个标准出新内容
// 详细说明见 docs/balance-standard.md
import type { Loadout, Placed, RelicEffect, Star } from './types';
import { Battle } from './battle';
import { PARTNERS, partnerDef } from '../data/partners';
import { RELICS } from '../data/relics';
import { findSpot, unlockedSet } from './grid';
import { partnerScore, type PartnerScore } from './balance';

/** 伙伴：性价比（30 秒标准测试里每 1 金带来的价值）相对同品质中位数的允许范围 */
export const PARTNER_BAND = [0.75, 1.3] as const;
/** 秘宝：给"最适合它的流派"带来的提升（%），按秘宝品质的目标区间 */
/** 秘宝：折算成"全体效果 +X%"后的目标区间（等效强度，和流派本身强弱无关） */
export const RELIC_TARGET: Record<number, [number, number]> = { 1: [8, 22], 2: [15, 32], 3: [25, 50] };

/** 五个流派的参考阵容（★2，代表中期成型的阵容） */
export const REF_DECKS: Record<string, string[]> = {
  攻击: ['mantis', 'iron_wolf', 'red_whelp', 'battle_mech'],
  燃烧: ['fire_fox', 'lava_drake', 'ember_whelp', 'cinder_wyrm'],
  剧毒: ['toad', 'jade_dragon', 'spore_cap', 'viper'],
  护甲恢复: ['forest_deer', 'moss_turtle', 'guard_mech', 'sprout', 'mantis'],
  节奏: ['wind_chime', 'chrono_cog', 'gale_hare', 'frost_wisp', 'mantis'],
};
const FOES = ['mantis', 'fire_fox', 'iron_wolf', 'toad'];

function board(ids: string[], star: Star, uid0: number, power = 0): Placed[] {
  const unl = unlockedSet(15);
  const out: Placed[] = [];
  let uid = uid0;
  for (const id of ids) {
    const spot = findSpot(out, unl, id);
    if (spot) out.push({ uid: uid++, defId: id, star, r: spot[0], c: spot[1], ...(power ? { affixes: [{ k: 'power' as const, v: power }] } : {}) });
  }
  return out;
}
const lo = (b: Placed[], effects: RelicEffect[] = []): Loadout => ({ name: '测试', icon: '', maxHp: 100000, board: b, effects, relicIds: [] });

/** 一场战斗的标准时长（实际对局大多在 15~25 秒结束） */
const WINDOW = 20;
/** 一个阵容在标准时长内打出的伤害和承受的伤害（双方都是高血量，只比输出和生存） */
function deckRun(ids: string[], effects: RelicEffect[], seeds = 3, power = 0): { dealt: number; taken: number } {
  let dealt = 0, taken = 0;
  for (let s = 1; s <= seeds; s++) {
    const b = new Battle(lo(board(ids, 2, 1, power), effects), lo(board(FOES, 2, 500)), s);
    while (!b.over && b.t < WINDOW) b.step();
    dealt += 100000 - b.heroes[1].hp;
    taken += 100000 - b.heroes[0].hp;
  }
  return { dealt: dealt / seeds, taken: taken / seeds };
}

export interface RelicScore { id: string; name: string; tier: number; best: string; bestPct: number; avgPct: number; verdict: '偏弱' | '标准' | '偏强' }

/** 标尺：全体效果 +X% 时阵容价值（打出 + 少承受）是多少 */
const RULER = [0, 10, 20, 35, 50, 75, 100, 150];
function ruler(ids: string[]) {
  const pts = RULER.map((p) => { const r = deckRun(ids, [], 3, p); return { p, v: r.dealt - r.taken }; });
  // 价值 → 等效 +X%（线性插值，超出范围外推）
  return (v: number) => {
    for (let i = 1; i < pts.length; i++) if (v <= pts[i].v || i === pts.length - 1) {
      const a = pts[i - 1], b = pts[i];
      if (b.v - a.v < 1) return a.p;
      return Math.max(-50, Math.min(300, a.p + ((v - a.v) / (b.v - a.v)) * (b.p - a.p)));
    }
    return 0;
  };
}

/** 秘宝强度：加到每个参考流派上，相当于"全体效果 +多少%"。看最适合的流派那一项 */
export function relicScores(): RelicScore[] {
  const rulers = Object.fromEntries(Object.entries(REF_DECKS).map(([k, ids]) => [k, ruler(ids)]));
  return RELICS.map((r) => {
    let best = '', bestPct = -Infinity, sum = 0;
    for (const [k, ids] of Object.entries(REF_DECKS)) {
      const w = deckRun(ids, [r.effect]);
      const pct = rulers[k](w.dealt - w.taken);
      sum += pct;
      if (pct > bestPct) { bestPct = pct; best = k; }
    }
    const [lo2, hi] = RELIC_TARGET[r.tier] ?? RELIC_TARGET[2];
    return { id: r.id, name: r.name, tier: r.tier, best, bestPct: Math.round(bestPct), avgPct: Math.round(sum / 5), verdict: bestPct < lo2 ? '偏弱' : bestPct > hi ? '偏强' : '标准' };
  });
}

export interface PartnerVerdict extends PartnerScore { ratio: number; verdict: '偏弱' | '标准' | '偏强' }

/** 伙伴强度：性价比和同品质中位数比较 */
export function partnerVerdicts(): PartnerVerdict[] {
  const list = PARTNERS.filter((p) => !p.token && !p.retired).map((p) => partnerScore(p.id, 1));
  const med: Record<number, number> = {};
  for (const t of [1, 2, 3]) {
    const xs = list.filter((x) => x.tier === t).map((x) => x.perGold).sort((a, b) => a - b);
    med[t] = xs[Math.floor(xs.length / 2)] || 1;
  }
  return list.map((x) => {
    const ratio = Math.round((x.perGold / med[x.tier]) * 100) / 100;
    return { ...x, ratio, verdict: (ratio < PARTNER_BAND[0] ? '偏弱' : ratio > PARTNER_BAND[1] ? '偏强' : '标准') as PartnerVerdict['verdict'] };
  }).sort((a, b) => b.ratio - a.ratio);
}

export { partnerDef };
