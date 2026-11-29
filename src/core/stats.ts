import type { Action, ActionKind, Buff, PartnerDef, Star, Trigger } from './types';

const TIME_KINDS: ActionKind[] = ['haste', 'slow', 'freeze'];

export const VALUE_MULT: Record<Star, number> = { 1: 1, 2: 1.7, 3: 3.4 };
export const TIME_MULT: Record<Star, number> = { 1: 1, 2: 1.2, 3: 1.6 };
export const CD_MULT: Record<Star, number> = { 1: 1, 2: 0.92, 3: 0.75 };
export const BUFF_MULT: Record<Star, number> = { 1: 1, 2: 1.5, 3: 2.4 };

export const isTimeKind = (k: ActionKind) => TIME_KINDS.includes(k);

export function round1(x: number) {
  return Math.round(x * 10) / 10;
}

export function scaleAction(a: Action, star: Star, extraPct = 0, starMult?: [number, number, number]): Action {
  const time = isTimeKind(a.kind);
  const sm = !time && starMult ? starMult[star - 1] : time ? TIME_MULT[star] : VALUE_MULT[star];
  const m = sm * (time ? 1 : 1 + extraPct / 100);
  const value = time ? round1(a.value * m) : Math.max(1, Math.round(a.value * m));
  return { ...a, value };
}

export function scaleBuff(b: Buff, star: Star): Buff {
  const time = isTimeKind(b.stat as ActionKind);
  const m = BUFF_MULT[star];
  return { ...b, amount: time ? round1(b.amount * m) : Math.round(b.amount * m) };
}

export function scaleTrigger(t: Trigger, star: Star, extraPct = 0): Trigger {
  return {
    ...t,
    actions: t.actions?.map((a) => scaleAction(a, star, extraPct)),
    buffs: t.buffs?.map((b) => scaleBuff(b, star)),
  };
}

export function scaledCd(def: PartnerDef, star: Star): number | undefined {
  return def.cd === undefined ? undefined : round1(def.cd * CD_MULT[star]);
}

export function isDamageDef(def: PartnerDef) {
  const all = [...def.actions, ...(def.triggers ?? []).flatMap((t) => t.actions ?? [])];
  return all.some((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn');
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
