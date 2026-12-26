import type { RelicEffect } from '../core/types';

/**
 * 战斗技能（v1.17）
 * - 主动：战斗中点主角头像旁的按钮施放，消耗 1 个技能点（开场 1 点，第 6 秒再攒 1 点，只攒一次；秘宝可以多攒）。
 * - 被动：带进每场战斗，一直生效。
 * 每个主角自带一个招牌主动技能；技能商店还能学 2 个主动、2 个被动。
 * 数值随主角等级成长（lv = 主角等级）。
 */
export type SkillKind = 'active' | 'passive';

export interface SkillDef {
  id: string;
  name: string;
  icon: string;
  kind: SkillKind;
  /** 招牌技能属于哪个主角（商店不卖） */
  hero?: string;
  /** 打法标签（商店推荐 / 说明用） */
  tag: 'guard' | 'attack' | 'poison' | 'burn' | 'tempo' | 'control' | 'cleanse' | 'heal';
  /** 全屏演出的主色 */
  color: string;
  desc: (lv: number) => string;
  passive?: (lv: number) => RelicEffect;
}

const r = (x: number) => Math.round(x);
const r1 = (x: number) => Math.round(x * 10) / 10;

/** 数值公式（battle.ts 和说明文字共用） */
export const SK = {
  keeperShieldPct: (lv: number) => r1(6 + 0.4 * lv),
  tamerSpeed: (lv: number) => r(12 + 1.2 * lv),
  alchPoison: (lv: number) => r(4 + 0.8 * lv),
  dragonBurn: (lv: number) => r(6 + 1.5 * lv),
  chronoFreeze: (lv: number) => r1(0.8 + 0.05 * lv),
  machProg: (lv: number) => r(20 + 1.5 * lv),
  warPct: (lv: number) => r(12 + 0.6 * lv),
  frostSecs: (lv: number) => r1(1.5 + 0.05 * lv),
  mendPct: (lv: number) => r1(5 + 0.3 * lv),
};
/** 技能持续时间（秒） */
export const SK_SECS = { tamer: 6, war: 5, douse: 4, antidote: 5, plague: 6 };
/** 第二个技能点攒满的时间（秒）、额外技能点的间隔 */
export const SKILL_CHARGE_T = 6;

