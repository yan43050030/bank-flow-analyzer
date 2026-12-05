import { IMAGES } from './images';
import type { PartnerDef, Race } from '../core/types';

export const RACE_INFO: Record<Race, { name: string; desc: string }> = {
  beast: { name: '野兽', desc: '出手快、连击多，成群结队时更强' },
  dragon: { name: '龙族', desc: '单次伤害高，战斗中越打越强，龙越多越强' },
  mech: { name: '机械', desc: '耐久耗尽会自毁爆炸，亡语留下新的机械' },
  plant: { name: '植物', desc: '唯一能提供恢复的种族，擅长护甲与剧毒' },
  spirit: { name: '灵族', desc: '冰冻、减速、加速与光环，掌控节奏' },
  neutral: { name: '中立', desc: '不属于任何种族，任何种族组合都会出现在商店，能放进任何阵容；自制卡牌也算中立' },
};

export const STYLE_INFO: Record<import('../core/types').Style, { name: string; desc: string }> = {
  attack: { name: '攻击流', desc: '暴击、连发、越打越强，速推对手' },
  poison: { name: '剧毒流', desc: '叠层慢杀，无视护甲，越拖越强' },
  burn: { name: '燃烧流', desc: '快速叠高再引爆，短时间爆发' },
  regen: { name: '恢复流', desc: '护甲与恢复拖长战斗，反伤取胜' },
  tempo: { name: '节奏流', desc: '加速自己、减速冻结对手' },
  mixed: { name: '混合流', desc: '连接两个流派的桥梁伙伴' },
};

