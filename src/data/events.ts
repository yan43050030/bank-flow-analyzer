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
      { id: 'wish', label: '投 2 枚金币', hint: '获得一次随机附魔（选择一个伙伴）' },
      { id: 'fish', label: '捞几枚硬币', hint: '获得 3 金' },
    ],
  },
  {
    id: 'camp', title: '废弃营地', icon: '⛺',
    text: '营火还有余温，地上散落着一些物资和一本旧笔记。',
    options: [
      { id: 'notes', label: '读笔记', hint: '获得 4 经验' },
      { id: 'loot', label: '搜物资', hint: '获得 5 金' },
    ],
  },
  {
    id: 'altar', title: '附魔祭坛', icon: '🔮',
    text: '古老的祭坛上刻着七种符文，其中一种正在发光。',
    options: [
      { id: 'enchant', label: '触碰符文', hint: '免费获得一次随机附魔' },
      { id: 'leave', label: '离开', hint: '什么也不发生' },
    ],
  },
  {
    id: 'gambler', title: '骰子赌徒', icon: '🎲',
    text: '“押 4 枚金币，一半的机会翻倍再多给你 4 枚！”',
    options: [
      { id: 'bet', label: '押 4 金', hint: '50%：获得 12 金；50%：什么也没有' },
      { id: 'leave', label: '不赌', hint: '什么也不发生' },
    ],
  },
  {
    id: 'cub', title: '迷途幼崽', icon: '🐾',
    text: '草丛里有只小家伙怯生生地看着你。',
    options: [
      { id: 'adopt', label: '收留它', hint: '获得一个随机伙伴（普通品质）' },
      { id: 'feed', label: '喂点吃的再走', hint: '获得 2 经验' },
    ],
  },
  {
    id: 'spring', title: '信心之泉', icon: '💧',
    text: '泉水映出你出发时的样子。',
    options: [
      { id: 'drink', label: '饮下泉水', hint: '信心 +1（上限 5）' },
      { id: 'coins', label: '收集泉边的金砂', hint: '获得 4 金' },
    ],
  },
  // ── 不利事件：怎么选都要付出代价，只能选损失小的 ──
  {
    id: 'bandits', title: '山贼拦路', icon: '🗡️',
    text: '几个蒙面山贼跳出来：“此路是我开！留下买路钱！”',
    options: [
      { id: 'pay', label: '交钱', hint: '失去 5 金（不够就全交出去）' },
      { id: 'fight', label: '硬闯', hint: '一半几率甩开他们并抢到 6 金；一半几率被打伤，信心 -1' },
    ],
  },
  {
    id: 'storm', title: '暴风雨', icon: '⛈️',
    text: '天色骤变，狂风夹着冰雹砸下来，队伍被冲得七零八落。',
    options: [
      { id: 'shelter', label: '找地方躲雨', hint: '耽误行程，失去 3 金' },
      { id: 'push', label: '冒雨赶路', hint: '最弱的一个伙伴走散了（失去它），但获得 3 经验' },
    ],
  },
  {
    id: 'thief', title: '扒手', icon: '🦝',
    text: '一只浣熊叼着你的钱袋窜进了树丛！',
    options: [
      { id: 'chase', label: '追上去', hint: '一半几率追回并多捡 3 金；一半几率追丢，失去 5 金' },
      { id: 'let', label: '算了', hint: '失去 3 金' },
    ],
  },
  {
    id: 'miasma', title: '瘴气沼泽', icon: '☠️',
    text: '前方是一片冒着紫色气泡的沼泽，绕过去要多走很远。',
    options: [
      { id: 'cross', label: '直接穿过', hint: '主角最大生命永久 -20' },
      { id: 'detour', label: '绕路', hint: '失去 4 金' },
    ],
  },
  {
    id: 'cursed', title: '诅咒石像', icon: '🗿',
    text: '路边的石像突然睁开眼睛：“献上祭品，否则留下你的勇气。”',
    options: [
      { id: 'offer', label: '献上一个伙伴', hint: '失去阵上最弱的一个伙伴，石像给你 1 个随机秘宝' },
      { id: 'refuse', label: '拒绝', hint: '信心 -1' },
    ],
  },
  // ── 抉择：有得有失 ──
  {
    id: 'blackmarket', title: '黑市商人', icon: '🎭',
    text: '一个戴面具的商人打量着你的伙伴：“我只收最好的货。拿你最强的那个来，换我压箱底的宝贝。”',
    options: [
      { id: 'trade', label: '成交', hint: '交出品质最高的一个伙伴，换一件秘宝（交出史诗换传说秘宝，精良换稀有）' },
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
      { id: 'fuse', label: '献上伙伴', hint: '最弱的一个伙伴献祭，随机另一个伙伴品质 +1 并继承它的附魔' },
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
];

export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
