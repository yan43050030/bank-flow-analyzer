// 附魔：小 / 中 / 大三档。数值集中在这里，平衡时只改这里。
import type { EnchantKind, Unit } from './types';

export type EnchantLv = 1 | 2 | 3;
export const ENCHANT_LV_NAME: Record<EnchantLv, string> = { 1: '小型', 2: '中型', 3: '大型' };

/** 各效果折算成"伤害当量"的价值（与平衡预算一致：1 层剧毒 ≈ 8 点伤害） */
export const EFFECT_VALUE: Record<string, number> = { attack: 1, shield: 0.8, heal: 0.8, poison: 8, burn: 2.5, regen: 2, haste: 2.2, slow: 1.5, freeze: 2.5, detonate: 10 };

export const ENCHANT_CFG = {
  /** 剧毒 / 燃烧 / 治疗 / 护甲：把主效果威力的 N% 转成附魔效果（按价值折算） */
  share: { 1: 0.3, 2: 0.4, 3: 0.5 } as Record<EnchantLv, number>,
  /** 疾风：加速几个相邻伙伴、每个几秒 */
  haste: { 1: [1, 1], 2: [2, 1], 3: [3, 1] } as Record<EnchantLv, [number, number]>,
  slow: { 1: 1, 2: 1.5, 3: 2 } as Record<EnchantLv, number>,
  freeze: { 1: 0.5, 2: 0.8, 3: 1 } as Record<EnchantLv, number>,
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

export function enchantDesc(kind: EnchantKind, lv: EnchantLv = 3): string {
  const C = ENCHANT_CFG;
  switch (kind) {
    case 'poison': case 'burn': case 'heal': case 'shield':
      return `每次激活，把主效果 ${Math.round(C.share[lv] * 100)}% 的威力额外转为${SHARE_WORD[kind]}`;
    case 'haste': {
      const [n, s] = C.haste[lv];
      return `每次激活，为 ${n} 个相邻伙伴加速 ${s} 秒`;
    }
    case 'slow':
      return `每次激活，使 1 个敌方伙伴减速 ${C.slow[lv]} 秒`;
    case 'freeze':
      return `每次激活，冻结 1 个敌方伙伴 ${C.freeze[lv]} 秒`;
  }
}

export const enchantName = (kind: EnchantKind, lv: EnchantLv = 3) => `${ENCHANT_LV_NAME[lv]}${ENCHANT_BASE[kind].name}`;

export interface Ench {
  k: EnchantKind;
  lv: EnchantLv;
}

/** 附魔槽数 = 星级 */
export const enchantSlots = (star: number) => Math.max(1, Math.min(3, star));

/** 一个伙伴身上的附魔（兼容旧存档的单附魔字段） */
export function enchantsOf(u: Pick<Unit, 'enchants' | 'enchant' | 'enchantLv'>): Ench[] {
  if (u.enchants?.length) return u.enchants as Ench[];
  return u.enchant ? [{ k: u.enchant, lv: (u.enchantLv ?? 3) as EnchantLv }] : [];
}

/** 合并多份附魔：同种只留最高档，再按档次从高到低保留到槽数为止 */
export function mergeEnchants(list: Ench[], slots: number): Ench[] {
  const best = new Map<EnchantKind, EnchantLv>();
  for (const e of list) best.set(e.k, Math.max(best.get(e.k) ?? 0, e.lv) as EnchantLv);
  return [...best].map(([k, lv]) => ({ k, lv })).sort((a, b) => b.lv - a.lv).slice(0, slots);
}

/** 写回伙伴（统一用 enchants 字段） */
export function setEnchants(u: Unit, list: Ench[]) {
  delete u.enchant;
  delete u.enchantLv;
  if (list.length) u.enchants = list;
  else delete u.enchants;
}
