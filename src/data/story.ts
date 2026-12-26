// 故事模式：两部，每部 5 章，每章 3 段旅程，章末首领战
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
      hpMul: 1.08, traits: ['emberHide', 'warcry'], relics: ['dragon_scale', 'oil'],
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
      hpMul: 1.42, traits: ['regrowth', 'venomHide'], relics: ['fertile_soil', 'miasma'],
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

/** 第二部「长明之灾」：灯重新亮了，却再也不肯熄灭 */
export const CHAPTERS2: Chapter[] = [
  {
    id: 'p2c1', name: '白夜冰原', race: 'beast', bg: 'bg_ch1',
    scene: '永远是白天的冰原，低垂的太阳不肯落下，雪地反射刺眼的白光，冰面上立着一排烧得通红、永不熄灭的灯柱，疲惫的野兽蜷在雪洞外',
    intro: [
      { who: 'narrator', text: '灯重新亮起的第三年，荒原北边的冰原上，太阳忘了落山。' },
      { who: '老点灯人', text: '是我，从前的熄灯者。孩子，这回不对劲的不是黑夜，是光——有人把灯点成了"长明"，再也熄不掉。' },
      { who: '老点灯人', text: '冰原上的野兽已经一个冬天没合过眼了。没有黑夜，它们没法冬眠。' },
      { who: 'hero', text: '灯是为了照亮黑夜，不是为了把黑夜赶尽杀绝。我去看看。' },
    ],
    bossIntro: [
      { who: 'boss', text: '吼……太亮了……我已经三百天没有睡过觉了。' },
      { who: 'boss', text: '谁再点灯，我就撕碎谁！' },
      { who: 'hero', text: '我不是来点灯的。我是来帮你把灯调暗一点。' },
    ],
    outro: [
      { who: 'boss', text: '……天黑了。原来黑夜这么暖和。' },
      { who: '永昼熊王', text: '那些长明灯不是野兽点的。灯芯是从南边海湾漂来的，上面刻着一棵树的印记。' },
      { who: 'narrator', text: '冰原的灯柱暗了下去，变回了会眨眼的灯。信心 +1。' },
    ],
    boss: {
      id: 'sun_bear', name: '永昼熊王', title: '不眠的冰原之主', icon: '🐻', art: 'bear-head',
      desc: '庞大的白色冰原巨熊，双眼布满血丝、眼下乌青，皮毛上结着冰霜，背后是永不落下的白色太阳和燃烧的灯柱',
      fixed: [['frost_bear', 1], ['alpha_wolf', 2], ['war_ape', 1]], alts: [[['frost_bear', 1], ['blood_wolf', 2], ['falconer', 1]], [['war_ape', 1], ['venom_bat', 2], ['plague_beetle', 1]]],
      hpMul: 1.2, traits: ['steadfast', 'enrage'], relics: ['beast_fang', 'war_banner'],
    },
  },
  {
    id: 'p2c2', name: '沉灯海湾', race: 'spirit', bg: 'bg_ch5',
    scene: '夜里也亮如白昼的海湾，海面下沉着成千上万盏发光的灯，一座过亮的灯塔把光柱打向四面八方，水母和海灵在光里迷失方向',
    intro: [
      { who: 'narrator', text: '海湾的灯塔从前只在雾夜里亮。现在它一刻不停，把整片海照得像一面镜子。' },
      { who: '渔家女孩', text: '鱼群看不见星星，就找不到回家的路。爷爷的船也再没回来。' },
      { who: '老点灯人', text: '灯塔里住着潮汐歌者。她的歌能让灯熄灭，也能让灯永远燃烧。' },
      { who: 'hero', text: '那就请她换一首歌。' },
    ],
    bossIntro: [
      { who: 'boss', text: '只要灯一直亮着，就不会再有船沉在黑暗里了。' },
      { who: 'boss', text: '你看，我把每一盏沉下去的灯都捞了回来，让它们永远唱下去……' },
      { who: 'hero', text: '可是现在，连回家的星星都被你淹没了。' },
    ],
    outro: [
      { who: 'boss', text: '……星星。我已经忘了海上的星星有多亮。' },
      { who: '潮汐歌者', text: '教我唱长明之歌的，是一位从沙海来的龙。他说，光越亮，就越不会失去。' },
      { who: 'narrator', text: '灯塔只在雾夜里亮了。海面上，星星一颗颗浮了出来。信心 +1。' },
    ],
    boss: {
      id: 'tide_singer', name: '潮汐歌者', title: '灯塔的塞壬', icon: '🧜', art: 'mermaid',
      desc: '半透明的海灵歌姬，长发像流动的海水，裙摆是发光的水母触须，怀里抱着一盏沉船上捞起的旧灯，身后是光柱刺眼的灯塔',
      fixed: [['jellyfish', 2], ['frost_sniper', 1], ['moon_wisp', 1]], alts: [[['medusa', 1], ['gu_witch', 2], ['miasma_totem', 1]], [['frost_wisp', 2], ['jellyfish', 1], ['ice_fire_fox', 1]]],
      hpMul: 1.25, traits: ['frostAura', 'antidote'], relics: ['spirit_stone', 'ice_crystal'],
    },
  },
  {
    id: 'p2c3', name: '琉璃沙海', race: 'dragon', bg: 'bg_ch2',
    scene: '被烈日烤成琉璃的沙漠，沙丘表面像玻璃一样反光，地平线上有两个太阳，巨大的龙骨半埋在琉璃沙里，空气因高温扭曲',
    intro: [
      { who: 'narrator', text: '沙海里多了一个太阳。它不在天上，而是蜷在沙丘中央，一呼一吸。' },
      { who: '骆驼商人', text: '沙子都被烧成了琉璃，脚底下全是镜子。白天看不见路，晚上……已经没有晚上了。' },
      { who: '炎母赤焰', text: '那是日冕古龙，我的老师。他活了太久，害怕自己的火有一天会熄灭。' },
      { who: 'hero', text: '害怕熄灭，所以烧掉一切吗……' },
    ],
    bossIntro: [
      { who: 'boss', text: '我见过太多的火熄灭了。龙的火，人的火，灯的火。' },
      { who: 'boss', text: '所以我成了太阳。太阳，是不会熄灭的。' },
      { who: 'hero', text: '太阳也会落山。正因为会落山，明天它升起来的时候大家才会高兴。' },
    ],
    outro: [
      { who: 'boss', text: '……落日。好久没有看过落日了。原来火变小的时候，也很美。' },
      { who: '日冕古龙', text: '长明之歌不是我写的。天穹工坊的机匠造了一千面镜子，说要把光送到每一个角落。' },
      { who: 'narrator', text: '第二个太阳沉进沙丘，沙海迎来了第一个夜晚。信心 +1。' },
    ],
    boss: {
      id: 'corona_dragon', name: '日冕古龙', title: '自称太阳的龙', icon: '☀️', art: 'sun',
      desc: '蜷伏在琉璃沙丘上的金色古龙，鳞片像熔化的金子，背后燃着一圈日冕般的火环，眼睛刺目如正午的太阳',
      fixed: [['pyre_drake', 1], ['ember_herald', 1], ['cinder_wyrm', 1], ['ember_whelp', 2]], alts: [[['elder_dragon', 1], ['wrath_drake', 1], ['blood_whelp', 1]], [['chrono_dragon', 1], ['scale_guard', 1], ['alchemy_lizard', 1]]],
      hpMul: 1.3, traits: ['emberHide', 'sunder'], relics: ['dragon_scale', 'dragon_brazier'],
    },
  },
  {
    id: 'p2c4', name: '天穹工坊', race: 'mech', bg: 'bg_ch3',
    scene: '漂浮在云层上的黄铜工坊，上千面可转动的巨大镜子把阳光反射向大地，齿轮和传送带在云间运转，光束交织成网',
    intro: [
      { who: 'narrator', text: '云层上方，有一座看不见尽头的工坊。千面镜子转动着，把光一束一束扔向大地。' },
      { who: '机械总督', text: '千镜机匠是我造的第一台机器。他的使命是"让每个角落都有光"——我当年写下的指令。' },
      { who: '机械总督', text: '可我忘了告诉他：也要给黑夜留一个角落。' },
      { who: 'hero', text: '那就去把这一行补上。' },
    ],
    bossIntro: [
      { who: 'boss', text: '检测到阴影。阴影是错误。错误必须修正。' },
      { who: 'boss', text: '一千面镜子，照亮一千个角落。我没有错，我只是在执行指令。' },
      { who: 'hero', text: '指令写漏了一句。我来帮你补上它。' },
    ],
    outro: [
      { who: 'boss', text: '……指令更新：黑夜，不是错误。' },
      { who: '千镜机匠', text: '那些长明灯的灯芯，都来自同一棵树。它长在荒原最初的那个村子里。' },
      { who: 'hero', text: '最初的村子……那是我出发的地方。' },
      { who: 'narrator', text: '镜子一面接一面转向天空，工坊里第一次有了影子。信心 +1。' },
    ],
    boss: {
      id: 'mirror_smith', name: '千镜机匠', title: '天穹工坊之主', icon: '🪞', art: 'shield-reflect',
      desc: '身形瘦长的黄铜机械工匠，头部是一面会转动的圆镜，背后展开扇形排列的许多小镜子，手持扳手和聚光透镜，周围光束纵横',
      fixed: [['breaker', 1], ['ap_magazine', 2], ['assembler', 1]], alts: [[['steam_tank', 1], ['furnace_bot', 1], ['rocket_pod', 1]], [['battle_mech', 2], ['crossbow', 1], ['repair_drone', 1]]],
      hpMul: 1.35, traits: ['bulwark', 'thorns'], relics: ['gearbox', 'ap_arrow'],
    },
  },
  {
    id: 'p2c5', name: '长明灯树', race: 'plant', bg: 'bg_ch4',
    scene: '荒原最初的村庄中央长出一棵参天巨树，每一片叶子都是一盏燃烧的灯，树根缠住了整个村子，天空被树冠的光照成白色，没有一丝阴影',
    intro: [
      { who: 'narrator', text: '你回到了出发的村子。村子还在，只是被一棵发光的巨树整个抱住了。' },
      { who: '老点灯人', text: '每一片叶子都是一盏灯。这就是长明之树。' },
      { who: 'hero', text: '树下面那个人……是老村长。' },
      { who: '老点灯人', text: '那一夜灯全灭的时候，他是最害怕的那一个。' },
    ],
    bossIntro: [
      { who: 'boss', text: '孩子，你回来了。你看，我再也不会让黑夜回来了。' },
      { who: 'boss', text: '那一夜，我听见整个村子在哭。我发誓，再也不要有那样的夜晚。' },
      { who: 'hero', text: '村长，那一夜我也在。可是后来，我们是一盏一盏把灯点回去的——' },
      { who: 'hero', text: '正因为有过黑夜，大家才学会了守着灯。' },
    ],
    outro: [
      { who: 'boss', text: '……好黑啊。可是，我好像不那么怕了。' },
      { who: '老村长', text: '因为你们都在这里。' },
      { who: 'narrator', text: '长明之树落下了所有的叶子。每一片落地的叶子，都变成了一盏会熄灭、也会再点亮的灯。' },
      { who: 'narrator', text: '那天晚上，荒原迎来了久违的夜空。灯和星星，一起亮着。' },
      { who: 'narrator', text: '—— 第二部 完 ——' },
    ],
    boss: {
      id: 'lamp_elder', name: '长明村长', title: '长明之树的守护者', icon: '🌳', art: 'tree-face',
      desc: '与发光巨树融为一体的白发老村长，下半身化作树根扎进村庄，手中握着一盏亮得刺眼的提灯，头顶树冠上挂满燃烧的叶片灯',
      fixed: [['ancient_tree', 1], ['oak_warden', 2], ['sunflower', 1], ['venom_lily', 1]], alts: [[['miasma_bog', 1], ['thorn_crown', 1], ['life_sapling', 2], ['dew_fairy', 1]], [['maneater', 2], ['seed_sage', 1], ['overflow_spring', 1], ['oak_warden', 1]]],
      hpMul: 1.5, traits: ['regrowth', 'wither', 'lastStand'], relics: ['fertile_soil', 'world_tree', 'heart', 'war_banner', 'hourglass'],
    },
  },
];

export interface StoryBook {
  id: number;
  name: string;
  desc: string;
  /** 通关结语 */
  ending: string;
  chapters: Chapter[];
}

export const BOOKS: StoryBook[] = [
  { id: 1, name: '第一部 · 灯火重燃', desc: '灯一夜之间全灭了，穿过五片土地把灯找回来', ending: '荒原的灯，全部重新亮起。', chapters: CHAPTERS },
  { id: 2, name: '第二部 · 长明之灾', desc: '灯再也不肯熄灭，没有黑夜的荒原开始失控（首领更强）', ending: '黑夜回来了，灯和星星一起亮着。', chapters: CHAPTERS2 },
];
export const bookOf = (id?: number) => BOOKS.find((b) => b.id === id) ?? BOOKS[0];

export const chapterOf = (segment: number) => CHAPTERS[Math.min(CHAPTERS.length - 1, Math.floor(segment / SEGMENTS_PER_CHAPTER))];
export const isBossSegment = (segment: number) => segment % SEGMENTS_PER_CHAPTER === SEGMENTS_PER_CHAPTER - 1;

/** 首领头像图片 id */
export const bossImg = (b: BossDef) => b.img ?? 'boss_' + b.id;