// 伙伴图鉴（原创）。数值为 ★1；升星后由 core/stats.ts 统一放大。
// 数值按「统一预算」设定：每秒价值 = 梯队基准（T1 2.0 / T2 2.4 / T3 2.9）× 格数 × 体型系数（小 1 / 中 1.15 / 大 1.3），
// 效果折算：1 伤害 = 1，1 护甲 / 治疗 = 0.8，1 层剧毒 ≈ 8，1 层燃烧 ≈ 2.5，1 层恢复 ≈ 2，加速 1 秒 ≈ 2.2，减速 1 秒 ≈ 1.5，冰冻 1 秒 ≈ 2.5。
// 检查：npx vite-node scripts/budget.ts
export const PARTNERS: PartnerDef[] = [
  // ═════════ 野兽 ═════════
  {
    id: 'spark_beetle', name: '火花甲虫', icon: '🐞', art: 'ladybug', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 5, crit: 10, styles: ['attack', 'tempo'],
    actions: [{ kind: 'attack', value: 10 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', actions: [{ kind: 'haste', value: 0.4, sel: 'self' }] }],
    flavor: '甲壳摩擦会迸出火星。同伴一动，它就按捺不住。',
  },
  {
    id: 'mantis', name: '双刃螳螂', icon: '🦗', art: 'praying-mantis', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 4, crit: 15, grievous: 15, lifesteal: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 6, hits: 2 }],
    triggers: [{ on: 'allyCrit', nth: 3, actions: [{ kind: 'haste', value: 1.2, sel: 'self' }] }],
    flavor: '两把镰刀从不同时落下，总是一前一后。',
  },
  {
    id: 'thunder_ram', retired: true, name: '雷角羊', icon: '🐏', art: 'ram', race: 'beast', size: 's', orient: 'h', tier: 2, cd: 6, critDmg: 100, styles: ['attack'],
    actions: [{ kind: 'attack', value: 13 }],
    triggers: [{ on: 'allyActivate', from: 'other', fromGroup: 'damage', buffs: [{ stat: 'crit', amount: 5, target: 'self' }] }],
    flavor: '角上积满静电。战场越吵，它撞得越准。',
  },
  {
    id: 'echo_bat', retired: true, name: '回声蝙蝠', icon: '🦇', art: 'bat', race: 'beast', size: 's', orient: 'h', tier: 1, styles: ['attack'],
    actions: [],
    triggers: [{ on: 'allyActivate', from: 'left', fromGroup: 'damage', actions: [{ kind: 'attack', value: 10 }] }],
    flavor: '听见左边的动静就扑出去，从不落空。',
  },
  {
    id: 'iron_wolf', name: '铁颚狼', icon: '🐺', art: 'wolf-head', race: 'beast', size: 'm', orient: 'h', tier: 1, cd: 7, crit: 15, grievous: 15, critDmg: 30, lifesteal: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 30 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 3, target: 'self', perRace: 'beast' }] }],
    flavor: '狼群里的头狼，同伴越多，咬合越狠。',
  },
  {
    id: 'rage_boar', name: '狂怒野猪', icon: '🐗', art: 'boar', race: 'beast', size: 'm', orient: 'v', tier: 2, cd: 8, crit: 10, critDmg: 50, lifesteal: 10, styles: ['attack', 'tempo'],
    actions: [{ kind: 'attack', value: 61 }],
    triggers: [{ on: 'selfHasted', buffs: [{ stat: 'attack', amount: 6, target: 'self' }] }, { on: 'selfActivate', cond: 'low', nth: 2, recast: true }],
    flavor: '越催它跑得快，它就越生气。',
  },
  {
    id: 'hawk', name: '裂空鹰', icon: '🦅', art: 'eagle-head', race: 'beast', size: 'm', orient: 'v', tier: 3, cd: 6, crit: 25, critDmg: 50, grievous: 20, styles: ['attack'],
    actions: [{ kind: 'attack', value: 31, hits: 2 }],
    flavor: '俯冲时撕开气流的声音，像布帛被扯裂。',
  },
  {
    id: 'lancer', retired: true, name: '长枪鬣狗', icon: '🗡️', art: 'spear-feather', race: 'beast', size: 's', orient: 'v', tier: 2, cd: 6, styles: ['attack'],
    actions: [{ kind: 'attack', value: 10 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 7, target: 'self', perLine: 'col' }] }],
    flavor: '排成一列冲锋时最可怕，前后都是自己人。',
  },
  {
    id: 'whetsmith', name: '磨刀獾', icon: '⚒️', art: 'anvil', race: 'beast', size: 's', orient: 'h', tier: 2, styles: ['attack'],
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 10, target: 'adjacent', kindFilter: 'attack' }] }, { on: 'battleStart', cond: 'solo', buffs: [{ stat: 'attack', amount: 10, target: 'adjacent', kindFilter: 'attack' }, { stat: 'atkPct', amount: 20, target: 'adjacent', kindFilter: 'attack' }] }],
    flavor: '一言不发地替身边的伙伴把爪子磨亮。',
  },
  {
    id: 'war_horn', name: '号角牦牛', icon: '📯', art: 'hunting-horn', race: 'beast', size: 's', orient: 'h', tier: 2, styles: ['tempo'],
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'cdPct', amount: 20, target: 'row' }] }, { on: 'battleStart', cond: 'large', buffs: [{ stat: 'atkPct', amount: 15, target: 'row' }] }],
    flavor: '一声长号，同一排的伙伴都跟着加快脚步。',
  },
  {
    id: 'trophy_hound', retired: true, name: '猎杯猎犬', icon: '🐕', art: 'hound', race: 'beast', size: 'm', orient: 'h', tier: 2, cd: 7, styles: ['attack'],
    actions: [{ kind: 'attack', value: 32 }],
    triggers: [{ on: 'arenaWin', buffs: [{ stat: 'attack', amount: 5, target: 'self', permanent: true }] }],
    flavor: '每赢下一座奖杯，它就叼回一块骨头，也更凶一分。',
  },
  {
    id: 'merchant_rat', name: '行商老鼠', icon: '🐀', art: 'rat', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 5, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 10 }],
    triggers: [{ on: 'sell', gold: 2, buffs: [{ stat: 'attack', amount: 2, target: 'adjacent', permanent: true }] }],
    flavor: '临走前总会把货款和一点好处留给身边的伙伴。',
  },
  {
    id: 'toad', name: '毒囊蟾蜍', icon: '🐸', art: 'frog', race: 'beast', size: 's', orient: 'h', tier: 1, price: 4, cd: 8, crit: 25, styles: ['poison'],
    actions: [{ kind: 'poison', value: 3 }],
    flavor: '鼓起毒囊，吐出一大口绿色毒液。',
  },
  {
    id: 'plague_beetle', name: '瘟疫圣甲虫', icon: '🪲', art: 'scarab-beetle', race: 'beast', size: 's', orient: 'h', tier: 3, cd: 4, crit: 25, styles: ['poison'],
    actions: [{ kind: 'poison', value: 1 }],
    triggers: [{ on: 'enemyHealed', actions: [{ kind: 'poison', value: 13 }] }],
    flavor: '敌人越想治好伤口，它散播的瘟疫就越凶。',
  },
  {
    id: 'fire_fox', name: '焰尾狐', icon: '🦊', art: 'fox-head', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 6, styles: ['burn'],
    actions: [{ kind: 'burn', value: 3 }],
    flavor: '尾巴扫过的草地，会烧上好一阵子。',
  },
  {
    id: 'forest_deer', name: '林间鹿', icon: '🦌', art: 'deer-head', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 6, styles: ['regen'],
    actions: [{ kind: 'heal', value: 9 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'heal', amount: 1, target: 'self' }] }],
    flavor: '鹿角上的露水能止血。身边越热闹，露水越多。',
  },
  {
    id: 'pangolin', name: '铠甲穿山甲', icon: '🦔', art: 'armadillo', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 5, resBurn: 10, styles: ['regen'],
    actions: [{ kind: 'shield', value: 11 }],
    triggers: [{ on: 'shieldGained', nth: 3, actions: [{ kind: 'haste', value: 1.5, sel: 'self' }] }],
    flavor: '把自己的鳞片一片片借给主人当盾。',
  },
  {
    id: 'moss_turtle', name: '苔藓巨龟', icon: '🐢', art: 'turtle', race: 'beast', size: 'l', orient: 'h', tier: 2, cd: 9, styles: ['regen'],
    actions: [{ kind: 'shield', value: 125 }],
    flavor: '背上长着一整片森林，挡在前面像一堵墙。',
  },
  {
    id: 'volcano_turtle', name: '火山龟', icon: '🌋', art: 'tortoise', race: 'beast', size: 'l', orient: 'v', tier: 2, cd: 11, resBurn: 20, styles: ['burn', 'regen'],
    actions: [{ kind: 'burn', value: 6 }, { kind: 'shield', value: 30 }],
    flavor: '龟壳是一座小火山，喷发时连带护住身后。',
  },
  {
    id: 'frost_bear', name: '雪原巨熊', icon: '🐻‍❄️', art: 'polar-bear', race: 'beast', size: 'l', orient: 'h', tier: 3, cd: 12, styles: ['attack', 'tempo'],
    actions: [{ kind: 'freeze', value: 2, sel: 'random', count: 2 }, { kind: 'attack', value: 171 }],
    flavor: '一声咆哮，冻住两个敌人，再一掌拍下去。',
  },

  // ═════════ 龙族 ═════════
  {
    id: 'red_whelp', name: '赤鳞幼龙', icon: '🐲', art: 'dragon-head', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 6, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 18 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'attack', amount: 4, target: 'self' }] }],
    flavor: '刚学会喷火的小龙，每打一次就更有自信。',
  },
  {
    id: 'dragon_egg', name: '龙蛋', icon: '🥚', art: 'dinosaur-egg', race: 'dragon', size: 's', orient: 'h', tier: 1, styles: ['attack'],
    actions: [], expire: 6, deathSpawn: 'red_whelp',
    triggers: [{ on: 'arenaWin', buffs: [{ stat: 'attack', amount: 3, target: 'self', permanent: true }] }],
    flavor: '蛋壳在战斗的热度里慢慢裂开。孵得越晚，孵出来越强。',
  },
  {
    id: 'lava_drake', name: '熔岩龙', icon: '🦎', art: 'wyvern', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 7, styles: ['burn', 'mixed'],
    actions: [{ kind: 'burn', value: 6 }],
    triggers: [{ on: 'enemyFrozen', buffs: [{ stat: 'burn', amount: 4, target: 'self' }] }],
    flavor: '冰与火相遇时，它的吐息最烫。',
  },
  {
    id: 'frost_dragon', name: '霜息龙', icon: '🧊', art: 'spiked-dragon-head', race: 'dragon', size: 'm', orient: 'v', tier: 2, cd: 9, styles: ['tempo', 'attack'],
    actions: [{ kind: 'freeze', value: 2, sel: 'random' }, { kind: 'attack', value: 75 }],
    flavor: '寒气先冻住目标，龙爪随后就到。',
  },
  {
    id: 'jade_dragon', name: '翡翠毒龙', icon: '🐉', art: 'sea-dragon', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 8, crit: 25, styles: ['poison'],
    actions: [{ kind: 'poison', value: 6 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'poison', amount: 1, target: 'self', perRace: 'dragon' }] }],
    flavor: '鳞片泛着绿光，龙群聚集时毒雾更浓。',
  },
  {
    id: 'elder_dragon', name: '远古龙王', icon: '🐉', art: 'dragon-spiral', race: 'dragon', size: 'l', orient: 'h', tier: 3, cd: 13, styles: ['attack', 'burn'],
    actions: [{ kind: 'attack', value: 144 }, { kind: 'burn', value: 12 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 10, target: 'self', perRace: 'dragon', perRaceMax: 4 }] }],
    flavor: '沉睡千年的龙王，只为龙群的呼唤醒来。',
  },
  {
    id: 'alchemy_lizard', name: '炼金蜥', icon: '⚗️', art: 'salamander', race: 'dragon', size: 's', orient: 'h', tier: 2, cd: 6, styles: ['mixed', 'poison', 'burn'],
    actions: [{ kind: 'poison', value: 1 }, { kind: 'burn', value: 3 }],
    flavor: '舌头一舔，毒和火一起送进伤口。',
  },
  {
    id: 'pyro_drake', name: '爆炎龙', icon: '💥', art: 'dragon-breath', race: 'dragon', size: 'm', orient: 'v', tier: 2, cd: 8, styles: ['burn'],
    actions: [{ kind: 'detonate', value: 3 }, { kind: 'burn', value: 5 }],
    flavor: '先把敌人身上的火一口气引爆，再点上新的一把。',
  },
  {
    id: 'phoenix', name: '火凤', icon: '🔥', art: 'egyptian-bird', race: 'dragon', size: 'm', orient: 'h', tier: 3, cd: 8, styles: ['burn'],
    actions: [{ kind: 'burn', value: 7 }],
    triggers: [{ on: 'selfActivate', nth: 3, actions: [{ kind: 'detonate', value: 4 }] }],
    flavor: '每振翅三次，就让敌人身上的火焰一起炸开。',
  },

  // ═════════ 机械 ═════════
  {
    id: 'gear_bug', name: '齿轮虫', icon: '⚙️', art: 'cog', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 4, token: true, styles: ['attack'],
    actions: [{ kind: 'attack', value: 6 }],
    durability: 3, deathActions: [{ kind: 'attack', value: 10 }], deathSpawn: 'scrap_golem',
    flavor: '从残骸里爬出来的小机械，咬三口就会把零件拼成一台废铁傀儡。',
  },
  {
    id: 'scrap_golem', name: '废铁傀儡', icon: '🦿', art: 'robot-leg', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 5, token: true, styles: ['attack'],
    actions: [{ kind: 'attack', value: 18 }, { kind: 'shield', value: 6 }],
    durability: 3, deathActions: [{ kind: 'attack', value: 30 }], deathSpawn: 'gear_bug',
    flavor: '齿轮虫拼出来的傀儡，打完三拳就散架，又变回一只齿轮虫。',
  },
  {
    id: 'bomb_spider', name: '自爆蜘蛛', icon: '🕷️', art: 'spider-bot', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 4, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 10 }],
    durability: 3, deathActions: [{ kind: 'attack', value: 40 }], deathSpawn: 'gear_bug',
    flavor: '跑三趟就会过热爆炸，留下一只齿轮虫。',
  },
  {
    id: 'rocket_pod', name: '火箭炮台', icon: '🚀', art: 'missile-pod', race: 'mech', size: 's', orient: 'h', tier: 2, cd: 7, crit: 10, styles: ['attack', 'burn'],
    actions: [{ kind: 'attack', value: 14, hits: 2 }],
    durability: 2, deathActions: [{ kind: 'attack', value: 28 }, { kind: 'burn', value: 10 }], deathSpawn: 'gear_bug',
    flavor: '打完两轮齐射，把剩下的燃料一起送出去。',
  },
  {
    id: 'clock_owl', name: '发条猫头鹰', icon: '🦉', art: 'owl', race: 'mech', size: 's', orient: 'h', tier: 2, cd: 4.5, styles: ['tempo'],
    actions: [{ kind: 'haste', value: 2.1, sel: 'random', count: 2 }],
    flavor: '每隔几秒拧一圈发条，顺手也给同伴拧一圈。',
  },
  {
    id: 'chrono_cog', name: '时之齿轮', icon: '⏱️', art: 'clockwork', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 7, styles: ['tempo'],
    actions: [{ kind: 'haste', value: 2.1, sel: 'row' }],
    flavor: '整排的伙伴都踩着它的节拍前进。',
  },
  {
    id: 'hourglass_guard', retired: true, name: '沙漏守卫', icon: '⌛', art: 'sands-of-time', race: 'mech', size: 's', orient: 'v', tier: 2, styles: ['tempo'],
    actions: [],
    triggers: [{ on: 'allyHasted', actions: [{ kind: 'slow', value: 0.8, sel: 'random' }] }],
    flavor: '我方的时间流得越快，敌人的时间就流得越慢。',
  },
  {
    id: 'assembler', name: '装配工匠', icon: '🦾', art: 'robot-grab', race: 'mech', size: 'm', orient: 'v', tier: 2, cd: 6, styles: ['tempo'],
    actions: [{ kind: 'haste', value: 2.1, sel: 'adjacent' }, { kind: 'shield', value: 20 }],
    triggers: [{ on: 'allyDestroyed', fromRace: 'mech', actions: [{ kind: 'shield', value: 32 }] }],
    flavor: '机械同伴倒下时，它会抢回零件给主人做护甲。',
  },
  {
    id: 'battle_mech', name: '雷霆机甲', icon: '🤖', art: 'battle-mech', race: 'mech', size: 'm', orient: 'h', tier: 2, cd: 8, crit: 20, grievous: 15, critDmg: 50, styles: ['attack'],
    actions: [{ kind: 'attack', value: 62 }],
    flavor: '双臂是两门电磁炮，偶尔会过载打出暴击。',
  },
  {
    id: 'crossbow', retired: true, name: '连弩机关', icon: '🏹', art: 'crossbow', race: 'mech', size: 'm', orient: 'h', tier: 2, cd: 6, styles: ['attack'],
    actions: [{ kind: 'attack', value: 23 }],
    triggers: [{ on: 'selfActivate', nth: 3, recast: true }],
    flavor: '每装填三次，就会连射两轮。',
  },
  {
    id: 'guard_mech', name: '护卫机甲', icon: '🛡️', art: 'robot-golem', race: 'mech', size: 'm', orient: 'v', tier: 2, cd: 7, styles: ['regen', 'mixed'],
    actions: [{ kind: 'attack', value: 24 }, { kind: 'shield', value: 33 }],
    durability: 4, deathActions: [{ kind: 'shield', value: 111 }], deathSpawn: 'gear_bug',
    flavor: '用完最后一点能量，把整副装甲留给主人，还剩一只齿轮虫爬出来。',
  },
  {
    id: 'steam_tank', name: '蒸汽坦克', icon: '🚂', art: 'battle-tank', race: 'mech', size: 'l', orient: 'h', tier: 3, cd: 10, styles: ['attack', 'regen'],
    actions: [{ kind: 'attack', value: 72 }, { kind: 'rend', value: 15 }, { kind: 'shield', value: 52 }],
    triggers: [{ on: 'allyDestroyed', fromRace: 'mech', buffs: [{ stat: 'attack', amount: 10, target: 'self' }] }],
    flavor: '每有一台机械倒下，锅炉就烧得更旺。',
  },

  // ═════════ 植物 ═════════
  {
    id: 'mushroom', name: '腐叶蘑菇', icon: '🍄', art: 'spotted-mushroom', race: 'plant', size: 'm', orient: 'h', tier: 1, price: 6, cd: 5, crit: 25, styles: ['poison'],
    actions: [{ kind: 'poison', value: 2 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromKind: 'poison', actions: [{ kind: 'poison', value: 1 }] }],
    flavor: '邻居一放毒，它也跟着抖落一阵孢子。',
  },
  {
    id: 'miasma_bog', name: '毒雾沼泽', icon: '🌫️', art: 'swamp', race: 'plant', size: 'l', orient: 'h', tier: 3, cd: 10, crit: 25, styles: ['poison', 'tempo'],
    actions: [{ kind: 'poison', value: 21 }],
    enemyCdPer10Poison: 5,
    flavor: '毒雾越浓，敌人的动作就越迟缓。',
  },
  {
    id: 'thorn_poison', name: '毒刺藤', icon: '🌿', art: 'thorny-tentacle', race: 'plant', size: 's', orient: 'h', tier: 2, cd: 6, styles: ['mixed', 'regen', 'poison'],
    actions: [{ kind: 'regen', value: 4 }, { kind: 'poison', value: 1 }],
    flavor: '给主人输送养分的同时，把毒刺扎进敌人。',
  },
  {
    id: 'thorn_vine', name: '荆棘藤', icon: '🌿', art: 'thorny-vine', race: 'plant', size: 's', orient: 'h', tier: 1, cd: 5, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 13 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromRace: 'plant', buffs: [{ stat: 'attack', amount: 2, target: 'self' }] }],
    flavor: '和别的植物挨得越近，刺就长得越长。',
  },
  {
    id: 'cactus', name: '仙人掌卫士', icon: '🌵', art: 'cactus', race: 'plant', size: 's', orient: 'v', tier: 1, cd: 6, styles: ['regen'],
    actions: [{ kind: 'shield', value: 11 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromRace: 'plant', actions: [{ kind: 'attack', value: 3 }] }],
    flavor: '平时站岗挡刀，同伴动手时顺便扎一下。',
  },
  {
    id: 'thorn_crown', name: '荆棘王冠', icon: '👑', art: 'crown-of-thorns', race: 'plant', size: 's', orient: 'h', tier: 2, cd: 6, styles: ['regen'],
    actions: [{ kind: 'shield', value: 14 }],
    reflectPer10Shield: 2.5,
    flavor: '护甲越厚，扎回去的刺越多。',
  },
  {
    id: 'mossling', name: '苔藓精', icon: '🍃', art: 'leaf-swirl', race: 'plant', size: 's', orient: 'h', tier: 1, cd: 5, styles: ['regen'],
    actions: [{ kind: 'shield', value: 13 }],
    triggers: [{ on: 'sell', buffs: [{ stat: 'shield', amount: 3, target: 'adjacent', permanent: true }] }],
    flavor: '离开时会把苔藓铺在同伴身上，留下一层护甲。',
  },
  {
    id: 'dandelion', name: '蒲公英', icon: '🌼', art: 'dandelion-flower', race: 'plant', size: 's', orient: 'h', tier: 1, styles: ['regen', 'attack'],
    actions: [], expire: 6, deathSpawn: 'sprout', spawnCount: 2,
    flavor: '风一吹就散开，落在哪里就在哪里发芽。',
  },
  // ───── v0.11 新伙伴：节奏 / 经济 / 大器晚成 ─────
  {
    id: 'gale_hare', name: '疾风兔', icon: '🐇', art: 'rabbit', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 4, styles: ['tempo', 'attack'],
    actions: [{ kind: 'attack', value: 13 }, { kind: 'haste', value: 0.4, sel: 'adjacent' }],
    flavor: '跑得太快，连带着身边的伙伴也停不下来。',
  },
  {
    id: 'tar_golem', name: '沥青傀儡', icon: '🛢️', art: 'golem-head', race: 'mech', size: 'm', orient: 'h', tier: 2, cd: 8, styles: ['tempo', 'regen'],
    actions: [{ kind: 'slow', value: 2, count: 2 }, { kind: 'shield', value: 31 }],
    flavor: '浑身淌着黑色沥青，碰到谁谁就慢下来。',
  },
  {
    id: 'time_moth', retired: true, name: '时光蛾', icon: '🦋', art: 'butterfly', race: 'spirit', size: 's', orient: 'h', tier: 2, styles: ['tempo'],
    actions: [], triggers: [{ on: 'allyHasted', actions: [{ kind: 'attack', value: 6 }] }],
    flavor: '翅膀上的鳞粉记录着时间，时间一快，它就扑向敌人。',
  },
  {
    id: 'chrono_dragon', name: '时砂龙', icon: '⌛', art: 'dragon-spiral', race: 'dragon', size: 'l', orient: 'h', tier: 3, cd: 11, styles: ['tempo', 'attack'],
    actions: [{ kind: 'freeze', value: 1, sel: 'all' }, { kind: 'attack', value: 140 }],
    flavor: '吐出的不是火，是凝固的时间。',
  },
  // ───────── v0.20 补充：燃烧 / 剧毒流派 ─────────
  {
    id: 'ember_whelp', name: '余烬幼龙', icon: '🔥', art: 'dragon-head', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 5, styles: ['burn'],
    actions: [{ kind: 'burn', value: 3 }],
    flavor: '还喷不出火焰，只会吐一口带火星的烟，但很烫。',
  },
  {
    id: 'cinder_wyrm', name: '灰烬飞龙', icon: '🐉', art: 'wyvern', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 7, styles: ['burn'],
    actions: [{ kind: 'burn', value: 6 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'burn', amount: 2, target: 'adjacent', raceFilter: 'dragon' }] }, { on: 'battleStart', cond: 'pure', buffs: [{ stat: 'burn', amount: 2, target: 'self' }] }],
    flavor: '它掠过的地方灰烬不散，身边的龙吐息也更旺。',
  },
  {
    id: 'scale_guard', name: '炎鳞守卫', icon: '🛡️', art: 'hydra', race: 'dragon', size: 'm', orient: 'v', tier: 2, cd: 8, resBurn: 15, styles: ['burn', 'mixed'],
    actions: [{ kind: 'shield', value: 18 }, { kind: 'burn', value: 4 }],
    flavor: '鳞片烧得发红，挡住刀剑的同时把热浪推回去。',
  },
  {
    id: 'pyre_drake', name: '焚天龙', icon: '🌋', art: 'volcano', race: 'dragon', size: 'l', orient: 'h', tier: 3, cd: 11, styles: ['burn', 'attack'],
    actions: [{ kind: 'burn', value: 8 }, { kind: 'attack', value: 14 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'burn', amount: 1, target: 'raceAllies', raceFilter: 'dragon' }] }],
    flavor: '天空被它点燃的那一夜，所有的龙都抬起了头。',
  },
  {
    id: 'flame_boar', name: '焰鬃野猪', icon: '🐗', art: 'bear-head', race: 'beast', size: 'm', orient: 'h', tier: 2, cd: 7, styles: ['attack', 'burn'],
    actions: [{ kind: 'attack', value: 46 }, { kind: 'burn', value: 8 }],
    flavor: '鬃毛一抖就是一片火星，撞上来的时候连带着烧。',
  },
  {
    id: 'spark_wisp', name: '火花灵', icon: '✨', art: 'fire-ring', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 5, styles: ['burn', 'tempo'],
    actions: [{ kind: 'burn', value: 2, hits: 2 }],
    flavor: '一闪一闪的小火苗，跳到哪里，哪里就冒烟。',
  },
  {
    id: 'furnace_bot', name: '熔炉机甲', icon: '🏭', art: 'steam', race: 'mech', size: 'm', orient: 'v', tier: 2, cd: 8, resBurn: 10, styles: ['burn', 'mixed'],
    actions: [{ kind: 'burn', value: 5 }, { kind: 'shield', value: 7 }],
    flavor: '胸口是一座小熔炉，敞开炉门就是一阵热浪。',
  },
  {
    id: 'spore_cap', name: '孢子菇', icon: '🍄', art: 'mushroom-gills', race: 'plant', size: 's', orient: 'h', tier: 1, cd: 8, crit: 25, styles: ['poison'],
    actions: [{ kind: 'poison', value: 3 }],
    flavor: '轻轻一碰就喷出一团绿雾。',
  },
  {
    id: 'venom_lily', name: '毒百合', icon: '🌺', art: 'rose', race: 'plant', size: 'm', orient: 'v', tier: 2, cd: 7, crit: 25, styles: ['poison', 'regen'],
    actions: [{ kind: 'poison', value: 7 }, { kind: 'regen', value: 3 }],
    flavor: '花香让同伴精神一振，也让敌人头晕目眩。',
  },
  {
    id: 'viper', name: '蝮蛇', icon: '🐍', art: 'snake', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 6, styles: ['attack', 'poison'],
    actions: [{ kind: 'attack', value: 6 }, { kind: 'poison', value: 1 }],
    flavor: '咬一口不疼，疼的是之后。',
  },
  {
    id: 'blight_wisp', name: '瘴灵', icon: '👻', art: 'ghost', race: 'spirit', size: 's', orient: 'h', tier: 2, cd: 6, crit: 25, styles: ['poison', 'tempo'],
    actions: [{ kind: 'poison', value: 2 }, { kind: 'slow', value: 0.8, sel: 'random' }],
    flavor: '飘过之处空气发绿，连时间都变得黏稠。',
  },
  // ───────── v0.24：攻击吸血 / 暴击、护甲恢复成长、抗控 ─────────
  {
    id: 'blood_wolf', name: '血牙狼', icon: '🐺', art: 'wolf-howl', race: 'beast', size: 'm', orient: 'h', tier: 2, cd: 7, crit: 15, grievous: 20, styles: ['attack'],
    actions: [{ kind: 'attack', value: 30 }], lifesteal: 20,
    flavor: '咬得越深，主人的伤口愈合得越快。',
  },
  {
    id: 'falconer', name: '猎鹰教官', icon: '🦅', art: 'eagle-emblem', race: 'beast', size: 's', orient: 'h', tier: 2, cd: 6, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 12 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'crit', amount: 10, target: 'adjacent', kindFilter: 'attack' }] }, { on: 'allyCrit', from: 'adjacent', nth: 2, actions: [{ kind: 'attack', value: 8 }] }],
    flavor: '一声哨响，身边的同伴都知道该咬哪里。',
  },
  {
    id: 'shield_rhino', name: '盾击犀牛', icon: '🦏', art: 'shield', race: 'beast', size: 'm', orient: 'h', tier: 2, cd: 7, styles: ['regen', 'attack'],
    actions: [{ kind: 'shield', value: 17 }, { kind: 'shieldBash', value: 35 }],
    flavor: '把主人的护甲当成撞角，护甲越厚撞得越狠。',
  },
  {
    id: 'overflow_spring', name: '溢流泉精', icon: '⛲', art: 'water-drop', race: 'plant', size: 'm', orient: 'v', tier: 2, cd: 7, styles: ['regen'],
    actions: [{ kind: 'heal', value: 24 }], overhealMax: 60,
    flavor: '泉水满了就漫出来，漫出来的都化作新的生命。',
  },
  {
    id: 'life_sapling', name: '生命树苗', icon: '🌱', art: 'oak', race: 'plant', size: 's', orient: 'h', tier: 1, cd: 6, resPoison: 15, styles: ['regen'],
    actions: [{ kind: 'maxhp', value: 10 }],
    flavor: '每长高一寸，主人就多一分底气。',
  },
  {
    id: 'ward_totem', name: '镇灵图腾', icon: '🗿', art: 'crystal-ball', race: 'neutral', size: 's', orient: 'v', tier: 2, cd: 7, styles: ['mixed'],
    actions: [{ kind: 'shield', value: 22 }], controlResist: 25,
    flavor: '图腾立着的地方，寒气和迟滞都散得快。专克冰冻和减速。',
  },
  // ───────── v0.25：龙族第二打法（控制 / 攻击），燃烧被克制时也有出路 ─────────
  {
    id: 'ember_herald', name: '焰语龙使', icon: '📜', art: 'dragon-head', race: 'dragon', size: 's', orient: 'h', tier: 2, styles: ['tempo', 'burn'],
    actions: [],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromKind: 'burn', actions: [{ kind: 'haste', value: 1.7, sel: 'adjacent' }] }],
    flavor: '火一点起来，它就吹响龙哨，催着身边的同伴快些出手。',
  },
  {
    id: 'wrath_drake', name: '怒焰战龙', icon: '🐲', art: 'wyvern', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 7, crit: 10, styles: ['attack', 'burn'],
    actions: [{ kind: 'attack', value: 39 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromKind: 'burn', buffs: [{ stat: 'attack', amount: 4, target: 'self' }] }],
    flavor: '身边的火烧得越旺，它的爪子就越狠。就算敌人不怕火，也怕它。',
  },
  {
    id: 'frost_whelp', name: '霜鳞幼龙', icon: '❄️', art: 'dragon-head', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 6, styles: ['tempo', 'attack'],
    actions: [{ kind: 'freeze', value: 1.2, sel: 'random' }, { kind: 'attack', value: 12 }],
    triggers: [{ on: 'enemyFrozen', buffs: [{ stat: 'attack', amount: 2, target: 'self' }] }],
    flavor: '吐出的不是火，是一口冷气。',
  },
  {
    id: 'gold_beetle', name: '金龟子', icon: '🪲', art: 'scarab-beetle', race: 'neutral', size: 's', orient: 'h', tier: 1, price: 2, cd: 6, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 8 }], triggers: [{ on: 'battleWin', gold: 1 }],
    flavor: '打不过谁，但每打赢一场，壳上就多一点金粉。',
  },
  {
    id: 'pawn_imp', name: '当铺小鬼', icon: '👺', art: 'imp-laugh', race: 'neutral', size: 's', orient: 'h', tier: 2, price: 4, styles: ['mixed'],
    actions: [], triggers: [{ on: 'sell', gold: 6, buffs: [{ stat: 'attack', amount: 2, target: 'allAllies', permanent: true }] }],
    flavor: '把自己当掉换钱，顺手给每个同伴塞一点好处。',
  },
  {
    id: 'treasure_mimic', name: '宝箱怪', icon: '🧰', art: 'locked-chest', race: 'neutral', size: 'm', orient: 'h', tier: 2, cd: 7, crit: 10, critDmg: 40, styles: ['attack'],
    actions: [{ kind: 'attack', value: 53 }], triggers: [{ on: 'battleWin', buffs: [{ stat: 'attack', amount: 2, target: 'self', permanent: true }] }],
    flavor: '吃掉的战利品越多，牙就越利。',
  },
  {
    id: 'seed_sage', name: '种子贤者', icon: '🌰', art: 'plant-roots', race: 'plant', size: 's', orient: 'h', tier: 2, price: 4, cd: 6, styles: ['regen', 'attack'],
    starMult: [1, 2.6, 6], actions: [{ kind: 'attack', value: 9 }, { kind: 'regen', value: 1 }],
    flavor: '还只是一颗种子的时候谁都看不起它，长成了才知道厉害。',
  },
  {
    id: 'pebble_golem', name: '小石像', icon: '🗿', art: 'rock-golem', race: 'neutral', size: 'm', orient: 'v', tier: 1, price: 3, cd: 8, crit: 10, critDmg: 30, styles: ['attack'],
    starMult: [1, 2.6, 6], actions: [{ kind: 'attack', value: 29 }],
    flavor: '小时候是块会走路的石头，长大了是座会走路的山。',
  },
  {
    id: 'sprout', name: '幼苗', icon: '🌱', art: 'sprout', race: 'plant', size: 's', orient: 'h', tier: 1, cd: 5, token: true, styles: ['regen'],
    actions: [{ kind: 'attack', value: 4 }, { kind: 'regen', value: 1 }],
    flavor: '蒲公英的种子长成的小苗，也想帮上忙。',
  },
  {
    id: 'dew_fairy', name: '晨露花精', icon: '🌸', art: 'lotus-flower', race: 'plant', size: 'm', orient: 'v', tier: 2, cd: 8, styles: ['regen'],
    actions: [{ kind: 'regen', value: 10 }],
    flavor: '花瓣上的晨露滴进伤口，伤口会慢慢愈合。',
  },
  {
    id: 'sunflower', name: '向日葵', icon: '🌻', art: 'sunflower', race: 'plant', size: 's', orient: 'h', tier: 2, cd: 7, styles: ['regen'],
    actions: [{ kind: 'regen', value: 6 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'regen', amount: 1, target: 'raceAllies', raceFilter: 'plant' }, { stat: 'attack', amount: 1, target: 'raceAllies', raceFilter: 'plant' }] }],
    flavor: '把阳光分给每一株植物同伴。',
  },
  {
    id: 'maneater', name: '食人花', icon: '🌺', art: 'carnivorous-plant', race: 'plant', size: 'm', orient: 'h', tier: 2, cd: 7, styles: ['attack', 'regen'],
    actions: [{ kind: 'attack', value: 66 }, { kind: 'regen', value: 8 }],
    flavor: '咬一口，消化一会儿，养分分给主人。',
  },
  {
    id: 'ancient_tree', name: '古树守卫', icon: '🌳', art: 'tree-face', race: 'plant', size: 'l', orient: 'v', tier: 3, cd: 12, styles: ['regen'],
    actions: [{ kind: 'shield', value: 91 }, { kind: 'regen', value: 11 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'shield', amount: 8, target: 'self', perRace: 'plant' }] }],
    flavor: '森林的长者。树根连着每一株植物同伴。',
  },

  // ═════════ 灵族 ═════════
  {
    id: 'wind_chime', name: '风铃精', icon: '🎐', art: 'windchimes', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 4, styles: ['tempo'],
    actions: [{ kind: 'haste', value: 1.7, sel: 'adjacent' }],
    flavor: '风铃一响，身边的伙伴都精神起来。',
  },
  {
    id: 'slime', name: '泥沼史莱姆', icon: '🫧', art: 'slime', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 6.5, styles: ['tempo'],
    actions: [{ kind: 'slow', value: 6, sel: 'random' }],
    flavor: '黏糊糊地缠住敌人的脚步。',
  },
  {
    id: 'frost_wisp', name: '霜灵', icon: '❄️', art: 'ice-spell-cast', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 6.5, styles: ['tempo'],
    actions: [{ kind: 'freeze', value: 3, sel: 'random' }],
    flavor: '一缕寒气，悄悄冻住敌人的关节。',
  },
  {
    id: 'jellyfish', name: '冰霜水母', icon: '🪼', art: 'jellyfish', race: 'spirit', size: 'm', orient: 'v', tier: 2, cd: 5, controlResist: 10, styles: ['tempo'],
    actions: [{ kind: 'freeze', value: 4.8, sel: 'random' }, { kind: 'slow', value: 3.6, sel: 'random' }],
    flavor: '触须碰到的东西，都会结上一层霜。',
  },
  {
    id: 'ice_fire_fox', name: '冰焰狐', icon: '🦊', art: 'fox', race: 'spirit', size: 's', orient: 'h', tier: 2, cd: 6, styles: ['mixed', 'tempo', 'burn'],
    actions: [{ kind: 'freeze', value: 1.8, sel: 'random' }],
    triggers: [{ on: 'enemyFrozen', actions: [{ kind: 'burn', value: 8 }] }],
    flavor: '冰与火在它的尾巴上同时燃烧。敌人一被冻住，它就点火。',
  },
  {
    id: 'medusa', name: '蛇发女巫', icon: '🐍', art: 'medusa-head', race: 'spirit', size: 'm', orient: 'v', tier: 2, cd: 9, crit: 25, styles: ['poison', 'mixed'],
    actions: [{ kind: 'poison', value: 3 }, { kind: 'attack', value: 29 }],
    flavor: '头发是一窝毒蛇，咬人之前先吐毒。',
  },
  {
    id: 'ember_imp', name: '炎魔仔', icon: '😈', art: 'imp-laugh', race: 'spirit', size: 's', orient: 'h', tier: 1, cd: 5, styles: ['burn'],
    actions: [{ kind: 'burn', value: 3 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', fromKind: 'burn', buffs: [{ stat: 'burn', amount: 1, target: 'self' }] }],
    flavor: '一看到火就兴奋，身边的火越多，它点的火越大。',
  },
  {
    id: 'shaman', name: '祭火萨满', icon: '🔥', art: 'fire-bowl', race: 'spirit', size: 's', orient: 'h', tier: 3, cd: 8, styles: ['burn'],
    actions: [{ kind: 'burn', value: 4 }],
    triggers: [{ on: 'selfActivate', buffs: [{ stat: 'burn', amount: 2, target: 'kindAllies', kindFilter: 'burn' }] }],
    flavor: '每跳一次祭舞，所有火焰都烧得更旺。',
  },
  {
    id: 'star_apprentice', retired: true, name: '星砂学徒', icon: '🧙', art: 'wizard-face', race: 'spirit', size: 'm', orient: 'v', tier: 2, styles: ['attack', 'tempo'],
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 6, target: 'left-right' }, { stat: 'cdPct', amount: 12, target: 'left-right' }] }],
    flavor: '把星砂撒在左右同伴身上，让他们更快更狠。',
  },
  {
    id: 'drummer', retired: true, name: '鼓手地精', icon: '🥁', art: 'drum', race: 'spirit', size: 's', orient: 'h', tier: 2, styles: ['tempo'],
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'cdPct', amount: 25, target: 'adjacent' }] }],
    flavor: '鼓点一起，身边的伙伴都跟着节奏加快。',
  },
  {
    id: 'stone_giant', retired: true, name: '岩脊巨人', icon: '🗿', art: 'rock-golem', race: 'spirit', size: 'l', orient: 'h', tier: 2, cd: 11, styles: ['attack'],
    actions: [{ kind: 'attack', value: 103 }],
    triggers: [{ on: 'allyActivate', from: 'adjacent', buffs: [{ stat: 'attack', amount: 4, target: 'self' }] }],
    flavor: '山脉的精魂。身边每有动静，它就多积一分力。',
  },
  // ───── v1.2 治疗伙伴：补齐机械 / 灵族 / 龙族 / 中立（治疗随主角最大生命变强） ─────
  {
    id: 'repair_drone', name: '维修无人机', icon: '🛸', art: 'robot-grab', race: 'mech', size: 's', orient: 'h', tier: 1, cd: 6, styles: ['regen'],
    actions: [{ kind: 'heal', value: 6 }, { kind: 'shield', value: 8 }],
    flavor: '嗡嗡地绕着主人转，哪里破了补哪里。',
  },
  {
    id: 'moon_wisp', name: '月光灵', icon: '🌙', art: 'moon', race: 'spirit', size: 's', orient: 'v', tier: 2, cd: 6, resPoison: 10, controlResist: 10, styles: ['regen'],
    actions: [{ kind: 'heal', value: 12 }], healLowHp: 100,
    flavor: '越是危急的夜晚，月光越亮。',
  },
  {
    id: 'blood_whelp', name: '血龙幼崽', icon: '🩸', art: 'wyvern', race: 'dragon', size: 's', orient: 'h', tier: 2, cd: 5, styles: ['attack', 'regen'],
    actions: [{ kind: 'attack', value: 16 }], lifesteal: 60,
    flavor: '咬下去的每一口，都化作主人的血。',
  },
  {
    id: 'wander_medic', name: '行脚医师', icon: '🩹', art: 'healing', race: 'neutral', size: 'm', orient: 'v', tier: 1, cd: 7, resPoison: 20, styles: ['regen'],
    actions: [{ kind: 'heal', value: 20 }], cureBurn: 6,
    flavor: '走遍荒原的医师，药箱里总有一块湿布，专门扑火。',
  },
  // ───── v1.6 克制伙伴：针对大爆发、高频小攻击、叠护甲 ─────
  {
    id: 'frost_sniper', name: '霜眸狙手', icon: '🎯', art: 'crystal-cluster', race: 'spirit', size: 's', orient: 'v', tier: 2, cd: 7, styles: ['tempo'],
    actions: [{ kind: 'freeze', value: 3, sel: 'slowest' }, { kind: 'slow', value: 1.8, sel: 'slowest' }],
    flavor: '它只盯着最笨重的那个家伙，一箭冻住。',
  },
  {
    id: 'stone_skin', name: '石肤卫士', icon: '🪨', art: 'rock-golem', race: 'neutral', size: 'm', orient: 'h', tier: 2, cd: 9, resBurn: 10, resPoison: 10, styles: ['regen'],
    actions: [{ kind: 'shield', value: 20 }], hitReduce: 3, hitReducePct: 9,
    triggers: [{ on: 'enemyActivate', nth: 4, actions: [{ kind: 'shield', value: 8 }] }],
    flavor: '皮肤像岩石一样硬，小刀小爪划上去只留下白印。',
  },
  {
    id: 'breaker', name: '碎甲锤', icon: '🔨', art: 'gear-hammer', race: 'mech', size: 'm', orient: 'h', tier: 2, cd: 7, crit: 15, grievous: 20, critDmg: 40, lifesteal: 8, styles: ['attack'],
    actions: [{ kind: 'attack', value: 36 }, { kind: 'rend', value: 12 }], shieldBreak: true,
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'shred', amount: 50, target: 'adjacent', kindFilter: 'attack' }] }],
    flavor: '专门敲开乌龟壳的大锤，护甲越厚敲得越响。',
  },
  // ── v1.18：攻击加成 / 穿甲 / 剧毒辅助 / 护甲恢复辅助 ──
  {
    id: 'alpha_wolf', name: '头狼', icon: '🐺', art: 'wolf-head', race: 'beast', size: 's', orient: 'h', tier: 2, styles: ['attack'],
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 3, target: 'allAllies', kindFilter: 'attack' }, { stat: 'attack', amount: 2, target: 'allAllies', kindFilter: 'attack', raceFilter: 'beast' }] }, { on: 'battleStart', cond: 'pure', buffs: [{ stat: 'crit', amount: 10, target: 'raceAllies', raceFilter: 'beast' }] }],
    flavor: '它一声嚎叫，整个狼群的牙都更利了。连咬好几口的家伙最开心。',
  },
  {
    id: 'war_ape', name: '战鼓猩猩', icon: '🦍', art: 'drum', race: 'beast', size: 'm', orient: 'v', tier: 3, cd: 6, styles: ['attack'],
    actions: [{ kind: 'attack', value: 30 }],
    triggers: [{ on: 'allyActivate', fromRace: 'beast', nth: 2, buffs: [{ stat: 'attack', amount: 1, target: 'raceAllies', raceFilter: 'beast' }] }],
    flavor: '鼓点越来越急，野兽们越打越凶。',
  },
  {
    id: 'ap_magazine', name: '穿甲弹匣', icon: '🎯', art: 'crossbow', race: 'mech', size: 's', orient: 'h', tier: 2, cd: 6, styles: ['attack'],
    actions: [{ kind: 'attack', value: 11, hits: 2 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'pierce', amount: 5, target: 'row', kindFilter: 'attack' }, { stat: 'pierce', amount: 5, target: 'self' }] }],
    flavor: '给同一排的伙伴换上钨芯弹头，护甲再厚也挡不住每一发的尖儿。',
  },
  {
    id: 'smith_apprentice', name: '铁匠学徒', icon: '⚒️', art: 'anvil-impact', race: 'neutral', size: 's', orient: 'h', tier: 1, cd: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 4 }],
    triggers: [
      { on: 'battleStart', buffs: [{ stat: 'atkPct', amount: 10, target: 'adjacent', kindFilter: 'attack' }] },
      { on: 'selfActivate', buffs: [{ stat: 'attack', amount: 8, target: 'adjacent', kindFilter: 'attack' }] },
    ],
    forge: { per: 2, cap: [6, 10, 14] },
    flavor: '每抡一次锤，身边的刀就利一分，越打越锋利。每打赢一场，手艺就长进一截。',
  },
  {
    id: 'gu_witch', name: '蛊婆', icon: '🧙‍♀️', art: 'witch-face', race: 'spirit', size: 's', orient: 'h', tier: 2, cd: 6, styles: ['poison'],
    actions: [{ kind: 'poison', value: 1 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'poison', amount: 1, target: 'kindAllies', kindFilter: 'poison' }] }, { on: 'enemyActivate', nth: 4, actions: [{ kind: 'poison', value: 2 }] }],
    flavor: '往每一只毒虫的牙上再抹一点。下毒越勤快的伙伴，受益越多。',
  },
  {
    id: 'miasma_totem', name: '毒雾图腾', icon: '☠️', art: 'skull-crossed-bones', race: 'spirit', size: 's', orient: 'v', tier: 3, cd: 7, styles: ['poison', 'tempo'],
    poisonHaste: 12,
    actions: [{ kind: 'poison', value: 4 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'cdPct', amount: 12, target: 'kindAllies', kindFilter: 'poison' }] }],
    flavor: '浓雾升起，所有下毒的伙伴手脚都快了起来。',
  },
  {
    id: 'venom_bat', name: '毒翼蝙蝠', icon: '🦇', art: 'bat-wing', race: 'beast', size: 's', orient: 'h', tier: 1, cd: 4, poisonHaste: 10, styles: ['poison'],
    actions: [{ kind: 'poison', value: 2 }],
    flavor: '翅膀扇起的风让毒性发作得更快。',
  },
  {
    id: 'oak_warden', name: '橡树守卫', icon: '🌳', art: 'tree-face', race: 'plant', size: 's', orient: 'v', tier: 2, cd: 7, styles: ['regen'],
    actions: [{ kind: 'shield', value: 24 }],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'shield', amount: 6, target: 'kindAllies', kindFilter: 'shield' }, { stat: 'regen', amount: 3, target: 'kindAllies', kindFilter: 'regen' }] }],
    flavor: '老橡树的根扎得很深，护着林子里每一棵小苗。',
  },
  // ── v2.5 新伙伴：充能 / 状态计数 / 阵容条件 / 撕裂 ──
  {
    id: 'wick_mouse', name: '灯芯鼠', icon: '🐁', art: 'mouse', race: 'neutral', size: 's', orient: 'h', tier: 1, cd: 5, crit: 10, styles: ['attack', 'tempo'],
    actions: [{ kind: 'attack', value: 9 }],
    triggers: [{ on: 'enemyActivate', nth: 3, actions: [{ kind: 'haste', value: 1.2, sel: 'self' }] }],
    flavor: '叼着一截灯芯到处跑。敌人一有动静，灯芯就噼啪一跳，它也跟着窜出去。',
  },
  {
    id: 'hearth_keeper', name: '守炉人', icon: '🔥', art: 'fireplace', race: 'dragon', size: 'm', orient: 'h', tier: 2, cd: 8, styles: ['burn', 'regen'],
    actions: [{ kind: 'shield', value: 22 }],
    triggers: [{ on: 'shieldGained', nth: 2, actions: [{ kind: 'burn', value: 3 }] }],
    flavor: '老龙守着一口炉子过了几百年。炉膛每添一块铁甲，炉火就往外喷一口。',
  },
  {
    id: 'rev_scale', name: '逆鳞龙崽', icon: '🐲', art: 'spiked-dragon-head', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 6, crit: 10, styles: ['attack'],
    actions: [{ kind: 'attack', value: 15 }],
    triggers: [{ on: 'selfActivate', cond: 'low', recast: true }],
    flavor: '平时乖得很。一旦被逼到墙角，喉咙下那片倒长的鳞就竖起来了。',
  },
  {
    id: 'lone_knight', name: '孤星骑士', icon: '⚔️', art: 'black-knight-helm', race: 'neutral', size: 'm', orient: 'v', tier: 2, cd: 7, crit: 10, critDmg: 30, styles: ['attack'],
    actions: [{ kind: 'attack', value: 42 }],
    triggers: [{ on: 'battleStart', cond: 'solo', buffs: [{ stat: 'atkPct', amount: 45, target: 'self' }, { stat: 'crit', amount: 20, target: 'self' }] }],
    flavor: '从不和别的骑士并肩。身后站着的人越少，他的剑越快。',
  },
  {
    id: 'pendulum', name: '钟摆机关', icon: '🕰️', art: 'pendulum-swing', race: 'mech', size: 's', orient: 'v', tier: 2, cd: 6, styles: ['tempo'],
    actions: [{ kind: 'haste', value: 1, sel: 'adjacent' }],
    triggers: [{ on: 'selfActivate', nth: 2, actions: [{ kind: 'haste', value: 3, sel: 'self' }, { kind: 'haste', value: 1, sel: 'adjacent' }] }],
    flavor: '摆过去慢，摆回来快。每摆两下，就猛地荡回来一次。',
  },
  {
    id: 'tinder_lizard', name: '火种蜥', icon: '🦎', art: 'salamander', race: 'dragon', size: 's', orient: 'h', tier: 1, cd: 5, styles: ['burn'],
    actions: [{ kind: 'burn', value: 2 }],
    triggers: [{ on: 'allyCrit', nth: 2, actions: [{ kind: 'burn', value: 3 }] }],
    flavor: '尾巴尖上一直揣着一颗火种。身边一有火星迸出来，它就顺手扔过去。',
  },
  {
    id: 'ancient_jaw', name: '巨颚古兽', icon: '🦖', art: 'dinosaur-rex', race: 'beast', size: 'l', orient: 'h', tier: 3, cd: 12, crit: 10, critDmg: 30, styles: ['attack'],
    actions: [{ kind: 'attack', value: 75 }, { kind: 'rend', value: 30 }],
    flavor: '从冰层里醒来的老东西。猎物越大，它咬得越深。',
  },
  {
    id: 'brood_mother', name: '毒巢母虫', icon: '🕷️', art: 'spider-face', race: 'beast', size: 'm', orient: 'h', tier: 2, cd: 9, crit: 15, styles: ['poison'],
    actions: [{ kind: 'poison', value: 5 }],
    triggers: [{ on: 'enemyActivate', nth: 3, actions: [{ kind: 'poison', value: 2 }] }],
    flavor: '巢里的小虫子顺着敌人的脚步爬过去。敌人走得越勤，身上虫子越多。',
  },
  {
    id: 'moon_cat', name: '月影猫', icon: '🐈', art: 'cat', race: 'spirit', size: 's', orient: 'h', tier: 2, cd: 5, crit: 20, styles: ['attack'],
    actions: [{ kind: 'attack', value: 11 }],
    triggers: [{ on: 'battleStart', cond: 'pure', buffs: [{ stat: 'crit', amount: 20, target: 'self' }, { stat: 'critDmg', amount: 50, target: 'self' }] }, { on: 'allyCrit', nth: 3, actions: [{ kind: 'haste', value: 1, sel: 'self' }] }],
    flavor: '只在月光下现身。同伴的刀光一闪，它就跟着那道影子扑上去。',
  },
  {
    id: 'tinker', name: '流浪工匠', icon: '🧰', art: 'toolbox', race: 'neutral', size: 's', orient: 'h', tier: 1, price: 3, styles: ['mixed'],
    actions: [],
    triggers: [{ on: 'battleStart', buffs: [{ stat: 'atkPct', amount: 8, target: 'adjacent' }] }, { on: 'battleWin', buffs: [{ stat: 'attack', amount: 1, target: 'adjacent', permanent: true }] }],
    flavor: '背着工具箱四处流浪。每赢一场，就顺手给身边伙伴的兵器磨一磨。',
  },
];

