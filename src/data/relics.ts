import type { HeroDef, RelicDef } from '../core/types';

export const RELICS: RelicDef[] = [
  { id: 'whetstone', name: '磨刀石', icon: '🪨', art: 'stone-sphere', tier: 1, desc: '所有直接伤害 +3', effect: { attackPlus: 3 } },
  { id: 'hourglass', name: '沙漏', icon: '⏳', art: 'hourglass', tier: 2, desc: '所有伙伴冷却 -10%', effect: { cdPct: 10 } },
  { id: 'fang', name: '吸血牙', icon: '🦷', art: 'fangs', tier: 2, desc: '直接伤害的 10% 转为生命', effect: { lifesteal: 10 } },
  { id: 'emblem', name: '守灯徽记', icon: '🛡️', art: 'shield-echoes', tier: 1, desc: '开战获得 40 护甲', effect: { startShield: 40 } },
  { id: 'chain', name: '连环扣', icon: '⛓️', art: 'linked-rings', tier: 2, desc: '触发型伙伴数值 +50%', effect: { triggerPct: 50 } },
  { id: 'harp', name: '竖琴弦', icon: '🎻', art: 'harp', tier: 2, desc: '竖排伙伴冷却 -1 秒', effect: { vertCd: 1 } },
  { id: 'venom_vial', name: '毒液瓶', icon: '🧪', art: 'poison-bottle', tier: 1, desc: '每次施加剧毒额外 +1 层', effect: { poisonPlus: 1 } },
  { id: 'oil', name: '火油罐', icon: '🛢️', art: 'oil-drum', tier: 1, desc: '每次施加燃烧额外 +2 层', effect: { burnPlus: 2 } },
  { id: 'herb', name: '药草包', icon: '🌿', art: 'herbs-bundle', tier: 1, desc: '治疗与恢复效果 +30%', effect: { healPct: 30 } },
  { id: 'seed', name: '生命种子', icon: '🌱', art: 'plant-seed', tier: 1, desc: '开战获得 6 层恢复', effect: { startRegen: 6 } },
  { id: 'ice_crystal', name: '寒晶', icon: '❄️', art: 'crystal-cluster', tier: 2, desc: '冰冻时间 +0.5 秒', effect: { freezePlus: 0.5 } },
  { id: 'feather', name: '疾风羽', icon: '🪶', art: 'feather', tier: 1, desc: '加速效果 +0.5 秒', effect: { hastePlus: 0.5 } },
  { id: 'heart', name: '巨人之心', icon: '❤️', art: 'heart-organ', tier: 1, desc: '最大生命 +60', effect: { hpPlus: 60 } },
  { id: 'eye', name: '鹰眼', icon: '👁️', art: 'eye-target', tier: 2, desc: '所有伙伴暴击率 +10%', effect: { critPlus: 10 } },
  { id: 'miasma', name: '瘴气香炉', icon: '🏺', art: 'incense', tier: 2, desc: '开战给敌方施加 5 层剧毒', effect: { startEnemyPoison: 5 } },
  { id: 'tower_shield', name: '塔盾', icon: '🧱', art: 'tower-flag', tier: 2, desc: '护甲效果 +30%', effect: { shieldPct: 30 } },
  { id: 'titan_belt', name: '泰坦腰带', icon: '🎗️', art: 'belt', tier: 3, desc: '大型伙伴数值 +30%', effect: { bigValuePct: 30 } },
  { id: 'mud_bell', name: '泥铃', icon: '🔔', art: 'ringing-bell', tier: 1, desc: '减速效果 +0.5 秒', effect: { slowPlus: 0.5 } },
  // 种族秘宝
  { id: 'dragon_scale', name: '龙鳞', icon: '🐉', art: 'dragon-shield', tier: 2, desc: '龙族伙伴数值 +25%', effect: { dragonPct: 25 } },
  { id: 'gearbox', name: '备用齿轮箱', icon: '⚙️', art: 'gears', tier: 2, desc: '机械耐久 +1，自毁效果 +30%', effect: { mechDurability: 1, deathPct: 30 } },
  { id: 'fertile_soil', name: '沃土', icon: '🌱', art: 'flower-pot', tier: 2, desc: '植物伙伴数值 +25%', effect: { plantPct: 25 } },
  { id: 'beast_fang', name: '兽牙项链', icon: '🦴', art: 'primitive-necklace', tier: 2, desc: '野兽伙伴冷却 -12%', effect: { beastCdPct: 12 } },
  { id: 'spirit_stone', name: '灵石', icon: '💎', art: 'crystal-ball', tier: 2, desc: '灵族伙伴数值 +25%', effect: { spiritPct: 25 } },
];

export const RELIC_MAP: Record<string, RelicDef> = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const HEROES: HeroDef[] = [
  {
    id: 'keeper', name: '守灯人', icon: '🏮', art: 'lantern-flame', hp: 260,
    desc: '恢复流：开战 35 护甲；溢出的治疗与恢复 60% 转为护甲', lv5: 'Lv5：每获得 20 点护甲，对敌方造成 6 点伤害',
    effect: { startShield: 35, overhealShield: 60 }, lv5Effect: { shieldReflect: 6 },
  },
  {
    id: 'tamer', name: '驯兽人', icon: '🪃', art: 'wolf-howl', hp: 235,
    desc: '攻击流：野兽冷却 -12%，暴击率 +10%', lv5: 'Lv5：野兽每第 4 次激活连发一次',
    effect: { beastCdPct: 12, beastCrit: 10 }, lv5Effect: { beastRecast: 4 },
  },
  {
    id: 'alchemist', name: '炼毒师', icon: '⚗️', art: 'bubbling-flask', hp: 240,
    desc: '剧毒流：每次施加剧毒 +1 层；开战给敌方 4 层剧毒', lv5: 'Lv5：敌方剧毒 ≥20 层时，每秒额外受到最大生命 2% 的伤害',
    effect: { poisonPlus: 1, startEnemyPoison: 4 }, lv5Effect: { poisonHpPct: 2 },
  },
  {
    id: 'dragonborn', name: '龙裔', icon: '🐉', art: 'horned-helm', hp: 250,
    desc: '燃烧流：每次施加燃烧 +2 层，龙族数值 +10%', lv5: 'Lv5：龙族每次激活，引爆敌方 30% 的燃烧（每层 2 点伤害）',
    effect: { burnPlus: 2, dragonPct: 10 }, lv5Effect: { dragonDetonate: 30 },
  },
  {
    id: 'chronomancer', name: '时序法师', icon: '⏳', art: 'stopwatch', hp: 230,
    desc: '节奏流：加速效果 +50%，所有伙伴冷却 -6%', lv5: 'Lv5：开战时冻结敌方全部伙伴 1.5 秒',
    effect: { hastePct: 50, cdPct: 6 }, lv5Effect: { startFreezeAll: 1.5 },
  },
  {
    id: 'machinist', name: '机关师', icon: '🔧', art: 'gear-hammer', hp: 265,
    desc: '机械：机械数值 +20%，耐久 +1，自毁效果 +30%', lv5: 'Lv5：亡语生成的伙伴 +1 星',
    effect: { mechPct: 20, mechDurability: 1, deathPct: 30, cdPct: 4 }, lv5Effect: { tokenStar: 1 },
  },
];

export const HERO_MAP: Record<string, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h]));
