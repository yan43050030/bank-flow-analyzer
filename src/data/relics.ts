import type { HeroDef, RelicDef } from '../core/types';

export const RELICS: RelicDef[] = [
  { id: 'whetstone', name: '磨刀石', icon: '🪨', art: 'stone-sphere', tier: 1, desc: '所有直接伤害 +15%', effect: { attackPct: 15 } },
  { id: 'rend_blade', name: '裂伤刃', icon: '🗡️', art: 'broken-heart', tier: 2, desc: '所有伙伴暴击率 +10%；暴击时附带 20% 重伤（敌方 4 秒内受到的治疗 / 恢复 -20%）', effect: { critPlus: 10, grievous: 20 } },
  { id: 'frost_bite', name: '霜噬', icon: '🧊', art: 'ice-bolt', tier: 2, desc: '每冰冻 / 减速一个敌方伙伴，对敌方主角造成 8 点伤害', effect: { ctrlDamage: 8 } },
  { id: 'twin_wick', name: '双芯灯', icon: '🕯️', art: 'candle-flame', tier: 2, desc: '战斗中多攒一个技能点；第二个技能点提前 2 秒攒满', effect: { skillPts: 1, skillCharge: 2 } },
  { id: 'hourglass', name: '沙漏', icon: '⏳', art: 'hourglass', tier: 2, desc: '所有伙伴冷却 -10%', effect: { cdPct: 10 } },
  { id: 'fang', name: '吸血牙', icon: '🦷', art: 'fangs', tier: 2, desc: '直接伤害的 10% 转为生命', effect: { lifesteal: 10 } },
  { id: 'emblem', name: '守灯徽记', icon: '🛡️', art: 'shield-echoes', tier: 1, desc: '开战获得 60 护甲', effect: { startShield: 60 } },
  { id: 'chain', name: '连环扣', icon: '⛓️', art: 'linked-rings', tier: 2, desc: '触发型伙伴数值 +50%', effect: { triggerPct: 50 } },
  { id: 'harp', name: '竖琴弦', icon: '🎻', art: 'harp', tier: 2, desc: '竖排伙伴冷却 -1 秒', effect: { vertCd: 1 } },
  { id: 'grit_stone', name: '砺石', icon: '🪨', art: 'stone-sphere', tier: 1, desc: '所有直接伤害每下 +2（连击每下都加）', effect: { attackPlus: 2 } },
  { id: 'war_banner', name: '战旗', icon: '🚩', art: 'tower-flag', tier: 2, desc: '所有直接伤害每下 +5（连击每下都加）', effect: { attackPlus: 5 } },
  { id: 'ap_arrow', name: '穿甲箭头', icon: '🏹', art: 'spear-feather', tier: 2, desc: '穿甲 3 + 碎甲 20%：对方有护甲时，我方每下直接攻击额外打碎 3 点护甲，打在护甲上的伤害再 +20%', effect: { pierce: 3, shred: 20 } },
  { id: 'venom_vial', name: '毒液瓶', icon: '🧪', art: 'poison-bottle', tier: 1, desc: '每次施加剧毒额外 +1 层', effect: { poisonPlus: 1 } },
  { id: 'oil', name: '火油罐', icon: '🛢️', art: 'oil-drum', tier: 1, desc: '每次施加燃烧额外 +2 层', effect: { burnPlus: 2 } },
  { id: 'herb', name: '药草包', icon: '🌿', art: 'herbs-bundle', tier: 1, desc: '治疗与恢复效果 +30%', effect: { healPct: 30 } },
  { id: 'seed', name: '生命种子', icon: '🌱', art: 'plant-seed', tier: 1, desc: '开战获得 6 层恢复', effect: { startRegen: 6 } },
  { id: 'ice_crystal', name: '寒晶', icon: '❄️', art: 'crystal-cluster', tier: 2, desc: '冰冻时间 +0.5 秒', effect: { freezePlus: 0.5 } },
  { id: 'feather', name: '疾风羽', icon: '🪶', art: 'feather', tier: 1, desc: '加速效果 +0.5 秒', effect: { hastePlus: 0.5 } },
  { id: 'heart', name: '巨人之心', icon: '❤️', art: 'heart-organ', tier: 1, desc: '最大生命 +12%', effect: { hpPct: 12 } },
  { id: 'eye', name: '鹰眼', icon: '👁️', art: 'eye-target', tier: 2, desc: '所有伙伴暴击率 +10%', effect: { critPlus: 10 } },
  { id: 'ember_heart', name: '余烬之心', icon: '❤️‍🔥', art: 'fire-ring', tier: 2, desc: '燃烧每跳有 40% 几率不减层', effect: { burnKeep: 40 } },
  { id: 'dragon_brazier', name: '龙鳞火盆', icon: '🔥', art: 'volcano', tier: 2, desc: '燃烧无视护甲，燃烧伤害 +20%', effect: { burnPierce: 1, burnPct: 20 } },
  { id: 'fuse', name: '引信', icon: '🧨', art: 'cannon', tier: 1, desc: '开战给敌方 6 层燃烧，引爆伤害 +50%', effect: { startEnemyBurn: 6, detonatePct: 50 } },
  { id: 'blight_tome', name: '枯萎法典', icon: '📕', art: 'skull-crossed-bones', tier: 2, desc: '剧毒伤害 +25%', effect: { poisonPct: 25 } },
  { id: 'venom_fang', name: '毒牙', icon: '🐍', art: 'snake', tier: 1, desc: '直接攻击有 30% 几率附带 1 层剧毒', effect: { attackPoison: 30 } },
  { id: 'miasma', name: '瘴气香炉', icon: '🏺', art: 'incense', tier: 2, desc: '开战给敌方施加 4 层剧毒', effect: { startEnemyPoison: 4 } },
  { id: 'tower_shield', name: '塔盾', icon: '🧱', art: 'tower-flag', tier: 2, desc: '护甲效果 +30%', effect: { shieldPct: 30 } },
  { id: 'titan_belt', name: '泰坦腰带', icon: '🎗️', art: 'belt', tier: 3, desc: '大型伙伴数值 +40%', effect: { bigValuePct: 40 } },
  // ── 传说秘宝：每件都能撑起一种打法（最多带 2 件） ──
  { id: 'undying_wick', name: '不灭灯芯', icon: '🕯️', art: 'candle-flame', tier: 3, desc: '每场战斗第一次生命归零时，以 40% 最大生命复活，并清除身上的燃烧和剧毒', effect: { revive: 40 } },
  { id: 'twin_venom', name: '双生毒焰', icon: '🧪', art: 'fire-ring', tier: 3, desc: '每次施加燃烧，同时施加 30% 层数的剧毒', effect: { burnToPoison: 30 } },
  { id: 'fate_dial', name: '命运刻盘', icon: '⏱️', art: 'stopwatch', tier: 3, desc: '每个伙伴每第 3 次激活必定暴击', effect: { critEvery: 3 } },
  { id: 'first_light', name: '黎明号角', icon: '🌅', art: 'lantern-flame', tier: 3, desc: '开战时所有伙伴的冷却进度提前 30%', effect: { startProg: 30 } },
  { id: 'kings_board', name: '万象棋盘', icon: '♟️', art: 'crown', tier: 3, desc: '所有伙伴数值 +15%', effect: { allPct: 15 } },
  { id: 'plague_heart', name: '瘟疫之心', icon: '☣️', art: 'skull-crossed-bones', tier: 3, desc: '剧毒伤害 +15%；剧毒 60 层才开始衰减（原 30 层）；开战给敌方 5 层剧毒', effect: { poisonPct: 15, poisonCap: 30, startEnemyPoison: 5 } },
  { id: 'world_tree', name: '世界树之种', icon: '🌳', art: 'oak', tier: 3, desc: '最大生命 +25%，开战获得 12 层恢复', effect: { hpPct: 25, startRegen: 12 } },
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
    id: 'keeper', name: '守灯人', icon: '🏮', art: 'lantern-flame', hp: 330,
    desc: '恢复流：开战 130 护甲；溢出的治疗与恢复 100% 转为护甲', lv5: 'Lv5：每获得 20 点护甲，对敌方造成 10 点伤害',
    effect: { startShield: 130, overhealShield: 100 }, lv5Effect: { shieldReflect: 10 },
    skill: { name: '灯火庇护', cd: 0, where: 'battle', desc: '战斗中施放：立刻获得最大生命 10% 的护甲（随主角等级提高）', lv5: '每级 +0.6%' },
  },
  {
    id: 'tamer', race: 'beast', name: '驯兽人', icon: '🪃', art: 'wolf-howl', hp: 235,
    desc: '攻击流：野兽冷却 -4%，暴击率 +6%', lv5: 'Lv5：野兽每第 4 次激活连发一次',
    effect: { beastCdPct: 4, beastCrit: 6 }, lv5Effect: { beastRecast: 4 },
    skill: { name: '猎手号令', cd: 0, where: 'battle', desc: '战斗中施放：6 秒内我方伙伴行动速度 +13%（野兽翻倍，随主角等级提高）', lv5: '每级约 +1%' },
  },
  {
    id: 'alchemist', race: 'plant', name: '炼毒师', icon: '⚗️', art: 'bubbling-flask', hp: 270,
    desc: '剧毒流：剧毒伤害 +25%；开战给敌方 6 层剧毒', lv5: 'Lv5：敌方剧毒 ≥20 层时，每秒额外受到最大生命 2% 的伤害',
    effect: { poisonPct: 25, startEnemyPoison: 6 }, lv5Effect: { poisonHpPct: 2 },
    skill: { name: '毒雾瓶', cd: 0, where: 'battle', desc: '战斗中施放：给敌方施加 8 层剧毒（随主角等级提高）', lv5: '每级 +1.5 层' },
  },
  {
    id: 'dragonborn', race: 'dragon', name: '龙裔', icon: '🐉', art: 'horned-helm', hp: 315,
    desc: '燃烧流：每次施加燃烧 +2 层，龙族数值 +25%', lv5: 'Lv5：龙族每次激活，引爆敌方 30% 的燃烧（每层 2 点伤害）',
    effect: { burnPlus: 2, dragonPct: 25 }, lv5Effect: { dragonDetonate: 30 },
    skill: { name: '龙息', cd: 0, where: 'battle', desc: '战斗中施放：给敌方施加 13 层燃烧（随主角等级提高）', lv5: '每级 +2.5 层' },
  },
  {
    id: 'chronomancer', race: 'spirit', name: '时序法师', icon: '⏳', art: 'stopwatch', hp: 220,
    desc: '节奏流：加速效果 +45%，所有伙伴冷却 -4%', lv5: 'Lv5：开战时冻结敌方全部伙伴 1.5 秒',
    effect: { hastePct: 45, cdPct: 4 }, lv5Effect: { startFreezeAll: 1.5 },
    skill: { name: '时间回溯', cd: 3, where: 'any', desc: '路线上：重新随机下一站的选项；商店里：免费刷新 3 次', lv5: 'Lv5：商店免费刷新改为 5 次', reroll: true, freeRefresh: 3, freeRefreshLv5: 5 },
  },
  {
    id: 'machinist', race: 'mech', name: '机关师', icon: '🔧', art: 'gear-hammer', hp: 265,
    desc: '机械：机械数值 +8%，耐久 +1，自毁效果 +15%', lv5: 'Lv5：亡语生成的伙伴 +1 星',
    effect: { mechPct: 8, mechDurability: 1, deathPct: 15, cdPct: 4 }, lv5Effect: { tokenStar: 1 },
    skill: { name: '拆解回收', cd: 5, where: 'shop', desc: '本次商店所有商品 8 折', lv5: 'Lv5：改为 75 折，出售伙伴全额返还', shopDiscount: 20, shopDiscountLv5: 25, sellFullLv5: true },
  },
];

export const HERO_MAP: Record<string, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h]));

/** 秘宝等级倍率：Lv1 ×1，Lv2 ×1.5，Lv3 ×2 */
export const RELIC_LV_MUL = [1, 1, 1.5, 2];
/** 按等级放大说明里的数字（"冷却 -10%" → Lv2 "冷却 -15%"） */
export function relicDescAt(r: RelicDef, lv = 1): string {
  const m = RELIC_LV_MUL[Math.max(1, Math.min(3, lv))];
  if (m === 1) return r.desc;
  if (r.effect.critEvery) return r.desc.replace(/\d+/, String(Math.max(2, r.effect.critEvery - (Math.min(3, lv) - 1))));
  return r.desc.replace(/\d+(\.\d+)?/g, (x) => String(Math.round(Number(x) * m * 10) / 10));
}
