import type { HeroDef, RelicDef } from '../core/types';

export const RELICS: RelicDef[] = [
  { id: 'whetstone', name: '磨刀石', icon: '🪨', tier: 1, desc: '所有直接伤害 +3', effect: { attackPlus: 3 } },
  { id: 'hourglass', name: '沙漏', icon: '⏳', tier: 2, desc: '所有伙伴冷却 -10%', effect: { cdPct: 10 } },
  { id: 'fang', name: '吸血牙', icon: '🦷', tier: 2, desc: '直接伤害的 10% 转为生命', effect: { lifesteal: 10 } },
  { id: 'emblem', name: '守灯徽记', icon: '🛡️', tier: 1, desc: '开战获得 40 护甲', effect: { startShield: 40 } },
  { id: 'chain', name: '连环扣', icon: '⛓️', tier: 2, desc: '触发型伙伴数值 +50%', effect: { triggerPct: 50 } },
  { id: 'harp', name: '竖琴弦', icon: '🎻', tier: 2, desc: '竖排伙伴冷却 -1 秒', effect: { vertCd: 1 } },
  { id: 'venom_vial', name: '毒液瓶', icon: '🧪', tier: 1, desc: '每次施加剧毒额外 +1 层', effect: { poisonPlus: 1 } },
  { id: 'oil', name: '火油罐', icon: '🛢️', tier: 1, desc: '每次施加燃烧额外 +2 层', effect: { burnPlus: 2 } },
  { id: 'herb', name: '药草包', icon: '🌿', tier: 1, desc: '治疗与恢复效果 +30%', effect: { healPct: 30 } },
  { id: 'seed', name: '生命种子', icon: '🌱', tier: 1, desc: '开战获得 6 层恢复', effect: { startRegen: 6 } },
  { id: 'ice_crystal', name: '寒晶', icon: '❄️', tier: 2, desc: '冰冻时间 +0.5 秒', effect: { freezePlus: 0.5 } },
  { id: 'feather', name: '疾风羽', icon: '🪶', tier: 1, desc: '加速效果 +0.5 秒', effect: { hastePlus: 0.5 } },
  { id: 'heart', name: '巨人之心', icon: '❤️', tier: 1, desc: '最大生命 +60', effect: { hpPlus: 60 } },
  { id: 'eye', name: '鹰眼', icon: '👁️', tier: 2, desc: '所有伙伴暴击率 +10%', effect: { critPlus: 10 } },
  { id: 'miasma', name: '瘴气香炉', icon: '🏺', tier: 2, desc: '开战给敌方施加 5 层剧毒', effect: { startEnemyPoison: 5 } },
  { id: 'tower_shield', name: '塔盾', icon: '🧱', tier: 2, desc: '护甲效果 +30%', effect: { shieldPct: 30 } },
  { id: 'titan_belt', name: '泰坦腰带', icon: '🎗️', tier: 3, desc: '大型伙伴数值 +30%', effect: { bigValuePct: 30 } },
  { id: 'mud_bell', name: '泥铃', icon: '🔔', tier: 1, desc: '减速效果 +0.5 秒', effect: { slowPlus: 0.5 } },
];

export const RELIC_MAP: Record<string, RelicDef> = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const HEROES: HeroDef[] = [
  {
    id: 'keeper', name: '守灯人', icon: '🏮', hp: 260,
    desc: '开战获得 30 护甲', lv5: 'Lv5：护甲效果 +40%',
    effect: { startShield: 30 }, lv5Effect: { shieldPct: 40 },
  },
  {
    id: 'tamer', name: '驯兽人', icon: '🪃', hp: 230,
    desc: '小型伙伴冷却 -15%', lv5: 'Lv5：额外解锁 1 个格子',
    effect: { smallCdPct: 15 }, lv5Effect: {}, extraCellAt5: true,
  },
  {
    id: 'alchemist', name: '炼毒师', icon: '⚗️', hp: 240,
    desc: '剧毒 +1 层、燃烧 +1 层', lv5: 'Lv5：开战给敌方施加 6 层剧毒',
    effect: { poisonPlus: 1, burnPlus: 1 }, lv5Effect: { startEnemyPoison: 6 },
  },
];

export const HERO_MAP: Record<string, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h]));
