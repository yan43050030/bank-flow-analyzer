// 高塔器物：伙伴装备。一条基础效果 + 0~3 条随机词条（沿用伙伴词条池）。存在塔中仓库里，跨局保留。
import type { Rng } from './rng';
import type { Action, ActionKind } from './types';
import { AFFIX_CFG, rollAffixes, type Affix, type AffixKind, type Quality } from './affix';

export type GearBaseId = 'ember' | 'venom' | 'aegis' | 'mend' | 'gale' | 'edge' | 'swift' | 'eye' | 'heart' | 'might';

export interface Gear {
  id: string;
  base: GearBaseId;
  q: Quality;
  /** 强化等级 0~5：基础效果每级 +15% */
  lv: number;
  affixes: Affix[];
  /** 灯灵定制的器物：自定义名字 */
  name?: string;
}

interface GearBaseDef {
  name: string;
  /** game-icons 图标名 */
  art: string;
  /** 激活时额外的行动，或者一条词条 */
  action?: ActionKind;
  sel?: Action['sel'];
  affix?: AffixKind;
  /** 普通 / 精良 / 史诗 / 传说 的基础数值 */
  v: [number, number, number, number];
  text: (v: number) => string;
}

export const GEAR_BASES: Record<GearBaseId, GearBaseDef> = {
  ember: { name: '燃火护符', art: 'fire-ring', action: 'burn', v: [2, 3, 4, 6], text: (v) => `每次激活额外施加 ${v} 层燃烧` },
  venom: { name: '蛇牙吊坠', art: 'snake', action: 'poison', v: [1, 1, 2, 3], text: (v) => `每次激活额外施加 ${v} 层剧毒` },
  aegis: { name: '守望盾徽', art: 'shield-echoes', action: 'shield', v: [8, 12, 18, 26], text: (v) => `每次激活为主角加 ${v} 护甲` },
  mend: { name: '愈合绷带', art: 'healing', action: 'heal', v: [5, 8, 12, 18], text: (v) => `每次激活治疗主角 ${v}（随最大生命变强）` },
  gale: { name: '风行靴', art: 'feather', action: 'haste', sel: 'adjacent', v: [0.3, 0.4, 0.5, 0.7], text: (v) => `每次激活让相邻伙伴加速 ${v} 秒` },
  edge: { name: '磨锋石刃', art: 'stone-sphere', affix: 'flat', v: [3, 5, 7, 10], text: (v) => `主效果每次 +${v}` },
  swift: { name: '疾风沙漏', art: 'hourglass', affix: 'haste', v: [6, 9, 12, 16], text: (v) => `冷却 -${v}%` },
  eye: { name: '鹰眼单片镜', art: 'eye-target', affix: 'crit', v: [8, 12, 16, 22], text: (v) => `暴击率 +${v}%` },
  heart: { name: '活力宝石', art: 'heart-organ', affix: 'vigor', v: [30, 50, 80, 120], text: (v) => `主角最大生命 +${v}` },
  might: { name: '力量徽章', art: 'crown', affix: 'power', v: [8, 12, 18, 26], text: (v) => `所有效果数值 +${v}%` },
};
export const GEAR_BASE_IDS = Object.keys(GEAR_BASES) as GearBaseId[];
export const GEAR_MAX_LV = 5;
export const GEAR_QUALITY_NAME = ['普通', '精良', '史诗', '传说'];

/** 基础效果的当前数值（含强化） */
export function gearValue(g: Gear): number {
  const d = GEAR_BASES[g.base];
  const v = d.v[g.q] * (1 + 0.15 * g.lv);
  return d.action === 'haste' ? Math.round(v * 10) / 10 : Math.round(v);
}

export function gearName(g: Gear): string {
  return (g.name || GEAR_BASES[g.base].name) + (g.lv ? ` +${g.lv}` : '');
}

export function gearLines(g: Gear): string[] {
  return [GEAR_BASES[g.base].text(gearValue(g)), ...g.affixes.map((a) => AFFIX_CFG[a.k].fmt(a.v))];
}

/** 装到伙伴身上后变成的词条和额外行动 */
export function gearEffects(gs: Gear[] | undefined): { affixes: Affix[]; actions: Action[] } {
  const affixes: Affix[] = [];
  const actions: Action[] = [];
  for (const g of gs ?? []) {
    const d = GEAR_BASES[g.base];
    const v = gearValue(g);
    if (d.affix) affixes.push({ k: d.affix, v });
    if (d.action) actions.push({ kind: d.action, value: v, ...(d.sel ? { sel: d.sel } : {}) });
    affixes.push(...g.affixes);
  }
  return { affixes, actions };
}

/** 随机一件器物：楼层越高品质越好；prefer = 本区主题器物（更常出现） */
export function rollGear(rng: Rng, floor: number, opts: { minQ?: Quality; prefer?: GearBaseId[] } = {}): Gear {
  const x = rng.next();
  const legend = Math.min(0.2, 0.01 + floor * 0.003);
  const epic = Math.min(0.35, 0.05 + floor * 0.006);
  const rare = Math.min(0.5, 0.3 + floor * 0.004);
  let q = (x < legend ? 3 : x < legend + epic ? 2 : x < legend + epic + rare ? 1 : 0) as Quality;
  if (opts.minQ !== undefined && q < opts.minQ) q = opts.minQ;
  const base = opts.prefer?.length && rng.chance(0.6) ? rng.pick(opts.prefer) : rng.pick(GEAR_BASE_IDS);
  return { id: `g${Date.now().toString(36)}${Math.floor(rng.next() * 1e6).toString(36)}`, base, q, lv: 0, affixes: rollAffixes(rng, q) };
}

/** 强化价格（星砂）：+1 级 */
export const gearUpgradeCost = (g: Gear) => (g.q + 1) * 6 * (g.lv + 1);
/** 拆解得到的星砂 */
export const gearSalvage = (g: Gear) => (g.q + 1) * 4 + g.lv * 3;
/** 洗练一条词条的价格（星砂） */
export const gearRerollCost = (g: Gear) => (g.q + 1) * 5;
/** 伙伴的器物槽：史诗及以上 2 个 */
export const gearSlotsFor = (qual: number | undefined) => ((qual ?? 0) >= 2 ? 2 : 1);
