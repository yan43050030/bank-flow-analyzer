// 首领技能：故事首领、塔主、经典模式后期擂台对手带的被动 / 触发技能
export type TraitId = 'emberHide' | 'venomHide' | 'ironHide' | 'enrage' | 'warcry' | 'lastStand' | 'regrowth' | 'frostAura' | 'thorns' | 'purify'
  | 'quench' | 'antidote' | 'bulwark' | 'mirror' | 'sunder' | 'wither' | 'steadfast';

export interface TraitDef {
  id: TraitId;
  name: string;
  icon: string;
  desc: string;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  emberHide: { id: 'emberHide', name: '熔岩之躯', icon: '🔥', desc: '受到的燃烧伤害 -50%' },
  venomHide: { id: 'venomHide', name: '百毒不侵', icon: '☠️', desc: '受到的剧毒伤害 -50%' },
  ironHide: { id: 'ironHide', name: '铁甲', icon: '🛡️', desc: '受到的直接攻击伤害 -20%' },
  enrage: { id: 'enrage', name: '狂怒', icon: '💢', desc: '生命低于 50% 时，所有伙伴的效果 +40%（一次）' },
  warcry: { id: 'warcry', name: '战吼', icon: '📯', desc: '开战时所有伙伴的冷却立刻前进 1.5 秒' },
  lastStand: { id: 'lastStand', name: '背水一战', icon: '🧱', desc: '生命低于 30% 时，获得最大生命 25% 的护甲（一次）' },
  regrowth: { id: 'regrowth', name: '再生', icon: '🌿', desc: '每 4 秒恢复最大生命的 3%' },
  frostAura: { id: 'frostAura', name: '寒霜光环', icon: '❄️', desc: '每 7 秒冰冻对方一个伙伴 1.5 秒' },
  thorns: { id: 'thorns', name: '荆棘', icon: '🌵', desc: '受到直接攻击时，反弹 25% 的伤害' },
  purify: { id: 'purify', name: '净化', icon: '✨', desc: '每 5 秒清除自身 40% 的燃烧和剧毒' },
  // ── 克制技能：专门针对某一种打法（地狱首领会挑克制你主力打法的那个） ──
  quench: { id: 'quench', name: '灭火', icon: '💧', desc: '身上燃烧达到 30 层时全部熄灭（每场 2 次）' },
  antidote: { id: 'antidote', name: '解毒', icon: '🧪', desc: '身上剧毒达到 25 层时全部解除（每场 2 次）' },
  bulwark: { id: 'bulwark', name: '坚壁', icon: '🏯', desc: '受到超过最大生命 6% 的单次攻击或引爆时，获得这次伤害 50% 的护甲' },
  mirror: { id: 'mirror', name: '钝刺', icon: '🪞', desc: '受到的反伤 -60%' },
  sunder: { id: 'sunder', name: '破甲', icon: '🔨', desc: '对方获得的护甲 -30%' },
  wither: { id: 'wither', name: '枯萎', icon: '🥀', desc: '对方受到的治疗和恢复 -40%' },
  steadfast: { id: 'steadfast', name: '不动', icon: '⛰️', desc: '己方伙伴受到的冰冻 / 减速时长减半' },
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
/** 克制技能只按需出现，不进普通随机池（否则随机首领太针对） */
export const COUNTER_TRAITS: TraitId[] = ['quench', 'antidote', 'bulwark', 'mirror', 'sunder', 'wither', 'steadfast'];
export const RANDOM_TRAITS: TraitId[] = TRAIT_IDS.filter((t) => !COUNTER_TRAITS.includes(t));
export const isTrait = (x: unknown): x is TraitId => typeof x === 'string' && x in TRAITS;
