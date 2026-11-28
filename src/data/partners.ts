import type { PartnerDef, Race } from '../core/types';

export const RACE_INFO: Record<Race, { name: string; desc: string }> = {
  beast: { name: '野兽', desc: '出手快、连击多，成群结队时更强' },
  dragon: { name: '龙族', desc: '单次伤害高，战斗中越打越强，龙越多越强' },
  mech: { name: '机械', desc: '耐久耗尽会自毁爆炸，亡语留下新的机械' },
  plant: { name: '植物', desc: '唯一能提供恢复的种族，擅长护甲与剧毒' },
  spirit: { name: '灵族', desc: '冰冻、减速、加速与光环，掌控节奏' },
};

// 伙伴图鉴（原创）。数值为 ★1；升星后由 core/stats.ts 统一放大。
export const PARTNERS: PartnerDef[] = [
  // ═════════ 野兽 ═════════
  {
    id: 'spark_beetle', name: '火花甲虫', icon: '🐞', art: 'ladybug', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'attack', value: 8 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', actions: [{ kind: 'haste', value: 0.5, sel: 'self' }] }],
    flavor: '甲壳摩擦会迸出火星。同伴一动，它就按捺不住。',
  },
  {
    id: 'mantis', name: '双刃螳螂', icon: '🦗', art: 'praying-mantis', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 4,
    actions: [{ kind: 'attack', value: 4, hits: 2 }],
    flavor: '两把镰刀从不同时落下，总是一前一后。',
  },
  {
    id: 'thunder_ram', name: '雷角羊', icon: '🐏', art: 'ram', race: 'beast', size: 's', orient: 'h', tier: 2, cd: 6, critDmg: 100,
    actions: [{ kind: 'attack', value: 10 }],
    triggers: [{ on: 'allyActivate', from: 'other', fromGroup: 'damage', buffs: [{ stat: 'crit', amount: 5, target: 'self' }] }],
    flavor: '角上积满静电。战场越吵，它撞得越准。',
  },
  {
    id: 'echo_bat', name: '回声蝙蝠', icon: '🦇', art: 'bat', race: 'beast', size: 's', orient: 'h', tier: 1,
    actions: [],
    triggers: [{ on: 'allyActivate', from: 'left', fromGroup: 'damage', actions: [{ kind: 'attack', value: 7 }] }],
    flavor: '听见左边的动静就扑出去，从不落空。',
  },
  {
    id: 'iron_wolf', name: '铁颚狼', icon: '🐺', art: 'wolf-head', race: 'beast', size: 'm', orient: 'h', tier: 1, cd: 7,
    actions: [{ kind: 'attack', value: 18 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 3, target: 'self', perRace: 'beast' }] }],
    flavor: '狼群里的头狼，同伴越多，咬合越狠。',
  },
  {
    id: 'rage_boar', name: '狂怒野猪', icon: '🐗', art: 'boar', race: 'beast', size: 'm', orient: 'v', tier: 2, cd: 8,
    actions: [{ kind: 'attack', value: 18 }],
    triggers: [{ on: 'selfHasted', buffs: [{ stat: 'attack', amount: 5, target: 'self' }] }],
    flavor: '越催它跑得快，它就越生气。',
  },
  {
    id: 'hawk', name: '裂空鹰', icon: '🦅', art: 'eagle-head', race: 'beast', size: 'm', orient: 'v', tier: 3, cd: 6, crit: 20, critDmg: 50,
    actions: [{ kind: 'attack', value: 14, hits: 2 }],
    flavor: '俯冲时撕开气流的声音，像布帛被扯裂。',
  },
  {
    id: 'toad', name: '毒囊蟾蜍', icon: '🐸', art: 'frog', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 7,
    actions: [{ kind: 'poison', value: 2, hits: 3 }],
    flavor: '鼓起毒囊，连吐三口绿色毒液。',
  },
  {
    id: 'plague_beetle', name: '瘟疫圣甲虫', icon: '🪲', art: 'scarab-beetle', race: 'beast', size: 's', orient: 'h', tier: 3, cd: 5,
    actions: [{ kind: 'poison', value: 2 }],
    triggers: [{ on: 'enemyHealed', actions: [{ kind: 'poison', value: 4 }] }],
    flavor: '敌人越想治好伤口，它散播的瘟疫就越凶。',
  },
  {
    id: 'fire_fox', name: '焰尾狐', icon: '🦊', art: 'fox-head', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'burn', value: 5 }],
    flavor: '尾巴扫过的草地，会烧上好一阵子。',
  },
  {
    id: 'forest_deer', name: '林间鹿', icon: '🦌', art: 'deer-head', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'heal', value: 12 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'heal', amount: 2, target: 'self' }] }],
    flavor: '鹿角上的露水能止血。身边越热闹，露水越多。',
  },
  {
    id: 'pangolin', name: '铠甲穿山甲', icon: '🦔', art: 'armadillo', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'shield', value: 8 }],
    flavor: '把自己的鳞片一片片借给主人当盾。',
  },
  {
    id: 'moss_turtle', name: '苔藓巨龟', icon: '🐢', art: 'turtle', race: 'beast', size: 'l', orient: 'h', tier: 2, cd: 10,
    actions: [{ kind: 'shield', value: 30 }],
    flavor: '背上长着一整片森林，挡在前面像一堵墙。',
  },
  {
    id: 'volcano_turtle', name: '火山龟', icon: '🌋', art: 'tortoise', race: 'beast', size: 'l', orient: 'v', tier: 2, cd: 11,
    actions: [{ kind: 'burn', value: 14 }, { kind: 'shield', value: 15 }],
    flavor: '龟壳是一座小火山，喷发时连带护住身后。',
  },
  {
    id: 'frost_bear', name: '雪原巨熊', icon: '🐻‍❄️', art: 'polar-bear', race: 'beast', size: 'l', orient: 'h', tier: 3, cd: 12,
    actions: [{ kind: 'freeze', value: 2, sel: 'random', count: 2 }, { kind: 'attack', value: 24 }],
    flavor: '一声咆哮，冻住两个敌人，再一掌拍下去。',
  },

  // ═════════ 龙族 ═════════
  {
    id: 'red_whelp', name: '赤鳞幼龙', icon: '🐲', art: 'dragon-head', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'attack', value: 10 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'attack', amount: 2, target: 'self' }] }],
    flavor: '刚学会喷火的小龙，每打一次就更有自信。',
  },
  {
    id: 'dragon_egg', name: '龙蛋', icon: '🥚', art: 'dinosaur-egg', race: 'dragon', size: 's', orient: 'h', tier: 1,
    actions: [], expire: 8, deathSpawn: 'red_whelp',
    flavor: '蛋壳在战斗的热度里慢慢裂开。',
  },
  {
    id: 'lava_drake', name: '熔岩龙', icon: '🦎', art: 'wyvern', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 7,
    actions: [{ kind: 'burn', value: 9 }],
    triggers: [{ on: 'enemyFrozen', buffs: [{ stat: 'burn', amount: 4, target: 'self' }] }],
    flavor: '冰与火相遇时，它的吐息最烫。',
  },
  {
    id: 'frost_dragon', name: '霜息龙', icon: '🧊', art: 'spiked-dragon-head', race: 'dragon', size: 'm', orient: 'v', tier: 2, cd: 9,
    actions: [{ kind: 'freeze', value: 1.5, sel: 'random' }, { kind: 'attack', value: 14 }],
    flavor: '寒气先冻住目标，龙爪随后就到。',
  },
  {
    id: 'jade_dragon', name: '翡翠毒龙', icon: '🐉', art: 'sea-dragon', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 8,
    actions: [{ kind: 'poison', value: 5 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'poison', amount: 2, target: 'self', perRace: 'dragon' }] }],
    flavor: '鳞片泛着绿光，龙群聚集时毒雾更浓。',
  },
  {
    id: 'elder_dragon', name: '远古龙王', icon: '🐉', art: 'dragon-spiral', race: 'dragon', size: 'l', orient: 'h', tier: 3, cd: 13,
    actions: [{ kind: 'attack', value: 45 }, { kind: 'burn', value: 8 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 8, target: 'self', perRace: 'dragon' }] }],
    flavor: '沉睡千年的龙王，只为龙群的呼唤醒来。',
  },

  // ═════════ 机械 ═════════
  {
    id: 'gear_bug', name: '齿轮虫', icon: '⚙️', art: 'cog', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 4, token: true,
    actions: [{ kind: 'attack', value: 5 }],
    flavor: '从残骸里爬出来的小机械，还能再咬几口。',
  },
  {
    id: 'bomb_spider', name: '自爆蜘蛛', icon: '🕷️', art: 'spider-bot', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 4,
    actions: [{ kind: 'attack', value: 6 }],
    durability: 3, deathActions: [{ kind: 'attack', value: 20 }], deathSpawn: 'gear_bug',
    flavor: '跑三趟就会过热爆炸，留下一只齿轮虫。',
  },
  {
    id: 'rocket_pod', name: '火箭炮台', icon: '🚀', art: 'missile-pod', race: 'mech', size: 's', orient: 'h', tier: 2, cd: 7,
    actions: [{ kind: 'attack', value: 8, hits: 2 }],
    durability: 2, deathActions: [{ kind: 'attack', value: 15 }, { kind: 'burn', value: 5 }], deathSpawn: 'gear_bug',
    flavor: '打完两轮齐射，把剩下的燃料一起送出去。',
  },
  {
    id: 'clock_owl', name: '发条猫头鹰', icon: '🦉', art: 'owl', race: 'mech', size: 's', orient: 'h', tier: 2, cd: 6,
    actions: [{ kind: 'haste', value: 2, sel: 'random', count: 2 }],
    flavor: '每隔几秒拧一圈发条，顺手也给同伴拧一圈。',
  },
  {
    id: 'assembler', name: '装配工匠', icon: '🦾', art: 'robot-grab', race: 'mech', size: 'm', orient: 'v', tier: 2, cd: 6,
    actions: [{ kind: 'haste', value: 1.5, sel: 'adjacent' }],
    triggers: [{ on: 'allyDestroyed', fromRace: 'mech', actions: [{ kind: 'shield', value: 10 }] }],
    flavor: '机械同伴倒下时，它会抢回零件给主人做护甲。',
  },
  {
    id: 'battle_mech', name: '雷霆机甲', icon: '🤖', art: 'battle-mech', race: 'mech', size: 'm', orient: 'h', tier: 2, cd: 8, crit: 15,
    actions: [{ kind: 'attack', value: 20 }],
    flavor: '双臂是两门电磁炮，偶尔会过载打出暴击。',
  },
  {
    id: 'steam_tank', name: '蒸汽坦克', icon: '🚂', art: 'battle-tank', race: 'mech', size: 'l', orient: 'h', tier: 3, cd: 10,
    actions: [{ kind: 'attack', value: 28 }, { kind: 'shield', value: 12 }],
    triggers: [{ on: 'allyDestroyed', fromRace: 'mech', buffs: [{ stat: 'attack', amount: 8, target: 'self' }] }],
    flavor: '每有一台机械倒下，锅炉就烧得更旺。',
  },

  // ═════════ 植物 ═════════
  {
    id: 'mushroom', name: '腐叶蘑菇', icon: '🍄', art: 'spotted-mushroom', race: 'plant', size: 'm', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'poison', value: 3 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromKind: 'poison', actions: [{ kind: 'poison', value: 1 }] }],
    flavor: '邻居一放毒，它也跟着抖落一阵孢子。',
  },
  {
    id: 'thorn_vine', name: '荆棘藤', icon: '🌿', art: 'thorny-vine', race: 'plant', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'attack', value: 6 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromRace: 'plant', buffs: [{ stat: 'attack', amount: 2, target: 'self' }] }],
    flavor: '和别的植物挨得越近，刺就长得越长。',
  },
  {
    id: 'cactus', name: '仙人掌卫士', icon: '🌵', art: 'cactus', race: 'plant', size: 's', orient: 'v', tier: 1, cd: 6,
    actions: [{ kind: 'shield', value: 6 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromRace: 'plant', actions: [{ kind: 'attack', value: 3 }] }],
    flavor: '平时站岗挡刀，同伴动手时顺便扎一下。',
  },
  {
    id: 'dew_fairy', name: '晨露花精', icon: '🌸', art: 'lotus-flower', race: 'plant', size: 'm', orient: 'v', tier: 2, cd: 8,
    actions: [{ kind: 'regen', value: 5 }],
    flavor: '花瓣上的晨露滴进伤口，伤口会慢慢愈合。',
  },
  {
    id: 'sunflower', name: '向日葵', icon: '🌻', art: 'sunflower', race: 'plant', size: 's', orient: 'h', tier: 2, cd: 6,
    actions: [{ kind: 'regen', value: 3 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'regen', amount: 1, target: 'raceAllies', raceFilter: 'plant' }, { stat: 'attack', amount: 1, target: 'raceAllies', raceFilter: 'plant' }] }],
    flavor: '把阳光分给每一株植物同伴。',
  },
  {
    id: 'maneater', name: '食人花', icon: '🌺', art: 'carnivorous-plant', race: 'plant', size: 'm', orient: 'h', tier: 2, cd: 7,
    actions: [{ kind: 'attack', value: 16 }, { kind: 'regen', value: 2 }],
    flavor: '咬一口，消化一会儿，养分分给主人。',
  },
  {
    id: 'ancient_tree', name: '古树守卫', icon: '🌳', art: 'tree-face', race: 'plant', size: 'l', orient: 'v', tier: 3, cd: 12,
    actions: [{ kind: 'shield', value: 22 }, { kind: 'regen', value: 5 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'shield', amount: 4, target: 'self', perRace: 'plant' }] }],
    flavor: '森林的长者。树根连着每一株植物同伴。',
  },

  // ═════════ 灵族 ═════════
  {
    id: 'wind_chime', name: '风铃精', icon: '🎐', art: 'windchimes', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 5,
    actions: [{ kind: 'haste', value: 1.5, sel: 'adjacent' }],
    flavor: '风铃一响，身边的伙伴都精神起来。',
  },
  {
    id: 'slime', name: '泥沼史莱姆', icon: '🫧', art: 'slime', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 6,
    actions: [{ kind: 'slow', value: 2, sel: 'random' }],
    flavor: '黏糊糊地缠住敌人的脚步。',
  },
  {
    id: 'jellyfish', name: '冰霜水母', icon: '🪼', art: 'jellyfish', race: 'spirit', size: 'm', orient: 'v', tier: 2, cd: 8,
    actions: [{ kind: 'freeze', value: 1.5, sel: 'random' }],
    flavor: '触须碰到的东西，都会结上一层霜。',
  },
  {
    id: 'medusa', name: '蛇发女巫', icon: '🐍', art: 'medusa-head', race: 'spirit', size: 'm', orient: 'v', tier: 2, cd: 9,
    actions: [{ kind: 'poison', value: 5 }, { kind: 'attack', value: 8 }],
    flavor: '头发是一窝毒蛇，咬人之前先吐毒。',
  },
  {
    id: 'shaman', name: '祭火萨满', icon: '🔥', art: 'fire-bowl', race: 'spirit', size: 's', orient: 'h', tier: 3, cd: 7,
    actions: [{ kind: 'burn', value: 3 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'burn', amount: 2, target: 'kindAllies', kindFilter: 'burn' }] }],
    flavor: '每跳一次祭舞，所有火焰都烧得更旺。',
  },
  {
    id: 'star_apprentice', name: '星砂学徒', icon: '🧙', art: 'wizard-face', race: 'spirit', size: 'm', orient: 'v', tier: 2,
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 4, target: 'left-right' }, { stat: 'cdPct', amount: 10, target: 'left-right' }] }],
    flavor: '把星砂撒在左右同伴身上，让他们更快更狠。',
  },
  {
    id: 'drummer', name: '鼓手地精', icon: '🥁', art: 'drum', race: 'spirit', size: 's', orient: 'h', tier: 2,
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'cdPct', amount: 15, target: 'adjacent' }] }],
    flavor: '鼓点一起，身边的伙伴都跟着节奏加快。',
  },
  {
    id: 'stone_giant', name: '岩脊巨人', icon: '🗿', art: 'rock-golem', race: 'spirit', size: 'l', orient: 'h', tier: 2, cd: 11,
    actions: [{ kind: 'attack', value: 38 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'attack', amount: 3, target: 'self' }] }],
    flavor: '山脉的精魂。身边每有动静，它就多积一分力。',
  },
];

export const PARTNER_MAP: Record<string, PartnerDef> = Object.fromEntries(PARTNERS.map((p) => [p.id, p]));
export const SHOP_PARTNERS = PARTNERS.filter((p) => !p.token);
export const partnerDef = (id: string): PartnerDef => {
  const d = PARTNER_MAP[id];
  if (!d) throw new Error('未知伙伴 ' + id);
  return d;
};
