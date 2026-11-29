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
  { id: 'gold', name: '启程盘缠', desc: '开局金币 +3', ach: 'first_win', apply: (g) => (g.s.gold += 3) },
  { id: 'relic', name: '灯塔遗物', desc: '开局获得一个随机普通秘宝', ach: 'story_clear', apply: (g) => { const r = g.rng.pick(RELICS.filter((x) => x.tier === 1 && !g.s.relics.includes(x.id))); if (r) g.s.relics.push(r.id); } },
  { id: 'conf', name: '坚定信念', desc: '信心上限和初始信心 +1', ach: 'hard_win', apply: (g) => { g.s.bonusLives = 1; g.s.confidence += 1; } },
  { id: 'star', name: '老友重逢', desc: '一个初始伙伴直接是精良品质', ach: 'champion', apply: (g) => { const u = g.s.board[0]; if (u) u.star = 2; } },
  { id: 'whet', name: '工匠赠礼', desc: '开局背包里有 2 块强化石', ach: 'daily', apply: (g) => (g.s.items = [...(g.s.items ?? []), 'whet', 'whet']) },
  { id: 'exp', name: '老练旅人', desc: '开局直接 Lv2（多一个格子）', ach: 'flawless', apply: (g) => { g.gainExp(3); } },
  { id: 'cell', name: '宽敞棋匣', desc: '开局多解锁 1 个格子', ach: 'full_grid', apply: (g) => (g.s.pendingUnlocks += 1) },
  { id: 'ench', name: '附魔学徒', desc: '开局获得一个中型神秘附魔', ach: 'big_ench', apply: (g) => { g.grantEnchant(g.rng.pick(['poison', 'burn', 'heal', 'shield', 'haste', 'slow', 'freeze'] as const), 2); } },
  { id: 'potion', name: '养生之道', desc: '开局最大生命 +40', ach: 'potion', apply: (g) => (g.s.bonusHp = (g.s.bonusHp ?? 0) + 40) },
  { id: 'scout', name: '识途老马', desc: '开局背包里有探路罗盘和烟雾弹', ach: 'star3', apply: (g) => (g.s.items = [...(g.s.items ?? []), 'scout', 'smoke']) },
];

export const BLESSING_MAP = Object.fromEntries(BLESSINGS.map((b) => [b.id, b]));
export const blessingFor = (achId: string) => BLESSINGS.find((b) => b.ach === achId);
