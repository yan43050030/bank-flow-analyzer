// 故事模式：5 章，每章 3 段旅程，章末首领战
import type { Race, Star } from '../core/types';

export interface StoryLine {
  /** 'hero' = 当前主角，'boss' = 本章首领，'narrator' = 旁白，其他 = 角色名 */
  who: string;
  text: string;
}

export interface BossDef {
  id: string;
  name: string;
  title: string;
  icon: string;
  art: string; // game-icons 占位
  desc: string; // 画图提示词用
  /** 招牌伙伴（不受种族开关影响），其余格子按本章种族补齐 */
  fixed: [string, Star][];
  /** 备选招牌阵容：每次挑战随机用其中一套 */
  alts?: [string, Star][][];
  hpMul: number;
  /** 首领自带的被动（秘宝 id） */
  relics: string[];
  /** 头像图片 id（AI 故事借用已有图片；缺省 boss_<id>） */
  img?: string;
  /** 首领技能（第一个是招牌技能，简单难度只有它） */
  traits?: string[];
}

export interface Chapter {
  id: string;
  name: string;
  race: Race;
  bg: string; // 背景图 id（没有时回落到 bg_map）
  scene: string; // 画图提示词用的场景描述
  intro: StoryLine[];
  bossIntro: StoryLine[];
  outro: StoryLine[];
  boss: BossDef;
}

export const SEGMENTS_PER_CHAPTER = 3;
export const STORY_STEPS = 3;

