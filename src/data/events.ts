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
      { id: 'buy', label: '买下', hint: '花 4 金，获得一个随机 ★1 稀有伙伴' },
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
      { id: 'adopt', label: '收留它', hint: '获得一个随机 ★1 普通伙伴' },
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
];

export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
