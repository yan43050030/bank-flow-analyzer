import type { Action, ActionKind, Buff, PartnerDef, Star, Trigger } from './types';
import { CONFIG } from './config';

const TIME_KINDS: ActionKind[] = ['haste', 'slow', 'freeze'];

export const VALUE_MULT: Record<Star, number> = { 1: 1, 2: 1.7, 3: 3.2 };
export const TIME_MULT: Record<Star, number> = { 1: 1, 2: 1.2, 3: 1.6 };
export const CD_MULT: Record<Star, number> = { 1: 1, 2: 0.92, 3: 0.8 };
export const BUFF_MULT: Record<Star, number> = { 1: 1, 2: 1.5, 3: 2.4 };

export const isTimeKind = (k: ActionKind) => TIME_KINDS.includes(k);

export function round1(x: number) {
  return Math.round(x * 10) / 10;
}

export function scaleAction(a: Action, star: Star, extraPct = 0, starMult?: [number, number, number]): Action {
  const time = isTimeKind(a.kind);
  const sm = !time && starMult ? starMult[star - 1] : time ? TIME_MULT[star] : VALUE_MULT[star];
  // 撕裂按敌人最大生命算，本身就跟着进度涨：等级 / 品质只给一半成长
  const m = sm * (time ? 1 : 1 + (a.kind === 'rend' ? extraPct / 2 : extraPct) / 100);
  const value = time ? round1(a.value * m) : Math.max(1, Math.round(a.value * m));
  return { ...a, value };
}

/** 百分比类加成（暴击率、暴击伤害、冷却、碎甲）：不跟着伙伴的等级 / 品质放大 */
const PCT_STATS = new Set(['crit', 'critDmg', 'cdPct', 'shred', 'atkPct']);

/**
 * 加成数值：按星级放大；固定数值的加成（伤害 / 剧毒 / 燃烧 / 治疗 / 护甲……）还跟着加成者自己的成长放大
 * （品质、等级、强化词条、秘宝的全体效果 +%，v2.3），否则辅助伙伴到后期会被攻击伙伴甩开
 */
export function scaleBuff(b: Buff, star: Star, extraPct = 0): Buff {
  const time = isTimeKind(b.stat as ActionKind);
  const grow = time || PCT_STATS.has(b.stat) ? 1 : 1 + (extraPct * CONFIG.buffGrow) / 100;
  const m = BUFF_MULT[star] * grow;
  return { ...b, amount: time ? round1(b.amount * m) : Math.round(b.amount * m) };
}

export function scaleTrigger(t: Trigger, star: Star, extraPct = 0): Trigger {
  return {
    ...t,
    actions: t.actions?.map((a) => scaleAction(a, star, extraPct)),
    buffs: t.buffs?.map((b) => scaleBuff(b, star, extraPct)),
  };
}

export function scaledCd(def: PartnerDef, star: Star): number | undefined {
  return def.cd === undefined ? undefined : round1(def.cd * CD_MULT[star]);
}

export function isDamageDef(def: PartnerDef) {
  const all = [...def.actions, ...(def.triggers ?? []).flatMap((t) => t.actions ?? [])];
  return all.some((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn' || a.kind === 'rend');
}

export function hasKind(def: PartnerDef, kind: ActionKind) {
  const all = [...def.actions, ...(def.triggers ?? []).flatMap((t) => t.actions ?? [])];
  return all.some((a) => a.kind === kind);
}

/** 伙伴的主类型（用于配色和分类显示） */
export function mainKind(def: PartnerDef): ActionKind | 'passive' {
  const a = def.actions[0] ?? def.triggers?.find((t) => t.actions?.length)?.actions?.[0];
  return a ? a.kind : 'passive';
}