export const CHAPTERS: Chapter[] = [
  {
    id: 'ch1', name: '迷雾森林', race: 'beast', bg: 'bg_ch1',
    scene: '被浓雾笼罩的古老森林，扭曲的树根，林间零星挂着熄灭的石灯笼，远处有发红的兽眼',
    intro: [
      { who: 'narrator', text: '一夜之间，荒原上的灯一盏接一盏地熄灭了。没有灯火的地方，雾气里长出了獠牙。' },
      { who: '老村长', text: '最后一个点灯人往星陨高塔去了，再没回来。孩子，你带着这只棋匣，替我们把灯找回来吧。' },
      { who: 'hero', text: '棋匣里的伙伴们在发光……好，我先穿过这片迷雾森林。' },
    ],
    bossIntro: [
      { who: 'boss', text: '嗷——！这片林子没有灯，只有我。' },
      { who: 'hero', text: '你的眼睛……被黑雾染红了。我来帮你醒过来。' },
    ],
    outro: [
      { who: 'boss', text: '……雾散了。我守了这片森林一百年，却差点咬死自己的孩子。' },
      { who: '灰鬃狼王', text: '往南走吧，熔岩峡谷的炎母也被那团黑影缠住了。带上这盏林灯。' },
      { who: 'narrator', text: '第一盏大灯重新亮起。信心 +1。' },
    ],
    boss: {
      id: 'wolf_king', name: '灰鬃狼王', title: '迷雾之主', icon: '🐺', art: 'wolf-head',
      desc: '巨大的灰色狼王，鬃毛如钢针，眼睛被黑雾染成猩红，脚下踩着熄灭的石灯笼',
      fixed: [['iron_wolf', 2], ['rage_boar', 1], ['mantis', 1]], alts: [[['iron_wolf', 2], ['thunder_ram', 1], ['echo_bat', 1]], [['rage_boar', 2], ['lancer', 1], ['war_horn', 1]]],
      hpMul: 1.15, traits: ['enrage', 'warcry'], relics: ['beast_fang'],
    },
  },
  {
    id: 'ch2', name: '熔岩峡谷', race: 'dragon', bg: 'bg_ch2',
    scene: '赤红的熔岩峡谷，岩浆河流过黑色玄武岩，天空被火山灰染成橙色，岩壁上嵌着巨大的龙骨',
    intro: [
      { who: 'narrator', text: '峡谷里的熔岩本该温暖，如今却翻滚着黑色的泡沫。' },
      { who: '流浪铁匠', text: '炎母守着峡谷的炉心之灯，可这几天她的火变成了黑色，连龙蛋都不敢孵了。' },
      { who: 'hero', text: '那就去炉心看看。' },
    ],
    bossIntro: [
      { who: 'boss', text: '小东西，你身上有灯的味道。我讨厌那种味道！' },
      { who: 'hero', text: '你的火是用来孵蛋的，不是用来烧掉一切的。' },
    ],
    outro: [
      { who: 'boss', text: '我的火……又变回红色了。那个声音一直在我耳边说"灯是囚笼"。' },
      { who: '炎母赤焰', text: '他叫熄灯者。去齿轮废都吧，机械总督的心脏曾是一盏灯。' },
      { who: 'narrator', text: '炉心之灯重燃。信心 +1。' },
    ],
    boss: {
      id: 'flame_mother', name: '炎母赤焰', title: '炉心守护者', icon: '🐉', art: 'dragon-breath',
      desc: '盘踞在熔岩上的巨大母龙，鳞片赤红，翼膜燃烧着黑色火焰，身下护着一窝龙蛋',
      fixed: [['lava_drake', 1], ['pyro_drake', 1], ['red_whelp', 2], ['dragon_egg', 1]], alts: [[['pyro_drake', 1], ['lava_drake', 1], ['alchemy_lizard', 1], ['dragon_egg', 1]], [['phoenix', 1], ['red_whelp', 2], ['fire_fox', 1]]],
      hpMul: 1.2, traits: ['emberHide', 'warcry'], relics: ['dragon_scale', 'oil'],
    },
  },
  {
    id: 'ch3', name: '齿轮废都', race: 'mech', bg: 'bg_ch3',
    scene: '废弃的蒸汽朋克城市，生锈的巨型齿轮和烟囱，管道漏着蒸汽，街灯全部熄灭，零件散落一地',
    intro: [
      { who: 'narrator', text: '废都里的机器还在运转，只是没有人记得它们为什么运转。' },
      { who: '修表匠', text: '总督把城里所有的灯都拆了，说要造一颗"永不熄灭的心"。可他自己的心反而停了。' },
      { who: 'hero', text: '我去找他谈谈。用棋匣谈。' },
    ],
    bossIntro: [
      { who: 'boss', text: '检测到光源。执行清除程序。' },
      { who: 'hero', text: '你胸口那盏灯还在跳动——你还记得的。' },
    ],
    outro: [
      { who: 'boss', text: '……系统恢复。我把灯拆掉，是想让它们永远不会被熄灭。我错了。' },
      { who: '机械总督', text: '熄灯者在枯萎花园留下了种子。那里的女王已经被它吞掉了一半。' },
      { who: 'narrator', text: '齿轮之心重新点亮。信心 +1。' },
    ],
    boss: {
      id: 'governor', name: '机械总督', title: '废都之心', icon: '🤖', art: 'robot-golem',
      desc: '高大的黄铜机械总督，礼帽与单片眼镜，胸腔里一盏忽明忽暗的灯，背后伸出许多机械臂',
      fixed: [['steam_tank', 1], ['battle_mech', 2], ['assembler', 1]], alts: [[['steam_tank', 1], ['bomb_spider', 2], ['rocket_pod', 1]], [['guard_mech', 2], ['crossbow', 1], ['clock_owl', 1]]],
      hpMul: 1.25, traits: ['ironHide', 'thorns'], relics: ['gearbox', 'hourglass'],
    },
  },
  {
    id: 'ch4', name: '枯萎花园', race: 'plant', bg: 'bg_ch4',
    scene: '曾经华美的皇家花园如今枯萎，黑色藤蔓缠绕着破碎的喷泉和凉亭，紫色毒雾在地面流动',
    intro: [
      { who: 'narrator', text: '花园里的花都朝着同一个方向低头——星陨高塔。' },
      { who: '园丁小妖', text: '女王的根扎进了黑雾里，她说那样就不会再枯萎。可是整个花园都在枯萎。' },
      { who: 'hero', text: '剪掉坏根，花才能活。' },
    ],
    bossIntro: [
      { who: 'boss', text: '留下来吧，做我的养分。在这里，不会再有离别。' },
      { who: 'hero', text: '不会离别，也就不会再开花了。' },
    ],
    outro: [
      { who: 'boss', text: '好疼……但是，好像有阳光了。' },
      { who: '腐根女王', text: '熄灯者就在塔顶。他曾经是最后一个点灯人，你的前辈。' },
      { who: 'narrator', text: '花园之灯再度绽放。信心 +1。' },
    ],
    boss: {
      id: 'rot_queen', name: '腐根女王', title: '枯萎花园之主', icon: '🥀', art: 'thorny-vine',
      desc: '由黑色藤蔓与枯萎玫瑰组成的女王，荆棘王冠，长裙化作扎进地里的根须，周围飘着紫色毒雾',
      fixed: [['ancient_tree', 1], ['miasma_bog', 1], ['maneater', 2]], alts: [[['ancient_tree', 1], ['thorn_poison', 2], ['mushroom', 1]], [['miasma_bog', 1], ['maneater', 1], ['dew_fairy', 2], ['thorn_crown', 1]]],
      hpMul: 1.3, traits: ['regrowth', 'venomHide'], relics: ['fertile_soil', 'miasma'],
    },
  },
  {
    id: 'ch5', name: '星陨高塔', race: 'spirit', bg: 'bg_ch5',
    scene: '插入星空的高塔顶层，巨大的熄灭灯台，碎裂的星辰漂浮在空中，地面是镜面般的星图',
    intro: [
      { who: 'narrator', text: '塔很高，每一层都挂着一盏熄灭的灯，像一排闭上的眼睛。' },
      { who: 'hero', text: '狼王、炎母、总督、女王……每一盏灯都在我的棋匣里发光。' },
      { who: 'hero', text: '最后一盏，在塔顶。' },
    ],
    bossIntro: [
      { who: 'boss', text: '我点了一辈子的灯。灯亮着，人们就忘了黑夜里也有星星。' },
      { who: 'boss', text: '所以我把灯都熄了。现在，你也要来熄掉我吗？' },
      { who: 'hero', text: '我是来把灯点回去的——连同你心里那一盏。' },
    ],
    outro: [
      { who: 'boss', text: '……原来灯和星星，可以一起亮着。' },
      { who: 'narrator', text: '塔顶的大灯重新燃起，光芒一路洒向花园、废都、峡谷与森林。' },
      { who: 'narrator', text: '荒原上，灯一盏接一盏地亮了。你合上棋匣，伙伴们在里面安静地发着光。' },
      { who: 'narrator', text: '—— 故事完 ——' },
    ],
    boss: {
      id: 'extinguisher', name: '熄灯者', title: '最后的点灯人', icon: '🕯️', art: 'candle-skull',
      desc: '身披星空斗篷的老点灯人，手持熄灭的长杆灯，脸隐在兜帽阴影中，身边环绕着漂浮的碎星',
      fixed: [['shaman', 2], ['star_apprentice', 2], ['stone_giant', 1], ['medusa', 1]], alts: [[['shaman', 2], ['jellyfish', 2], ['ice_fire_fox', 2], ['stone_giant', 1]], [['medusa', 2], ['star_apprentice', 2], ['frost_wisp', 2], ['drummer', 1]]],
      hpMul: 1.45, traits: ['purify', 'lastStand', 'frostAura'], relics: ['spirit_stone', 'eye', 'heart', 'whetstone', 'hourglass'],
    },
  },
];

export const chapterOf = (segment: number) => CHAPTERS[Math.min(CHAPTERS.length - 1, Math.floor(segment / SEGMENTS_PER_CHAPTER))];
export const isBossSegment = (segment: number) => segment % SEGMENTS_PER_CHAPTER === SEGMENTS_PER_CHAPTER - 1;

/** 首领头像图片 id */
export const bossImg = (b: BossDef) => b.img ?? 'boss_' + b.id;
