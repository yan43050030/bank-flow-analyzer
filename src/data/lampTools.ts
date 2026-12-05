// 随身灯器（v2.3，先在高塔试）：主角秘宝之外随身带的一件可成长道具。
// 最多带 3 盏，同时只点亮 1 盏；点亮的那盏打赢就涨经验、最高 5 级。随时可以换着点，用来针对不同区的敌人。
import type { RelicEffect } from '../core/types';

export interface LampToolDef {
  id: string;
  name: string;
  icon: string;
  /** 一句话：克制什么 */
  vs: string;
  /** 1~5 级的效果 */
  fx: (lv: number) => RelicEffect;
  desc: (lv: number) => string;
}

const L = (arr: number[], lv: number) => arr[Math.max(0, Math.min(arr.length - 1, lv - 1))];

export const LAMP_TOOLS: LampToolDef[] = [
  {
    id: 'lt_pierce', name: '破甲灯', icon: '🔨', vs: '克制护甲厚的敌人（齿轮工坊、带盾阵容）',
    fx: (lv) => ({ pierce: L([3, 5, 8, 11, 15], lv), shred: L([20, 30, 40, 55, 70], lv) }),
    desc: (lv) => `穿甲 ${L([3, 5, 8, 11, 15], lv)}：每下直接攻击额外打碎 ${L([3, 5, 8, 11, 15], lv)} 点护甲；碎甲 ${L([20, 30, 40, 55, 70], lv)}%：打在护甲上的伤害 +${L([20, 30, 40, 55, 70], lv)}%`,
  },
  {
    id: 'lt_grievous', name: '断愈灯', icon: '🩸', vs: '克制会回血的敌人（植物、治疗阵容）',
    fx: (lv) => ({ critPlus: L([4, 6, 8, 10, 12], lv), grievous: L([20, 25, 30, 35, 40], lv) }),
    desc: (lv) => `暴击率 +${L([4, 6, 8, 10, 12], lv)}%；暴击附带 ${L([20, 25, 30, 35, 40], lv)}% 重伤（敌方受到的治疗减少）`,
  },
  {
    id: 'lt_antidote', name: '避毒灯', icon: '🌿', vs: '克制剧毒（毒沼地宫、毒系阵容）',
    fx: (lv) => ({ resPoison: L([20, 28, 36, 44, 55], lv) }),
    desc: (lv) => `抗毒 +${L([20, 28, 36, 44, 55], lv)}%（受到的剧毒伤害减少）`,
  },
  {
    id: 'lt_firewall', name: '避火灯', icon: '🧊', vs: '克制燃烧（熔岩回廊、火系阵容）',
    fx: (lv) => ({ resBurn: L([20, 28, 36, 44, 55], lv) }),
    desc: (lv) => `抗火 +${L([20, 28, 36, 44, 55], lv)}%（受到的燃烧伤害减少）`,
  },
  {
    id: 'lt_steady', name: '定神灯', icon: '🧭', vs: '克制冰冻、减速（幽魂书库、控制阵容）',
    fx: (lv) => ({ resCtrl: L([15, 22, 30, 38, 45], lv), cdPct: L([0, 2, 3, 4, 5], lv) }),
    desc: (lv) => `抗控 +${L([15, 22, 30, 38, 45], lv)}%${lv >= 2 ? `；冷却 -${L([0, 2, 3, 4, 5], lv)}%` : ''}`,
  },
  {
    id: 'lt_edge', name: '锋芒灯', icon: '⚔️', vs: '什么都打：直接伤害更高',
    fx: (lv) => ({ attackPct: L([5, 8, 11, 14, 18], lv) }),
    desc: (lv) => `直接伤害 +${L([5, 8, 11, 14, 18], lv)}%`,
  },
  {
    id: 'lt_heart', name: '护心灯', icon: '🛡️', vs: '克制爆发（塔顶狂怒、开局猛攻）',
    fx: (lv) => ({ startShieldPct: L([5, 7, 9, 11, 14], lv), hpPct: L([0, 3, 5, 7, 9], lv) }),
    desc: (lv) => `开战获得最大生命 ${L([5, 7, 9, 11, 14], lv)}% 的护甲${lv >= 2 ? `；最大生命 +${L([0, 3, 5, 7, 9], lv)}%` : ''}`,
  },
];

export const LAMP_TOOL_MAP: Record<string, LampToolDef> = Object.fromEntries(LAMP_TOOLS.map((t) => [t.id, t]));
export const LAMP_TOOL_MAX_LV = 5;
