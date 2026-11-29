// 首领技能：故事首领、塔主、经典模式后期擂台对手带的被动 / 触发技能
export type TraitId = 'emberHide' | 'venomHide' | 'ironHide' | 'enrage' | 'warcry' | 'lastStand' | 'regrowth' | 'frostAura' | 'thorns' | 'purify';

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
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
export const isTrait = (x: unknown): x is TraitId => typeof x === 'string' && x in TRAITS;
