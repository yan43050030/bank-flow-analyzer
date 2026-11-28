// 敌人卡组主题：每个敌人随机套用一个主题，按主题挑伙伴和秘宝，阵容有明确打法，随机性也更强
import type { PartnerDef, Race, Style } from '../core/types';

export interface EnemyDeck {
  id: string;
  name: string;
  /** 伙伴权重倍率：符合主题的伙伴更容易被选中 */
  score: (p: PartnerDef) => number;
  /** 偏好的秘宝 */
  relics: string[];
  /** 主题所需的种族（本局没有这些种族时不会出现） */
  races?: Race[];
}

const has = (p: PartnerDef, s: Style) => (p.styles ?? []).includes(s);
const kinds = (p: PartnerDef) => p.actions.map((a) => a.kind);

export const ENEMY_DECKS: EnemyDeck[] = [
  { id: 'beast_rush', name: '兽群狂攻', races: ['beast'], relics: ['beast_fang', 'whetstone', 'eye'],
    score: (p) => (p.race === 'beast' ? 3 : 1) * (has(p, 'attack') ? 3 : 1) },
  { id: 'dragon_fire', name: '龙焰焚天', races: ['dragon'], relics: ['dragon_scale', 'oil'],
    score: (p) => (p.race === 'dragon' ? 3 : 1) * (has(p, 'burn') ? 3 : 1) },
  { id: 'poison_bog', name: '毒沼瘴气', relics: ['venom_vial', 'miasma'],
    score: (p) => (has(p, 'poison') ? 6 : has(p, 'regen') ? 1.5 : 1) },
  { id: 'gear_bomb', name: '齿轮自爆', races: ['mech'], relics: ['gearbox', 'whetstone'],
    score: (p) => (p.race === 'mech' ? 4 : 1) * (p.durability ? 2 : 1) },
  { id: 'garden', name: '不朽花园', races: ['plant'], relics: ['fertile_soil', 'herb', 'seed'],
    score: (p) => (p.race === 'plant' ? 3 : 1) * (has(p, 'regen') ? 3 : 1) },
  { id: 'frost_ctrl', name: '冰霜控场', relics: ['ice_crystal', 'mud_bell'],
    score: (p) => (kinds(p).some((k) => k === 'freeze' || k === 'slow') ? 6 : has(p, 'tempo') ? 2 : 1) },
  { id: 'haste_combo', name: '疾风连击', relics: ['feather', 'hourglass', 'chain'],
    score: (p) => (kinds(p).includes('haste') || p.triggers?.length ? 3 : 1) * (has(p, 'tempo') ? 2 : 1) },
  { id: 'iron_wall', name: '铁壁反甲', relics: ['tower_shield', 'emblem', 'heart'],
    score: (p) => (kinds(p).includes('shield') ? 5 : has(p, 'regen') ? 2 : 1) },
  { id: 'venom_flame', name: '毒火双修', relics: ['venom_vial', 'oil'],
    score: (p) => (has(p, 'poison') || has(p, 'burn') ? 4 : 1) * (has(p, 'mixed') ? 2 : 1) },
  { id: 'starlight', name: '星辉法阵', races: ['spirit'], relics: ['spirit_stone', 'eye'],
    score: (p) => (p.race === 'spirit' ? 4 : 1) },
  { id: 'titans', name: '巨像方阵', relics: ['titan_belt', 'heart'],
    score: (p) => (p.size === 'l' ? 5 : p.size === 'm' ? 2 : 0.6) },
  { id: 'swarm', name: '小鬼成群', relics: ['whetstone', 'chain', 'eye'],
    score: (p) => (p.size === 's' ? 4 : 0.5) },
  { id: 'crit_blade', name: '暴击刀阵', relics: ['eye', 'whetstone', 'fang'],
    score: (p) => (p.crit ? 6 : has(p, 'attack') ? 2 : 0.8) },
];
