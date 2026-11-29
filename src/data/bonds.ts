// 伙伴羁绊：两个特定伙伴相邻时，开战喊一句台词，双方主效果 +20%
export interface Bond {
  a: string;
  b: string;
  name: string;
  /** 开战时的台词（a 说） */
  line: string;
}

export const BONDS: Bond[] = [
  { a: 'iron_wolf', b: 'blood_wolf', name: '狼群', line: '嗷呜——跟紧，别掉队！' },
  { a: 'red_whelp', b: 'ember_whelp', name: '幼龙兄弟', line: '哥哥喷火，我也喷火！' },
  { a: 'frost_whelp', b: 'ember_whelp', name: '冰火双生', line: '一冷一热，看你怎么挡！' },
  { a: 'forest_deer', b: 'moss_turtle', name: '森林守护', line: '慢慢来，我们挡在前面。' },
  { a: 'mushroom', b: 'spore_cap', name: '孢子共生', line: '噗——一起把孢子撒出去！' },
  { a: 'clock_owl', b: 'chrono_cog', name: '报时', line: '咕咕，齿轮对准了，准时出击。' },
  { a: 'hawk', b: 'falconer', name: '鹰与驯鹰人', line: '去吧，盯住它的眼睛！' },
  { a: 'elder_dragon', b: 'dragon_egg', name: '龙王护卵', line: '谁敢靠近我的孩子？' },
  { a: 'thorn_vine', b: 'thorn_crown', name: '荆棘之冠', line: '藤蔓缠紧，刺都朝外！' },
  { a: 'gear_bug', b: 'assembler', name: '工匠与学徒', line: '螺丝拧紧了，开工！' },
  { a: 'fire_fox', b: 'ice_fire_fox', name: '狐族', line: '尾巴一甩，冰火齐下！' },
  { a: 'medusa', b: 'viper', name: '蛇窟', line: '嘶——别看她的眼睛，看我的牙。' },
];

/** 一个伙伴参与的所有羁绊（详情页用） */
export function bondsOf(id: string): { bond: Bond; partner: string }[] {
  return BONDS.filter((x) => x.a === id || x.b === id).map((bond) => ({ bond, partner: bond.a === id ? bond.b : bond.a }));
}
