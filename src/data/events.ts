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
}

// 效果在 core/run.ts 的 resolveEvent 中实现
export const EVENTS: EventDef[] = [
  {
    id: 'traveler', title: '神秘旅人', icon: '🧳',
    text: '一个裹着斗篷的旅人拦住你：“我这儿有个稀罕的伙伴，只要 4 枚金币。”',
    options: [
      { id: 'buy', label: '买下', hint: '花 4 金，获得一个随机稀有伙伴（普通品质）' },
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
];

export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
