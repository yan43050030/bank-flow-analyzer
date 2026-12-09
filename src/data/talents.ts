// 灯油天赋：每局结束得到灯油，用来永久解锁开局加成（经典 / 故事 / 爬塔生效；每日、每周挑战和对战不生效）
import type { Game } from '../core/run';
import { RELICS } from './relics';
import { ENCHANT_KINDS } from '../core/run';

export interface Talent {
  id: string;
  name: string;
  icon: string;
  /** 每一级的效果说明 */
  desc: (lv: number) => string;
  /** 升到第 n 级的价格（下标 0 = 第 1 级） */
  cost: number[];
  apply: (g: Game, lv: number) => void;
}

export const TALENTS: Talent[] = [
  { id: 'purse', name: '启程盘缠', icon: 'coin', desc: (lv) => `开局金币 +${lv * 4}`, cost: [8, 16, 28], apply: (g, lv) => (g.s.gold += lv * 4) },
  { id: 'vigor', name: '强健体魄', icon: 'heart', desc: (lv) => `主角最大生命 +${lv * 40}`, cost: [8, 16, 28], apply: (g, lv) => (g.s.bonusHp = (g.s.bonusHp ?? 0) + lv * 40) },
  { id: 'study', name: '旅途见闻', icon: 'book', desc: (lv) => `开局经验 +${lv * 2}`, cost: [10, 20, 32], apply: (g, lv) => g.gainExp(lv * 2) },
  { id: 'whet', name: '工匠之友', icon: 'item_whet', desc: (lv) => `开局背包里有 ${lv} 块强化石`, cost: [12, 24], apply: (g, lv) => (g.s.items = [...(g.s.items ?? []), ...Array(lv).fill('whet')]) },
  { id: 'relic', name: '灯塔遗珍', icon: 'relic', desc: () => '开局获得一个随机普通秘宝', cost: [20], apply: (g) => { const r = g.rng.pick(RELICS.filter((x) => x.tier === 1 && !g.s.relics.includes(x.id))); if (r) g.s.relics.push(r.id); } },
  { id: 'rune', name: '符文学徒', icon: 'enchant', desc: () => '开局获得一次中型随机附魔（点选伙伴）', cost: [18], apply: (g) => g.grantEnchant(g.rng.pick(ENCHANT_KINDS), 2) },
  { id: 'resolve', name: '不灭信念', icon: 'st_shield', desc: () => '信心上限和初始信心 +1', cost: [45], apply: (g) => { g.s.bonusLives = (g.s.bonusLives ?? 0) + 1; g.s.confidence += 1; } },
];

export const TALENT_MAP = Object.fromEntries(TALENTS.map((t) => [t.id, t]));

export function applyTalents(g: Game, levels: Record<string, number>) {
  for (const t of TALENTS) {
    const lv = Math.min(levels[t.id] ?? 0, t.cost.length);
    if (lv > 0) t.apply(g, lv);
  }
}

/** 一局结束得到的灯油：经典按奖杯、故事按首领、爬塔按层数，通关额外奖励，难度越高越多 */
export function lampOilFor(g: Game, won: boolean): number {
  const mul = ({ easy: 0.6, normal: 1, hard: 1.4, nightmare: 1.8, hell: 2.4 } as Record<string, number>)[g.s.difficulty] ?? 1;
  const base = g.isTower ? g.s.trophies * 1.5 : g.isStory ? (g.s.bosses ?? 0) * 4 : g.s.trophies * 2;
  return Math.round((base + (won ? 10 : 0) + 2) * mul);
}

/**
 * v2.10 灯油补给：天赋学满以后灯油没处花。补给是一次性的——花灯油存下，下一局开局时用掉。
 * 每种最多存 3 份，经典 / 故事 / 爬塔生效（每日 / 每周挑战和对战不生效，和天赋一样）。
 */
export interface Boon { id: string; name: string; icon: string; cost: number; desc: string; /** 这一局用不上（例如爬塔没有引魂灯）就不消耗 */ ok?: (g: Game) => boolean; apply: (g: Game) => void }
export const BOON_MAX = 3;
export const BOONS: Boon[] = [
  { id: 'gold', name: '一袋盘缠', icon: 'coin', cost: 10, desc: '下一局开局金币 +8', apply: (g) => (g.s.gold += 8) },
  { id: 'stone', name: '升华石', icon: 'stone', cost: 12, desc: '下一局开局升华石 +1', ok: (g) => g.needStone, apply: (g) => g.gainStones(1) },
  { id: 'lantern', name: '引魂灯', icon: 'lantern', cost: 15, desc: '下一局开局引魂灯 +1（经典 / 故事）', ok: (g) => g.newFlow, apply: (g) => g.gainLanterns(1) },
  { id: 'shard', name: '传说碎片', icon: 'relic', cost: 25, desc: '下一局开局 1 片随机传说碎片（经典 / 故事）', ok: (g) => g.newFlow && !!g.legendPool().length, apply: (g) => { const id = g.rollShard(); if (id) g.gainShard(id); } },
];
/** 用掉存下的补给，返回用了哪些（说明用）；用不上的留到下一局 */
export function applyBoons(g: Game, boons: Record<string, number>): string[] {
  const used: string[] = [];
  for (const b of BOONS) {
    const n = Math.min(BOON_MAX, boons[b.id] ?? 0);
    if (!n || (b.ok && !b.ok(g))) continue;
    for (let i = 0; i < n; i++) b.apply(g);
    boons[b.id] = 0;
    used.push(n > 1 ? `${b.name}×${n}` : b.name);
  }
  return used;
}
