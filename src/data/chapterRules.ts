// 故事模式二周目：通关过一次之后，每章随机一条章节规则（敌我都受影响），让重玩不一样
import type { RelicEffect } from '../core/types';
import type { TraitId } from './bossTraits';

export interface ChapterRule {
  id: string;
  name: string;
  icon: string;
  desc: string;
  /** 本章所有敌人带的技能 */
  trait?: TraitId;
  /** 本章敌人的额外效果 */
  foeFx?: RelicEffect;
  /** 本章你的额外效果 */
  meFx?: RelicEffect;
  /** 敌人生命倍率 */
  foeHp?: number;
  /** 金币倍率 */
  gold?: number;
}

export const CHAPTER_RULES: ChapterRule[] = [
  { id: 'harvest', name: '丰收', icon: '🌾', desc: '本章金币 +30%，但敌人生命 +15%', foeHp: 1.15, gold: 1.3 },
  { id: 'gale', name: '狂风', icon: '🌪️', desc: '本章双方所有伙伴冷却 -12%，节奏更快', foeFx: { cdPct: 12 }, meFx: { cdPct: 12 } },
  { id: 'bloodmoon', name: '血月', icon: '🌕', desc: '本章敌人半血后狂怒（效果 +40%），金币 +20%', trait: 'enrage', gold: 1.2 },
  { id: 'thorn', name: '荆棘', icon: '🌵', desc: '本章敌人带荆棘反伤；你每场开战获得 40 护甲', trait: 'thorns', meFx: { startShield: 40 } },
  { id: 'frost', name: '寒雾', icon: '❄️', desc: '本章敌人会定时冻住你的伙伴；你的冰冻 / 减速效果 +0.5 秒', trait: 'frostAura', meFx: { freezePlus: 0.5, slowPlus: 0.5 } },
  { id: 'embers', name: '余烬', icon: '🔥', desc: '本章双方开战时都给对面 8 层燃烧', foeFx: { startEnemyBurn: 8 }, meFx: { startEnemyBurn: 8 } },
];
export const CHAPTER_RULE_MAP = Object.fromEntries(CHAPTER_RULES.map((r) => [r.id, r]));
