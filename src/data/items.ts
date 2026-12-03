// 背包道具：商店购买，放进背包，需要时使用
export type ItemId = 'whet' | 'armor_scroll' | 'smoke' | 'recruit' | 'refine' | 'scout' | 'reforge' | 'inherit' | `gm_${string}`;

export interface ItemDef {
  id: ItemId;
  name: string;
  icon: string; // game-icons 名称
  price: number;
  /** 在哪里能用：map 路线上 / shop 商店里 / any 不在战斗中都行 */
  where: 'map' | 'shop' | 'any';
  /** 是否需要选一个目标（伙伴 / 秘宝） */
  target?: 'unit' | 'relic';
  desc: string;
}

export const ITEMS: ItemDef[] = [
  { id: 'whet', name: '强化石', icon: 'gem-pendant', price: 5, where: 'any', target: 'unit', desc: '选一个伙伴，主效果永久 +15%（按它当前品质的数值算：伤害、护甲、治疗、剧毒、燃烧等，至少 +3）' },
  { id: 'armor_scroll', name: '护盾卷轴', icon: 'scroll-quill', price: 4, where: 'any', desc: '下一场战斗开局获得 60 点护甲（可以和主角技能叠加）' },
  { id: 'smoke', name: '烟雾弹', icon: 'smoke-bomb', price: 5, where: 'map', desc: '跳过下一场野怪或精英战斗：直接算作胜利，但金币、经验减半（擂台和首领不能跳过）' },
  { id: 'recruit', name: '招募令', icon: 'scroll-unfurled', price: 3, where: 'shop', desc: '在商店里使用：重新进货，伙伴都换成你阵上数量最多的种族；之后 3 次商店也只出这个种族（方便凑三连）' },
  { id: 'refine', name: '秘宝精炼石', icon: 'crystal-shine', price: 7, where: 'any', target: 'relic', desc: '选一个普通或稀有秘宝升 1 级（Lv2 效果 ×1.5，Lv3 效果 ×2）。传说秘宝不能精炼；商店偶尔有卖，整局越买越贵' },
  { id: 'reforge', name: '洗练石', icon: 'gem-chain', price: 4, where: 'any', target: 'unit', desc: '（爬塔）选一个精良以上的伙伴，重新随机它词条的数值（种类不变）' },
  { id: 'inherit', name: '传承卷轴', icon: 'scroll-quill', price: 6, where: 'any', target: 'unit', desc: '（爬塔）先点一个伙伴、再点另一个：把前者的等级、经验和永久成长传给后者（前者回到 Lv1）。换伙伴时不浪费培养' },
  { id: 'scout', name: '探路罗盘', icon: 'compass', price: 3, where: 'map', desc: '在路线上使用：重新随机这一步的可选地点' },
];

export const ITEM_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<ItemId, ItemDef>;

/** 灯灵定制道具的效果（用一次就没了） */
export interface GmItemFx {
  gold?: number;
  /** 永久增加主角最大生命 */
  maxHp?: number;
  /** 下一场战斗开局护甲 */
  shield?: number;
  /** 下一场战斗开局给敌人燃烧 / 剧毒 */
  enemyBurn?: number;
  enemyPoison?: number;
  /** 选一个伙伴：主效果永久 +N%（需要目标） */
  boostPct?: number;
  exp?: number;
  /** 本次商店免费刷新次数 */
  refresh?: number;
  /** 恢复信心（命） */
  lives?: number;
}
export interface GmItemDef extends ItemDef { fx: GmItemFx; emoji: string }
/** 灯灵定制道具（按 id 登记；存档里也存一份，读档时重新登记） */
export const GM_ITEMS: Record<string, GmItemDef> = {};
export const isGmItem = (id: string) => id.startsWith('gm_');
/** 背包道具的说明（内置或灯灵定制） */
export const itemDef = (id: ItemId): ItemDef => ITEM_MAP[id] ?? GM_ITEMS[id] ?? { id, name: '失效的道具', icon: 'cracked-ball-dunk', price: 2, where: 'any', desc: '这件灯灵道具的数据丢失了，只能卖掉' };
export const BAG_SIZE = 5;
