import type { PartnerDef } from '../core/types';

// 伙伴图鉴（原创）。数值为 ★1；升星后由 core/stats.ts 统一放大。
export const PARTNERS: PartnerDef[] = [
  // ───────── 攻击型 ─────────
  {
    id: 'spark_beetle', name: '火花甲虫', icon: '🐞', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'attack', value: 8 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', actions: [{ kind: 'haste', value: 0.5, sel: 'self' }] }],
  },
  {
    id: 'mantis', name: '双刃螳螂', icon: '🦗', size: 's', orient: 'h', tier: 1, cd: 4,
    actions: [{ kind: 'attack', value: 4, hits: 2 }],
  },
  {
    id: 'thunder_ram', name: '雷角羊', icon: '🐏', size: 's', orient: 'h', tier: 2, cd: 6, critDmg: 100,
    actions: [{ kind: 'attack', value: 10 }],
    triggers: [{ on: 'allyActivate', from: 'other', fromGroup: 'damage', buffs: [{ stat: 'crit', amount: 5, target: 'self' }] }],
  },
  {
    id: 'echo_bat', name: '回声蝙蝠', icon: '🦇', size: 's', orient: 'h', tier: 1,
    actions: [],
    triggers: [{ on: 'allyActivate', from: 'left', fromGroup: 'damage', actions: [{ kind: 'attack', value: 7 }] }],
  },
  {
    id: 'iron_wolf', name: '铁颚狼', icon: '🐺', size: 'm', orient: 'h', tier: 1, cd: 7,
    actions: [{ kind: 'attack', value: 20 }],
  },
  {
    id: 'rage_boar', name: '狂怒野猪', icon: '🐗', size: 'm', orient: 'v', tier: 2, cd: 8,
    actions: [{ kind: 'attack', value: 18 }],
    triggers: [{ on: 'selfHasted', buffs: [{ stat: 'attack', amount: 5, target: 'self' }] }],
  },
  {
    id: 'stone_giant', name: '岩脊巨人', icon: '🗿', size: 'l', orient: 'h', tier: 2, cd: 11,
    actions: [{ kind: 'attack', value: 38 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'attack', amount: 3, target: 'self' }] }],
  },
  {
    id: 'hawk', name: '裂空鹰', icon: '🦅', size: 'm', orient: 'v', tier: 3, cd: 6, crit: 20, critDmg: 50,
    actions: [{ kind: 'attack', value: 14, hits: 2 }],
  },

  // ───────── 剧毒型 ─────────
  {
    id: 'toad', name: '毒囊蟾蜍', icon: '🐸', size: 's', orient: 'h', tier: 1, cd: 7,
    actions: [{ kind: 'poison', value: 2, hits: 3 }],
  },
  {
    id: 'mushroom', name: '腐叶蘑菇', icon: '🍄', size: 'm', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'poison', value: 3 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromKind: 'poison', actions: [{ kind: 'poison', value: 1 }] }],
  },
  {
    id: 'medusa', name: '蛇发女巫', icon: '🐍', size: 'm', orient: 'v', tier: 2, cd: 9,
    actions: [{ kind: 'poison', value: 5 }, { kind: 'attack', value: 8 }],
  },
  {
    id: 'plague_moth', name: '瘟疫飞蛾', icon: '🦋', size: 's', orient: 'h', tier: 3, cd: 5,
    actions: [{ kind: 'poison', value: 2 }],
    triggers: [{ on: 'enemyHealed', actions: [{ kind: 'poison', value: 4 }] }],
  },

  // ───────── 燃烧型 ─────────
  {
    id: 'fire_fox', name: '焰尾狐', icon: '🦊', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'burn', value: 5 }],
  },
  {
    id: 'lava_lizard', name: '熔岩蜥', icon: '🦎', size: 'm', orient: 'h', tier: 2, cd: 7,
    actions: [{ kind: 'burn', value: 9 }],
    triggers: [{ on: 'enemyFrozen', buffs: [{ stat: 'burn', amount: 4, target: 'self' }] }],
  },
  {
    id: 'volcano_turtle', name: '火山龟', icon: '🌋', size: 'l', orient: 'v', tier: 2, cd: 11,
    actions: [{ kind: 'burn', value: 14 }, { kind: 'shield', value: 15 }],
  },
  {
    id: 'shaman', name: '祭火萨满', icon: '🔥', size: 's', orient: 'h', tier: 3, cd: 7,
    actions: [{ kind: 'burn', value: 3 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'burn', amount: 2, target: 'kindAllies', kindFilter: 'burn' }] }],
  },

  // ───────── 加速 / 减速 / 冰冻 ─────────
  {
    id: 'wind_chime', name: '风铃精', icon: '🎐', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'haste', value: 1.5, sel: 'adjacent' }],
  },
  {
    id: 'clock_owl', name: '发条猫头鹰', icon: '🦉', size: 's', orient: 'h', tier: 2, cd: 6,
    actions: [{ kind: 'haste', value: 2, sel: 'random', count: 2 }],
  },
  {
    id: 'slime', name: '泥沼史莱姆', icon: '🫧', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'slow', value: 2, sel: 'random' }],
  },
  {
    id: 'jellyfish', name: '冰霜水母', icon: '🪼', size: 'm', orient: 'v', tier: 2, cd: 8,
    actions: [{ kind: 'freeze', value: 1.5, sel: 'random' }],
  },
  {
    id: 'frost_bear', name: '雪原巨熊', icon: '🐻‍❄️', size: 'l', orient: 'h', tier: 3, cd: 12,
    actions: [{ kind: 'freeze', value: 2, sel: 'random', count: 2 }, { kind: 'attack', value: 24 }],
  },

  // ───────── 治疗 / 护甲 / 恢复 ─────────
  {
    id: 'forest_deer', name: '林间鹿', icon: '🦌', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'heal', value: 12 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'heal', amount: 2, target: 'self' }] }],
  },
  {
    id: 'pangolin', name: '铠甲穿山甲', icon: '🦔', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'shield', value: 8 }],
  },
  {
    id: 'moss_turtle', name: '苔藓巨龟', icon: '🐢', size: 'l', orient: 'h', tier: 2, cd: 10,
    actions: [{ kind: 'shield', value: 30 }],
  },
  {
    id: 'dew_fairy', name: '晨露花精', icon: '🌸', size: 'm', orient: 'v', tier: 2, cd: 8,
    actions: [{ kind: 'regen', value: 5 }],
  },

  // ───────── 被动 / 光环 ─────────
  {
    id: 'star_apprentice', name: '星砂学徒', icon: '🧙', size: 'm', orient: 'v', tier: 2,
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 4, target: 'left-right' }, { stat: 'cdPct', amount: 10, target: 'left-right' }] }],
  },
  {
    id: 'drummer', name: '鼓手地精', icon: '🥁', size: 's', orient: 'h', tier: 2,
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'cdPct', amount: 15, target: 'adjacent' }] }],
  },
];

export const PARTNER_MAP: Record<string, PartnerDef> = Object.fromEntries(PARTNERS.map((p) => [p.id, p]));
export const partnerDef = (id: string): PartnerDef => {
  const d = PARTNER_MAP[id];
  if (!d) throw new Error('未知伙伴 ' + id);
  return d;
};
