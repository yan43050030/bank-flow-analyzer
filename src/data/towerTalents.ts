// 星砂天赋：高塔远征专用的永久成长（只在爬塔生效）
export interface TowerTalent {
  id: string;
  name: string;
  icon: string;
  desc: (lv: number) => string;
  cost: number[];
}

export const TOWER_TALENTS: TowerTalent[] = [
  { id: 'pack', name: '大行囊', icon: 'knapsack', desc: (lv) => `每次进塔可以多带 ${lv} 件器物（基础 2 件）`, cost: [20, 45, 90] },
  { id: 'purse', name: '塔前盘缠', icon: 'two-coins', desc: (lv) => `进塔金币 +${lv * 5}`, cost: [10, 25, 50] },
  { id: 'grit', name: '坚韧', icon: 'heart-plus', desc: (lv) => `信心 +${lv}`, cost: [40, 100] },
  { id: 'drill', name: '塔中修行', icon: 'spell-book', desc: (lv) => `伙伴经验 +${lv * 20}%`, cost: [15, 35, 70] },
  { id: 'trade', name: '塔商熟客', icon: 'shop', desc: (lv) => `塔里商店价格 -${lv * 5}%`, cost: [15, 35, 70] },
  { id: 'sand', name: '星砂亲和', icon: 'crystal-shine', desc: (lv) => `获得的星砂 +${lv * 15}%`, cost: [20, 50, 100] },
  { id: 'loot', name: '寻宝直觉', icon: 'compass', desc: (lv) => `器物掉落几率 +${lv * 10}%`, cost: [25, 60] },
];

export const TOWER_TALENT_MAP = Object.fromEntries(TOWER_TALENTS.map((t) => [t.id, t]));
export const BASE_PACK = 2;

/** 伙伴熟练度：在塔里每通过一层，阵上的伙伴 +1 熟练；每级所有效果 +3%（最多 5 级） */
export const masteryLevel = (xp: number) => Math.min(5, Math.floor(Math.sqrt(Math.max(0, xp) / 4)));
export const MASTERY_PCT = 3;
