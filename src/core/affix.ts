// 爬塔模式：伙伴品质（普通 / 蓝 / 紫 / 金）和随机词条
import type { Rng } from './rng';
import { CONFIG } from './config';
import type { Unit } from './types';

export type Quality = 0 | 1 | 2 | 3;
export type AffixKind = 'power' | 'haste' | 'crit' | 'critDmg' | 'flat' | 'guard' | 'vigor';
export interface Affix {
  k: AffixKind;
  v: number;
}

export const QUALITY_NAME = ['普通', '精良', '史诗', '传说'];
export const QUALITY_COLOR = ['#c9b89a', '#5aa8ff', '#c06bff', '#ffb43a'];
/** 品质的基础加成（爬塔没有星级，品质就是成长）：所有效果 +%、冷却倍率 */
export const QUALITY_POWER = [0, 30, 70, 130];
export const QUALITY_CD = [1, 0.96, 0.9, 0.82];
/** 价格倍率 */
export const QUALITY_PRICE = [1, 1.8, 3.2, 5.5];

/** 每种词条在 蓝 / 紫 / 金 品质下的取值区间 */
export const AFFIX_CFG: Record<AffixKind, { name: string; fmt: (v: number) => string; range: [number, number][] }> = {
  power: { name: '效果', fmt: (v) => `所有效果数值 +${v}%`, range: [[8, 15], [12, 22], [18, 32]] },
  haste: { name: '迅捷', fmt: (v) => `冷却 -${v}%`, range: [[5, 9], [8, 13], [11, 18]] },
  crit: { name: '精准', fmt: (v) => `暴击率 +${v}%`, range: [[6, 12], [10, 18], [15, 25]] },
  critDmg: { name: '致命', fmt: (v) => `暴击伤害 +${v}%`, range: [[20, 40], [35, 60], [50, 90]] },
  flat: { name: '锋利', fmt: (v) => `主效果每次 +${v}`, range: [[2, 4], [3, 6], [5, 9]] },
  guard: { name: '守护', fmt: (v) => `开战时主角获得 ${v} 护甲`, range: [[15, 30], [25, 45], [40, 70]] },
  vigor: { name: '活力', fmt: (v) => `主角最大生命 +${v}`, range: [[20, 40], [35, 60], [50, 90]] },
};
export const AFFIX_KINDS = Object.keys(AFFIX_CFG) as AffixKind[];

/** 词条好坏（0~1）：在本品质区间里的位置 */
export function affixRoll(a: Affix, q: Quality): number {
  const r = AFFIX_CFG[a.k].range[Math.max(0, q - 1)];
  return r[1] === r[0] ? 1 : Math.max(0, Math.min(1, (a.v - r[0]) / (r[1] - r[0])));
}

export function rollAffixValue(rng: Rng, k: AffixKind, q: Quality): number {
  const [lo, hi] = AFFIX_CFG[k].range[Math.max(0, q - 1)];
  return lo + Math.floor(rng.next() * (hi - lo + 1));
}

/** 按品质随机词条：蓝 1 条、紫 2 条、金 3 条，种类不重复 */
export function rollAffixes(rng: Rng, q: Quality): Affix[] {
  if (q <= 0) return [];
  return rng.sample(AFFIX_KINDS, q).map((k) => ({ k, v: rollAffixValue(rng, k, q) }));
}

/** 楼层越高，出高品质的几率越大 */
export function rollQuality(rng: Rng, floor: number, boost = 0): Quality {
  const f = floor + boost;
  const T = CONFIG.tower;
  const gold = Math.min(T.goldQualMax, T.goldQualBase + T.goldQualPer * f);
  const purple = Math.min(T.purpleQualMax, T.purpleQualBase + T.purpleQualPer * f);
  const blue = Math.min(T.blueQualMax, T.blueQualBase + T.blueQualPer * f);
  const x = rng.next();
  return x < gold ? 3 : x < gold + purple ? 2 : x < gold + purple + blue ? 1 : 0;
}

/** 按概率算出 n 个敌人里金 / 紫 / 蓝 / 白各几个（不掷骰子），按顺序返回品质（高的在前） */
export function qualPlan(floor: number, boost: number, n: number): Quality[] {
  const f = floor + boost;
  const T = CONFIG.tower;
  const gold = Math.min(T.goldQualMax, T.goldQualBase + T.goldQualPer * f);
  const purple = Math.min(T.purpleQualMax, T.purpleQualBase + T.purpleQualPer * f);
  const blue = Math.min(T.blueQualMax, T.blueQualBase + T.blueQualPer * f);
  const g = Math.round(n * gold), pu = Math.round(n * (gold + purple)), b = Math.round(n * (gold + purple + blue));
  return Array.from({ length: n }, (_, i) => (i < g ? 3 : i < pu ? 2 : i < b ? 1 : 0) as Quality);
}

export const affixesOf = (u: Unit): Affix[] => u.affixes ?? [];
export const qualityOf = (u: Unit): Quality => (u.qual ?? 0) as Quality;

export function affixText(a: Affix): string {
  return `${AFFIX_CFG[a.k].name}：${AFFIX_CFG[a.k].fmt(a.v)}`;
}

/** 词条整体评分（合成时保留更好的一组） */
export const affixScore = (list: Affix[], q: Quality) => list.reduce((n, a) => n + 0.5 + affixRoll(a, q), 0);

// ───────── 伙伴等级（爬塔） ─────────
export const unitMaxLv = () => CONFIG.tower.maxLevel;
/** 每级所有效果 +N%（见 CONFIG.tower.levelPct） */
export const unitLevelPct = (lv?: number) => Math.max(0, ((lv ?? 1) - 1) * CONFIG.tower.levelPct);
/** 升到下一级需要的经验 */
export const unitXpNeed = (lv: number) => 2 * (lv + 1);