export const SKILLS: SkillDef[] = [
  // ── 主角招牌 ──
  { id: 'sig_keeper', hero: 'keeper', name: '灯火庇护', icon: '🛡️', kind: 'active', tag: 'guard', color: '#ffd36a', desc: (lv) => `立刻获得最大生命 ${SK.keeperShieldPct(lv)}% 的护甲` },
  { id: 'sig_tamer', hero: 'tamer', name: '猎手号令', icon: '📯', kind: 'active', tag: 'attack', color: '#ff9a4a', desc: (lv) => `${SK_SECS.tamer} 秒内我方伙伴行动速度 +${SK.tamerSpeed(lv)}%（野兽翻倍）` },
  { id: 'sig_alch', hero: 'alchemist', name: '毒雾瓶', icon: '🧪', kind: 'active', tag: 'poison', color: '#7ee06a', desc: (lv) => `给敌方施加 ${SK.alchPoison(lv)} 层剧毒` },
  { id: 'sig_dragon', hero: 'dragonborn', name: '龙息', icon: '🔥', kind: 'active', tag: 'burn', color: '#ff6a3a', desc: (lv) => `给敌方施加 ${SK.dragonBurn(lv)} 层燃烧` },
  { id: 'sig_chrono', hero: 'chronomancer', name: '时停', icon: '⏳', kind: 'active', tag: 'control', color: '#9ad8ff', desc: (lv) => `冻结敌方全部伙伴 ${SK.chronoFreeze(lv)} 秒：它们的冷却停走、不能出手（燃烧、剧毒、首领技能照常结算，我方不受影响）` },
  { id: 'sig_mach', hero: 'machinist', name: '超载', icon: '⚙️', kind: 'active', tag: 'tempo', color: '#c0c8d8', desc: (lv) => `我方所有伙伴的冷却立刻前进 ${SK.machProg(lv)}%` },
  // ── 技能商店：主动 ──
  { id: 'war', name: '战意', icon: '⚔️', kind: 'active', tag: 'attack', color: '#ff7a5a', desc: (lv) => `${SK_SECS.war} 秒内我方伙伴的所有效果 +${SK.warPct(lv)}%` },
  { id: 'frost', name: '冰封', icon: '❄️', kind: 'active', tag: 'control', color: '#8fd8ff', desc: (lv) => `冻结敌方伤害最高的 2 个伙伴 ${SK.frostSecs(lv)} 秒` },
  { id: 'douse', name: '净火', icon: '💧', kind: 'active', tag: 'cleanse', color: '#6ac8ff', desc: () => `清除我方全部燃烧，${SK_SECS.douse} 秒内免疫燃烧` },
  { id: 'antidote', name: '避毒', icon: '🌿', kind: 'active', tag: 'cleanse', color: '#9be08a', desc: () => `清除我方全部剧毒，${SK_SECS.antidote} 秒内免疫剧毒` },
  { id: 'mend', name: '回春', icon: '💚', kind: 'active', tag: 'heal', color: '#7ef0a0', desc: (lv) => `恢复最大生命 ${SK.mendPct(lv)}% 的生命` },
  { id: 'plague', name: '毒发', icon: '☠️', kind: 'active', tag: 'poison', color: '#a6e05a', desc: () => `${SK_SECS.plague} 秒内敌方剧毒发作速度翻倍` },
  // ── 技能商店：被动 ──
  { id: 'corrode', name: '蚀毒', icon: '🦠', kind: 'passive', tag: 'poison', color: '#8ad05a', desc: () => '敌方抗毒 -30（最多降到 -15，剧毒伤害反而更高）', passive: () => ({ penPoison: 30 }) },
  { id: 'scorch', name: '焚抗', icon: '♨️', kind: 'passive', tag: 'burn', color: '#ff8a4a', desc: () => '敌方抗火 -30（最多降到 -15，燃烧伤害反而更高）', passive: () => ({ penBurn: 30 }) },
  { id: 'swift', name: '极速', icon: '💨', kind: 'passive', tag: 'poison', color: '#b0f070', desc: () => '极速 +25%：剧毒每 0.8 秒发作一次（原来 1 秒；极速总上限 43%，最快 0.7 秒）', passive: () => ({ poisonHaste: 25 }) },
  { id: 'guard', name: '坚甲', icon: '🪨', kind: 'passive', tag: 'guard', color: '#d8c08a', desc: () => '开战获得最大生命 8% 的护甲', passive: () => ({ startShieldPct: 8 }) },
  { id: 'keen', name: '锋锐', icon: '🗡️', kind: 'passive', tag: 'attack', color: '#ffb0a0', desc: () => '所有伙伴暴击率 +8%', passive: () => ({ critPlus: 8 }) },
  { id: 'focus', name: '凝神', icon: '🔮', kind: 'passive', tag: 'tempo', color: '#c8a0ff', desc: () => '第二个技能点提前 3 秒攒满（第 3 秒）', passive: () => ({ skillCharge: 3 }) },
];

/** 技能图标：有专属插画（skill_<id>）就用插画，没有就用 emoji */
export const skillIconHTML = (d: SkillDef, images: Record<string, string>) => images['skill_' + d.id] ? `<img class="sk-img" src="${images['skill_' + d.id]}" alt="" draggable="false">` : d.icon;
export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const SHOP_SKILLS = SKILLS.filter((s) => !s.hero);
export const heroSignature = (heroId: string) => SKILLS.find((s) => s.hero === heroId);
/** 技能商店栏位：学会的主动 2 个、被动 2 个 */
export const LEARN_ACTIVE_MAX = 2;
export const LEARN_PASSIVE_MAX = 2;
