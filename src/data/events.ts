export interface EventOption {
  label: string;
  hint: string;
  id: string;
}

export interface EventDef {
  id: string;
  title: string;
  icon: string;
  text: string;
  options: EventOption[];
  /** 特殊事件：不进随机池（比如爬塔每 5 层的岔路） */
  special?: boolean;
  /** 属于哪条事件链 */
  chain?: string;
}

// 效果在 core/run.ts 的 resolveEvent 中实现
export const EVENTS: EventDef[] = [
  {
    id: 'traveler', title: '神秘旅人', icon: '🧳',
    text: '一个裹着斗篷的旅人拦住你，掀开货箱：“精良的伙伴、少见的强者、好秘宝，都比城里便宜。不过我只卖你一件。”',
    options: [
      { id: 'buy', label: '买下', hint: '花 4 金，获得一个稀有伙伴' },
      { id: 'leave', label: '离开', hint: '什么也不发生' },
    ],
  },
  {
    id: 'fountain', title: '许愿泉', icon: '⛲',
    text: '泉水闪着微光，池底躺满了硬币。',
    options: [
      { id: 'wish', label: '投 2 枚金币', hint: '获得一次随机附魔（小 / 中，选择一个伙伴）' },
      { id: 'fish', label: '捞几枚硬币', hint: '获得 {g4} 金' },
    ],
  },
  {
    id: 'camp', title: '废弃营地', icon: '⛺',
    text: '营火还有余温，地上散落着一些物资和一本旧笔记。',
    options: [
      { id: 'notes', label: '读笔记', hint: '获得 {x5} 经验' },
      { id: 'loot', label: '搜物资', hint: '获得 {g6} 金' },
    ],
  },
  {
    id: 'altar', title: '附魔祭坛', icon: '🔮',
    text: '古老的祭坛上刻着七种符文，其中一种正在发光。',
    options: [
      { id: 'enchant', label: '触碰符文', hint: '免费获得一次中级随机附魔' },
      { id: 'pry', label: '撬下符文石', hint: '拿去卖，获得 {g7} 金' },
    ],
  },
  {
    id: 'gambler', title: '骰子赌徒', icon: '🎲',
    text: '“押上金币，一半的机会翻三倍！”',
    options: [
      { id: 'bet', label: '押 {g4} 金', hint: '50%：拿回 {g12} 金；50%：什么也没有' },
      { id: 'leave', label: '不赌', hint: '什么也不发生' },
    ],
  },
  {
    id: 'cub', title: '迷途幼崽', icon: '🐾',
    text: '草丛里有只小家伙怯生生地看着你。',
    options: [
      { id: 'adopt', label: '收留它', hint: '获得一个随机伙伴（旅程越往后越强：前期普通，中期稀有，后期稀有精良）' },
      { id: 'feed', label: '喂点吃的再走', hint: '获得 {x4} 经验' },
    ],
  },
  {
    id: 'spring', title: '信心之泉', icon: '💧',
    text: '泉水映出你出发时的样子。',
    options: [
      { id: 'drink', label: '饮下泉水', hint: '信心 +1（已满则主角最大生命永久 +{h15}）' },
      { id: 'coins', label: '收集泉边的金砂', hint: '获得 {g5} 金' },
    ],
  },
  {
    id: 'shrine', title: '秘宝神龛', icon: '🏺',
    text: '山洞深处有一座小神龛，供台上的光正好能照到你随身的秘宝。',
    options: [
      { id: 'bless', label: '把秘宝放上供台', hint: '随机一件已有秘宝升 1 级（没有秘宝时：获得一件普通秘宝）' },
      { id: 'coins', label: '拿走供奉的金币', hint: '获得 {g8} 金' },
    ],
  },
  {
    id: 'mentor', title: '流浪老兵', icon: '🎖️',
    text: '篝火旁坐着一位缺了只耳朵的老兵：“我教过不少队伍。让我看看你的人——或者，听我讲讲打仗的门道。”',
    options: [
      { id: 'drill', label: '请他操练伙伴', hint: '阵上最强的一个未满星伙伴品质 +1' },
      { id: 'talk', label: '听他讲故事', hint: '获得 {x8} 经验' },
    ],
  },
  // ── 不利事件：二选一，损失随旅程增长，但不会让你失去伙伴 ──
  {
    id: 'bandits', title: '山贼拦路', icon: '🗡️',
    text: '几个蒙面山贼跳出来：“此路是我开！留下买路钱！”',
    options: [
      { id: 'pay', label: '交钱', hint: '失去 {g5} 金（不够就全交出去）' },
      { id: 'fight', label: '硬闯', hint: '60% 甩开他们并抢到 {g8} 金；40% 被打伤：下一场战斗主角生命 -15%' },
    ],
  },
  {
    id: 'storm', title: '暴风雨', icon: '⛈️',
    text: '天色骤变，狂风夹着冰雹砸下来，队伍被冲得七零八落。',
    options: [
      { id: 'shelter', label: '找地方躲雨', hint: '耽误行程，失去 {g3} 金' },
      { id: 'push', label: '冒雨赶路', hint: '获得 {x4} 经验，但队伍淋透了：下一场战斗所有伙伴冷却慢 10%' },
    ],
  },
  {
    id: 'thief', title: '扒手', icon: '🦝',
    text: '一只浣熊叼着你的钱袋窜进了树丛！',
    options: [
      { id: 'chase', label: '追上去', hint: '一半几率追回并多捡 {g4} 金；一半几率追丢，失去 {g5} 金' },
      { id: 'let', label: '算了', hint: '失去 {g3} 金' },
    ],
  },
  {
    id: 'miasma', title: '瘴气沼泽', icon: '☠️',
    text: '前方是一片冒着紫色气泡的沼泽，绕过去要多走很远。',
    options: [
      { id: 'cross', label: '直接穿过', hint: '主角最大生命永久 -{h15}，但在沼泽里捡到 {g6} 金' },
      { id: 'detour', label: '绕路', hint: '失去 {g4} 金' },
    ],
  },
  {
    id: 'cursed', title: '诅咒石像', icon: '🗿',
    text: '路边的石像突然睁开眼睛：“献上祭品，否则承受我的诅咒。”',
    options: [
      { id: 'offer', label: '献上金币', hint: '花 {g9} 金，石像给你 1 件随机秘宝（普通或稀有）' },
      { id: 'refuse', label: '拒绝', hint: '诅咒：下一场战斗敌人生命 +20%' },
    ],
  },
  // ── 抉择 ──
  {
    id: 'blackmarket', title: '黑市商人', icon: '🎭',
    text: '一个戴面具的商人打量着你的伙伴：“我只收最好的货。拿你最强的那个来，换我压箱底的宝贝，再按市价付你钱。”',
    options: [
      { id: 'trade', label: '成交', hint: '交出品质最高的一个伙伴：按卖价拿钱，再换一件秘宝（史诗换传说秘宝，精良换稀有）' },
      { id: 'leave', label: '不卖', hint: '什么也不发生' },
    ],
  },
  {
    id: 'pact', title: '血之契约', icon: '🩸',
    text: '路边的石碑上刻着一行字：“以险换财。签下名字，前路更凶，收获更丰。”',
    options: [
      { id: 'sign', label: '签下契约', hint: '接下来 3 场战斗：敌人生命 +25%，金币翻倍' },
      { id: 'leave', label: '绕过石碑', hint: '什么也不发生' },
    ],
  },
  {
    id: 'fusion', title: '融合祭坛', icon: '⚗️',
    text: '祭坛中央有两个凹槽，刻着古老的铭文：“二者合一，强者更强。”',
    options: [
      { id: 'fuse', label: '献上伙伴', hint: '最弱的一个伙伴化作光点，融进阵上最强的未满星伙伴：品质 +1 并继承附魔' },
      { id: 'leave', label: '离开', hint: '什么也不发生' },
    ],
  },
  {
    id: 'towerfork', title: '塔中岔路', icon: '🪜', special: true,
    text: '楼梯在这里分成两条：一条透出刺眼的红光和金币的叮当声，另一条通向一间安静的歇脚屋。',
    options: [
      { id: 'elite', label: '走红光那条（精英层）', hint: '下一层的敌人强度 +30%，但这一层所有战斗金币 ×1.6' },
      { id: 'rest', label: '去歇脚屋（休整层）', hint: '信心 +1，再捡一块洗练石' },
    ],
  },
  {
    id: 'towercamp', title: '高塔营地', icon: '⛺', special: true,
    text: '打倒区首领后，你在楼梯口找到一处还亮着篝火的营地。下次进塔可以直接从这里出发。',
    options: [
      { id: 'rest', label: '围着篝火休息', hint: '信心回满' },
      { id: 'forge', label: '借营地的铁砧', hint: '身上和背包里的器物各有一件随机 +1 级' },
      { id: 'supply', label: '翻翻补给箱', hint: '金币 +25，再捡一块洗练石' },
    ],
  },
  // ───── 事件链：三段式小故事，跨旅程延续（第一段从随机奇遇里出现，之后每段旅程的奇遇接着讲）─────
  {
    id: 'lamp_1', title: '路边的灯匠 · 一', icon: '🏮', special: true, chain: 'lamp',
    text: '一位老灯匠坐在路边，手里的风灯碎了一角，荒原的风正往里灌。“能帮我补一下吗？这盏灯我提了四十年。”',
    options: [
      { id: 'help', label: '帮他补灯', hint: '花 4 金；故事会继续' },
      { id: 'leave', label: '赶路', hint: '什么也不发生，故事结束' },
    ],
  },
  {
    id: 'lamp_2', title: '路边的灯匠 · 二', icon: '🏮', special: true, chain: 'lamp',
    text: '又遇到了那位灯匠，他的灯亮得很稳。“上回多谢你。我没什么好东西，这瓶灯油你收着——或者，让我跟你走一段？”',
    options: [
      { id: 'oil', label: '收下灯油', hint: '获得 {x6} 经验；故事会继续' },
      { id: 'join', label: '请他同行', hint: '现在没有奖励，下次见面回报更大' },
    ],
  },
  {
    id: 'lamp_3', title: '路边的灯匠 · 终', icon: '🏮', special: true, chain: 'lamp',
    text: '灯匠的作坊藏在一棵枯树里，满墙都是灯。“挑一样吧，算是我这把老骨头的谢礼。”',
    options: [
      { id: 'relic', label: '一件秘宝', hint: '获得一件随机秘宝（同行过：必定是稀有）' },
      { id: 'leave', label: '一袋金币', hint: '获得 {g10} 金（同行过：{g16} 金）' },
    ],
  },
  {
    id: 'egg_1', title: '无主的龙蛋 · 一', icon: '🥚', special: true, chain: 'egg',
    text: '灰烬堆里埋着一颗温热的蛋，蛋壳上有细细的金纹。四周没有巢，也没有母龙的影子。',
    options: [
      { id: 'take', label: '带走它', hint: '故事会继续' },
      { id: 'leave', label: '不碰它', hint: '捡走旁边的 {g3} 金，故事结束' },
    ],
  },
  {
    id: 'egg_2', title: '无主的龙蛋 · 二', icon: '🥚', special: true, chain: 'egg',
    text: '夜里，背包里的蛋越来越烫，偶尔还会轻轻晃一下。',
    options: [
      { id: 'warm', label: '用金币烧火暖它', hint: '花 5 金；孵出来的龙更强' },
      { id: 'leave', label: '随它去', hint: '不花钱；故事继续' },
    ],
  },
  {
    id: 'egg_3', title: '无主的龙蛋 · 终', icon: '🐉', special: true, chain: 'egg',
    text: '“咔”的一声，蛋壳裂开，一只小龙探出脑袋，冲着你喷了一小口火。',
    options: [
      { id: 'leave', label: '欢迎新伙伴', hint: '获得一只龙族伙伴（暖过：品质 +1；旅程后期再 +1）' },
    ],
  },
  {
    id: 'cart_1', title: '翻倒的商队 · 一', icon: '🛒', special: true, chain: 'cart',
    text: '一辆商队马车翻在沟里，货物撒了一地。车主急得直跺脚，远处已经有野兽的叫声。',
    options: [
      { id: 'help', label: '帮忙扶车', hint: '故事会继续' },
      { id: 'leave', label: '顺手捡点货', hint: '获得 {g6} 金，故事结束' },
    ],
  },
  {
    id: 'cart_2', title: '翻倒的商队 · 二', icon: '🛒', special: true, chain: 'cart',
    text: '商队老板认出了你：“恩人！生意刚缓过来。要现钱，还是收下商队的信物？信物到了总号能换好东西。”',
    options: [
      { id: 'token', label: '收下信物', hint: '故事会继续' },
      { id: 'leave', label: '要现钱', hint: '获得 {g8} 金，故事结束' },
    ],
  },
  {
    id: 'cart_3', title: '翻倒的商队 · 终', icon: '🏪', special: true, chain: 'cart',
    text: '商队总号灯火通明。掌柜看了看信物，把你领进后库：“老板吩咐过，随便挑。”',
    options: [
      { id: 'partner', label: '挑一个伙伴', hint: '获得一个精良的稀有伙伴' },
      { id: 'leave', label: '挑一件秘宝', hint: '获得一件随机秘宝' },
    ],
  },
];

/** 事件链：每局最多遇到其中两条 */
export const CHAINS = ['lamp', 'egg', 'cart'];

export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
