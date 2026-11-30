// 起始祝福：完成成就解锁，开局时选一个
import type { Game } from '../core/run';
import { RELICS } from './relics';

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
  { id: 'gold', name: '启程盘缠', desc: '开局金币 +10', ach: 'first_win', apply: (g) => (g.s.gold += 10) },
  { id: 'relic', name: '灯塔遗物', desc: '开局获得一个随机稀有秘宝', ach: 'story_clear', apply: (g) => { const r = g.rng.pick(RELICS.filter((x) => x.tier === 2 && !g.s.relics.includes(x.id))); if (r) g.s.relics.push(r.id); } },
  { id: 'whet', name: '工匠赠礼', desc: '开局背包里有 3 块强化石', ach: 'daily', apply: (g) => (g.s.items = [...(g.s.items ?? []), 'whet', 'whet', 'whet']) },
  { id: 'potion', name: '养生之道', desc: '开局最大生命 +100', ach: 'potion', apply: (g) => (g.s.bonusHp = (g.s.bonusHp ?? 0) + 100) },
  { id: 'scout', name: '识途老马', desc: '开局背包里有探路罗盘、烟雾弹和招募令', ach: 'star3', apply: (g) => (g.s.items = [...(g.s.items ?? []), 'scout', 'smoke', 'recruit']) },
  { id: 'cell', name: '宽敞棋匣', desc: '开局多解锁 2 个格子', ach: 'full_grid', apply: (g) => (g.s.pendingUnlocks += 2) },
  { id: 'ench', name: '附魔学徒', desc: '开局获得一个大型神秘附魔', ach: 'big_ench', apply: (g) => { g.grantEnchant(g.rng.pick(['poison', 'burn', 'heal', 'shield', 'haste', 'slow', 'freeze'] as const), 3); } },
  { id: 'exp', name: '老练旅人', desc: '开局直接 Lv3（多两个格子）', ach: 'flawless', apply: (g) => { g.gainExp(9); } },
  { id: 'star', name: '老友重逢', desc: '两个初始伙伴直接是精良品质', ach: 'champion', apply: (g) => { for (const u of g.s.board.slice(0, 2)) u.star = 2; } },
  { id: 'conf', name: '坚定信念', desc: '信心上限和初始信心 +1', ach: 'hard_win', apply: (g) => { g.s.bonusLives = (g.s.bonusLives ?? 0) + 1; g.s.confidence += 1; } },
  { id: 'ember', name: '噩梦余烬', desc: '开局获得一个随机传说秘宝', ach: 'nightmare_win', apply: (g) => { const r = g.rng.pick(RELICS.filter((x) => x.tier === 3 && !g.s.relics.includes(x.id))); if (r) g.s.relics.push(r.id); } },
  { id: 'hellfire', name: '地狱火种', desc: '三个初始伙伴都是精良品质，开局金币 +10、信心 +1', ach: 'hell_win', apply: (g) => { for (const u of g.s.board) u.star = 2; g.s.gold += 10; g.s.bonusLives = (g.s.bonusLives ?? 0) + 1; g.s.confidence += 1; } },
];

export const BLESSING_MAP = Object.fromEntries(BLESSINGS.map((b) => [b.id, b]));
export const blessingFor = (achId: string) => BLESSINGS.find((b) => b.ach === achId);
