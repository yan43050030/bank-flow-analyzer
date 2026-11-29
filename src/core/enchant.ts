// 附魔：小 / 中 / 大三档。数值集中在这里，平衡时只改这里。
import type { EnchantKind, Unit } from './types';

export type EnchantLv = 1 | 2 | 3;
export const ENCHANT_LV_NAME: Record<EnchantLv, string> = { 1: '小型', 2: '中型', 3: '大型' };

/** 各效果折算成"伤害当量"的价值（与平衡预算一致：1 层剧毒 ≈ 8 点伤害） */
export const EFFECT_VALUE: Record<string, number> = { attack: 1, shield: 0.8, heal: 0.8, poison: 8, burn: 2.5, regen: 2, haste: 2.2, slow: 1.5, freeze: 2.5, detonate: 10 };

export const ENCHANT_CFG = {
  /** 剧毒 / 燃烧 / 治疗 / 护甲：把主效果威力的 [最低, 最高] 比例转成附魔效果（按价值折算），施加时随机 */
  share: { 1: [0.2, 0.4], 2: [0.2, 0.6], 3: [0.4, 0.6] } as Record<EnchantLv, [number, number]>,
  /** 疾风：加速几个相邻伙伴；每个加速 [最低, 最高] 秒 */
  hasteCount: { 1: 1, 2: 2, 3: 3 } as Record<EnchantLv, number>,
  haste: { 1: [0.6, 1.4], 2: [0.6, 1.4], 3: [0.6, 1.4] } as Record<EnchantLv, [number, number]>,
  slow: { 1: [0.6, 1.4], 2: [0.6, 2.6], 3: [1.4, 2.6] } as Record<EnchantLv, [number, number]>,
  freeze: { 1: [0.3, 0.7], 2: [0.3, 1.3], 3: [0.7, 1.3] } as Record<EnchantLv, [number, number]>,
  /** 掷出完美（区间最高）/ 最低的概率 */
  perfectChance: 0.1,
  worstChance: 0.1,
  price: { 1: 4, 2: 6, 3: 8 } as Record<EnchantLv, number>,
  /** 神秘附魔：随机效果、随机档次 */
  mysteryPrice: 5,
  mysteryWeights: { 1: 45, 2: 35, 3: 20 } as Record<EnchantLv, number>,
};

export const ENCHANT_BASE: Record<EnchantKind, { name: string; icon: string; color: string }> = {
  poison: { name: '剧毒附魔', icon: '🟢', color: '#5fd35f' },
  burn: { name: '烈焰附魔', icon: '🟠', color: '#ff8a3d' },
  heal: { name: '生命附魔', icon: '💚', color: '#7dffb0' },
  shield: { name: '坚盾附魔', icon: '🔷', color: '#6fb6ff' },
  haste: { name: '疾风附魔', icon: '💨', color: '#e8f4ff' },
  slow: { name: '迟缓附魔', icon: '🟣', color: '#b07dff' },
  freeze: { name: '寒霜附魔', icon: '🧊', color: '#9be7ff' },
};

const SHARE_WORD: Record<string, string> = { poison: '剧毒', burn: '燃烧', heal: '治疗', shield: '护甲' };

/** 附魔的数值区间 */
export function enchantRange(kind: EnchantKind, lv: EnchantLv): [number, number] {
  const C = ENCHANT_CFG;
  switch (kind) {
    case 'poison': case 'burn': case 'heal': case 'shield': return C.share[lv];
    case 'haste': return C.haste[lv];
    case 'slow': return C.slow[lv];
    case 'freeze': return C.freeze[lv];
  }
}

/** 掷出的品质 q（0 = 区间最低，1 = 最高）对应的数值；旧存档没有 q 按中间值 */
export function enchantValue(e: { k: EnchantKind; lv: EnchantLv; q?: number }): number {
  const [a, b] = enchantRange(e.k, e.lv);
  return a + (b - a) * (e.q ?? 0.5);
}

/** 随机品质：10% 完美、10% 最低，其余均匀分布 */
export function rollQuality(rand: () => number): number {
  const r = rand();
  if (r < ENCHANT_CFG.worstChance) return 0;
  if (r > 1 - ENCHANT_CFG.perfectChance) return 1;
  return Math.round(rand() * 100) / 100;
}

const pct = (x: number) => Math.round(x * 100) + '%';
const sec = (x: number) => Math.round(x * 10) / 10 + ' 秒';

/** 附魔说明。给了 q 显示实际数值，否则显示区间 */
export function enchantDesc(kind: EnchantKind, lv: EnchantLv = 3, q?: number): string {
  const [a, b] = enchantRange(kind, lv);
  const isPct = kind === 'poison' || kind === 'burn' || kind === 'heal' || kind === 'shield';
  const f = isPct ? pct : sec;
  const v = q === undefined ? `${f(a)}~${f(b)}` : `${f(a + (b - a) * q)}${q >= 1 ? '（完美）' : q <= 0 ? '（最低）' : ''}`;
  switch (kind) {
    case 'poison': case 'burn': case 'heal': case 'shield':
      return `每次激活，把主效果 ${v} 的威力额外转为${SHARE_WORD[kind]}`;
    case 'haste':
      return `每次激活，为 ${ENCHANT_CFG.hasteCount[lv]} 个相邻伙伴加速 ${v}`;
    case 'slow':
      return `每次激活，使 1 个敌方伙伴减速 ${v}`;
    case 'freeze':
      return `每次激活，冻结 1 个敌方伙伴 ${v}`;
  }
}

/** 附魔不再分大小（旧存档里的小 / 大型照常生效，名字统一） */
export const enchantName = (kind: EnchantKind, _lv?: EnchantLv) => ENCHANT_BASE[kind].name;
/** 附魔品质百分比（统一区间里的位置） */
export const enchantQualityPct = (e: { k: EnchantKind; lv: EnchantLv; q?: number }) => {
  const [a, b] = enchantRange(e.k, 2);
  const v = enchantValue(e);
  return Math.round(Math.max(0, Math.min(1, (v - a) / Math.max(1e-9, b - a))) * 100);
};

export interface Ench {
  k: EnchantKind;
  lv: EnchantLv;
  /** 品质（0~1，施加时随机） */
  q?: number;
}

/** 附魔槽数 = 星级 */
/** 每个伙伴只有 1 个附魔位（新附魔覆盖旧的）；参数保留兼容旧调用 */
export const enchantSlots = (_star?: number) => 1;

/** 一个伙伴身上的附魔（兼容旧存档的单附魔字段） */
export function enchantsOf(u: Pick<Unit, 'enchants' | 'enchant' | 'enchantLv'>): Ench[] {
  if (u.enchants?.length) return u.enchants as Ench[];
  return u.enchant ? [{ k: u.enchant, lv: (u.enchantLv ?? 3) as EnchantLv }] : [];
}

/** 合并多份附魔：按档次 + 品质从高到低保留到槽数为止 */
export function mergeEnchants(list: Ench[], slots: number): Ench[] {
  // 同种附魔可以叠加（各占一个槽、各自生效）；槽不够时保留档次和品质最高的
  return [...list].sort((a, b) => b.lv + (b.q ?? 0.5) - (a.lv + (a.q ?? 0.5))).slice(0, slots);
}

/** 写回伙伴（统一用 enchants 字段） */
export function setEnchants(u: Unit, list: Ench[]) {
  delete u.enchant;
  delete u.enchantLv;
  if (list.length) u.enchants = list;
  else delete u.enchants;
}
