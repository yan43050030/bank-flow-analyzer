// 起始祝福：完成成就解锁，开局时选一个
import type { Game } from '../core/run';
import { RELICS } from './relics';
import type { RelicEffect } from '../core/types';

/** 祝福带来的整局效果（不占秘宝栏），多个祝福叠加 */
function addFx(g: Game, fx: RelicEffect) {
  const cur = (g.s.blessFx ??= {}) as Record<string, number>;
  for (const [k, v] of Object.entries(fx)) cur[k] = (cur[k] ?? 0) + (v as number);
}

export interface Blessing {
  id: string;
  name: string;
  desc: string;
  /** 由哪个成就解锁 */
  ach: string;
  apply: (g: Game) => void;
}

export const BLESSINGS: Blessing[] = [
  // 按成就难度分档：入门 → 进阶 → 高难，越难拿到的奖励越大
  { id: 'gold', name: '商人之友', desc: '整局所有商店商品 9 折', ach: 'first_win', apply: (g) => (g.s.blessDiscount = 10) },
  { id: 'relic', name: '灯塔遗物', desc: '开局获得一个随机稀有秘宝', ach: 'story_clear', apply: (g) => { const r = g.rng.pick(RELICS.filter((x) => x.tier === 2 && !g.s.relics.includes(x.id))); if (r) g.s.relics.push(r.id); } },
  { id: 'whet', name: '升华之种', desc: '开局 2 块升华石（高塔远征改为：所有伙伴暴击率 +8%）', ach: 'daily', apply: (g) => { if (g.isTower) addFx(g, { critPlus: 8 }); else g.gainStones(2); } },
  { id: 'potion', name: '生命之泉', desc: '整局每场战斗开局获得 8 层恢复，治疗与恢复效果 +15%', ach: 'potion', apply: (g) => addFx(g, { startRegen: 8, healPct: 15 }) },
  { id: 'scout', name: '识途老马', desc: '秘宝栏永久 +1 格', ach: 'star3', apply: (g) => (g.s.bonusRelicSlots = (g.s.bonusRelicSlots ?? 0) + 1) },
  { id: 'cell', name: '疾风棋匣', desc: '整局所有伙伴冷却 -6%（不占秘宝栏）', ach: 'full_grid', apply: (g) => addFx(g, { cdPct: 6 }) },
  { id: 'ench', name: '符文大师', desc: '每家附魔工坊可以多买 2 次附魔', ach: 'big_ench', apply: (g) => (g.s.bonusEnchantBuys = 2) },
  { id: 'exp', name: '时之沙', desc: '主角技能冷却 -1 回合（最少 2）', ach: 'flawless', apply: (g) => (g.s.skillCdCut = 1) },
  { id: 'star', name: '冠军之魂', desc: '开局获得一个随机史诗伙伴（T3，普通品质）', ach: 'champion', apply: (g) => { const pool = g.pool.filter((p) => p.tier === 3); if (pool.length) g.acquire(g.rng.pick(pool).id); } },
  { id: 'conf', name: '坚定信念', desc: '信心上限和初始信心 +1', ach: 'hard_win', apply: (g) => { g.s.bonusLives = (g.s.bonusLives ?? 0) + 1; g.s.confidence += 1; } },
  { id: 'ember', name: '噩梦余烬', desc: '开局获得一个随机传说秘宝', ach: 'nightmare_win', apply: (g) => { const r = g.rng.pick(RELICS.filter((x) => x.tier === 3 && !g.s.relics.includes(x.id))); if (r) g.s.relics.push(r.id); } },
  { id: 'hellfire', name: '地狱火种', desc: '整局所有伙伴数值 +10%（不占秘宝栏），信心上限和初始信心 +1', ach: 'hell_win', apply: (g) => { addFx(g, { allPct: 10 }); g.s.bonusLives = (g.s.bonusLives ?? 0) + 1; g.s.confidence += 1; } },
];

export const BLESSING_MAP = Object.fromEntries(BLESSINGS.map((b) => [b.id, b]));
export const blessingFor = (achId: string) => BLESSINGS.find((b) => b.ach === achId);