/** 传说伙伴：不进商店和敌人池，只有特殊商人卖；买来就是最高品质（数值按 ★3 算），不能合成 */
export const LEGENDS: PartnerDef[] = [
  {
    id: 'storm_roc', name: '天穹神鹏', icon: '🦅', art: 'griffin-symbol', race: 'beast', size: 'm', orient: 'v', tier: 3, legend: true, cd: 6, crit: 35, critDmg: 60, grievous: 30, lifesteal: 15, styles: ['attack'],
    actions: [{ kind: 'attack', value: 30, hits: 3 }],
    flavor: '传说它一振翅就是千里，爪下从没有逃脱的猎物。',
  },
  {
    id: 'sun_phoenix', name: '不灭日凰', icon: '☀️', art: 'sun', race: 'dragon', size: 'm', orient: 'h', tier: 3, legend: true, cd: 7, resBurn: 20, styles: ['burn'],
    actions: [{ kind: 'burn', value: 9 }],
    triggers: [{ on: 'selfActivate', nth: 2, actions: [{ kind: 'detonate', value: 4 }] }],
    flavor: '太阳落下的地方，它从灰烬里一次次飞起。',
  },
  {
    id: 'plague_lord', name: '瘟疫之主', icon: '🍄', art: 'mushroom-gills', race: 'plant', size: 'm', orient: 'v', tier: 3, legend: true, cd: 4, crit: 30, resPoison: 20, enemyCdPer10Poison: 3, styles: ['poison'],
    actions: [{ kind: 'poison', value: 3 }],
    triggers: [{ on: 'enemyHealed', actions: [{ kind: 'poison', value: 12 }] }],
    flavor: '整片枯萎森林的孢子都听它号令。',
  },
  {
    id: 'world_turtle', name: '负世玄龟', icon: '🐢', art: 'turtle', race: 'neutral', size: 'm', orient: 'h', tier: 3, legend: true, cd: 9, reflectPer10Shield: 2, resPoison: 15, resBurn: 15, styles: ['regen'],
    actions: [{ kind: 'shield', value: 60 }, { kind: 'regen', value: 9 }],
    flavor: '背上驮着一座小小的岛，岛上住着三户人家。',
  },
  {
    id: 'time_weaver', name: '织时者', icon: '⏳', art: 'hourglass', race: 'spirit', size: 'm', orient: 'v', tier: 3, legend: true, cd: 5, styles: ['tempo'],
    actions: [{ kind: 'haste', value: 1.2, sel: 'row' }, { kind: 'attack', value: 22 }],
    flavor: '它手里的丝线是时间做的，轻轻一拉，同伴就快了一拍。',
  },
  {
    id: 'frost_queen', name: '冰霜女王', icon: '👑', art: 'crown', race: 'spirit', size: 'm', orient: 'h', tier: 3, legend: true, cd: 6, controlResist: 20, styles: ['tempo'],
    actions: [{ kind: 'freeze', value: 0.8, sel: 'all' }, { kind: 'slow', value: 1.5, sel: 'random', count: 2 }, { kind: 'attack', value: 18 }],
    flavor: '她走过的地方，连风都会结冰。',
  },
  {
    id: 'titan_core', name: '泰坦核心', icon: '🤖', art: 'robot-golem', race: 'mech', size: 'm', orient: 'h', tier: 3, legend: true, cd: 8, crit: 20, styles: ['attack', 'regen'],
    actions: [{ kind: 'attack', value: 40 }, { kind: 'shield', value: 30 }],
    triggers: [{ on: 'allyDestroyed', fromRace: 'mech', buffs: [{ stat: 'attack', amount: 8, target: 'self' }] }],
    flavor: '古代机械城的心脏，每倒下一台机械，它就转得更快。',
  },
];

export const PARTNER_MAP: Record<string, PartnerDef> = Object.fromEntries([...PARTNERS, ...LEGENDS].map((p) => [p.id, p]));
export const SHOP_PARTNERS = PARTNERS.filter((p) => !p.token && !p.retired);
/** 灯灵（DeepSeek）给某一局定制的伙伴：不进商店 / 敌人池，只供拥有它的存档、回放和冠军阵容使用 */
export const EXTRA_DEFS: Record<string, PartnerDef> = {};
export function registerExtraDef(d: PartnerDef) {
  EXTRA_DEFS[d.id] = d;
  const look = d.look;
  if (look && IMAGES[look]) {
    IMAGES[d.id] ??= IMAGES[look];
    if (IMAGES[look + '_full']) IMAGES[d.id + '_full'] ??= IMAGES[look + '_full'];
  }
}
export const partnerDef = (id: string): PartnerDef => {
  const d = PARTNER_MAP[id] ?? EXTRA_DEFS[id];
  if (!d) throw new Error('未知伙伴 ' + id);
  return d;
};
