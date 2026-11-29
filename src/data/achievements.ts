// 成就：每局结束时检查
import type { Game } from '../core/run';
import { HEROES } from './relics';
import { partnerDef } from './partners';
import { enchantsOf } from '../core/enchant';

export interface AchCtx {
  g: Game;
  won: boolean;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  check: (c: AchCtx) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_win', name: '初次凯旋', desc: '第一次通关（任意模式）', check: (c) => c.won },
  { id: 'story_clear', name: '点灯人', desc: '通关故事模式', check: (c) => c.won && c.g.isStory },
  { id: 'hard_win', name: '迎难而上', desc: '在困难或更高难度通关', check: (c) => c.won && (c.g.s.difficulty === 'hell' || c.g.s.difficulty === 'hard' || c.g.s.difficulty === 'nightmare') },
  { id: 'nightmare_win', name: '噩梦行者', desc: '在噩梦或地狱难度通关', check: (c) => c.won && (c.g.s.difficulty === 'nightmare' || c.g.s.difficulty === 'hell') },
  { id: 'hell_win', name: '地狱归来', desc: '在地狱难度通关', check: (c) => c.won && c.g.s.difficulty === 'hell' },
  { id: 'champion', name: '弑冠者', desc: '击败一支冠军阵容', check: (c) => !!c.g.s.championBeaten },
  { id: 'daily', name: '今日事今日毕', desc: '通关一次每日挑战', check: (c) => c.won && !!c.g.s.daily },
  { id: 'flawless', name: '信心满满', desc: '以满信心通关', check: (c) => c.won && c.g.s.confidence >= 5 },
  { id: 'star3', name: '三星闪耀', desc: '通关时阵上有 ★3 伙伴', check: (c) => c.won && c.g.s.board.some((u) => u.star === 3) },
  { id: 'full_grid', name: '满格出击', desc: '一局里解锁全部 15 个格子', check: (c) => c.g.s.cells.length >= 15 },
  { id: 'big_ench', name: '附魔大师', desc: '阵上同时有 3 个大型附魔', check: (c) => c.g.s.board.reduce((n, u) => n + enchantsOf(u).filter((e) => e.lv === 3).length, 0) >= 3 },
  { id: 'potion', name: '药罐子', desc: '一局里喝下 5 瓶生命药剂', check: (c) => (c.g.s.potions ?? 0) >= 5 },
  { id: 'mono', name: '纯血羁绊', desc: '通关时阵上 5 个以上伙伴全是同一种族', check: (c) => c.won && c.g.s.board.length >= 5 && new Set(c.g.s.board.map((u) => partnerDef(u.defId).race)).size === 1 },
  ...HEROES.map((h) => ({ id: 'hero_' + h.id, name: `${h.name}的传说`, desc: `用${h.name}通关`, check: (c: AchCtx) => c.won && c.g.s.heroId === h.id })),
];

/** 返回本局新解锁的成就 */
export function checkAchievements(ctx: AchCtx, have: string[]): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !have.includes(a.id) && a.check(ctx));
}
