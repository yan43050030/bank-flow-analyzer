// 可调数值（经济 / 难度）。数值调整工具会在启动时用玩家保存的覆盖值修改 CONFIG。
import type { Size, Tier } from './types';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'nightmare' | 'hell';

export interface DiffSpec {
  name: string;
  desc: string;
  power: number; // 敌人强度（等级 / 格子 / 星级的基准）倍率
  /** 故事模式敌人强度减压（故事路程长，同样的难度参数会更难） */
  storyEase?: number;
  /** 同 storyEase，只在新流程（怪物清单）生效，旧存档不受影响 */
  flowStoryEase?: number;
  /** 经典模式额外加强（经典没有首领，难度靠擂台对手） */
  classicHarder?: number;
  /** 故事首领预算减压（首领品质更高、有辅助控制，人数相应少一点） */
  bossEase?: number;
  hp: number; // 敌人主角血量倍率
  /** 新流程（故事 / 经典）敌人主角血量随进度额外加厚，满进度时 ×(1+flowHp) */
  flowHp?: number;
  extraUnits: number; // 敌人额外格子
  star: number; // 敌人升星概率加成
  relics: number; // 敌人额外秘宝
  gold: number; // 金币收入倍率
  enchantBuys: number; // 每次逛商店 / 附魔工坊最多买几个附魔（含神秘附魔）
  potions: number; // 一局最多喝几瓶生命药剂
  /** 路线上各种地点出现的权重倍率（高难度：商店 / 宝箱 / 附魔工坊更少，野怪 / 精英更多） */
  nodes: Record<'wild' | 'elite' | 'shop' | 'enchanter' | 'event' | 'training' | 'treasure', number>;
  /** 宝箱 / 精英 / 首领给几个秘宝选项 */
  relicChoices: number;
  /** 信心上限（输一场扣 1）：噩梦一命通关 */
  lives: number;
  /** 特殊商人：每赢一场后出现的几率（难度越高越常来） */
  merchant?: number;
}

export const DEFAULT_CONFIG = {
  startGold: 12,
  /** 噩梦 / 地狱：绑定种族的主角不送本族伙伴，改为多给的开局金币 */
  raceStartGold: 6,
  /** 双方主角生命倍率（越高战斗越久） */
  hpScale: 1.5,
  /** 主角每升一级的生命（再 ×hpScale） */
  hpPerLevel: 30,
  /** 单下直接伤害最多打掉主角最大生命的百分比（v2.5，防前期被秒） */
  hitCapPct: 20,
  /** 护体（v2.5）：主角生命低于 cushionPivot 时，开战多给 (cushionPivot - 生命) × cushionK 点生命（双方都有） */
  cushionPivot: 1000,
  cushionK: 0.3,
  /** 商店每次出几个伙伴 */
  shopPartners: 5,
  /** 商店里每个伙伴格子有多大几率出你已有的伙伴（方便凑三连） */
  shopOwnedChance: 0.25,
  /** 商店保底：伙伴每次刷新没出现，下次出现权重 +N（倍率），上限 */
  shopPity: 0.15,
  shopPityMax: 3,
  /** 伙伴买价 = 梯队价 + 体型加价 */
  partnerPrice: { 1: 3, 2: 5, 3: 8 } as Record<Tier, number>,
  sizePrice: { s: 0, m: 2, l: 4 } as Record<Size, number>,
  relicPrice: { 1: 7, 2: 9, 3: 12 } as Record<Tier, number>,
  /** 生命药剂：永久提高最大生命，每买一瓶涨价 */
  potionPrice: 4,
  potionStep: 1,
  potionHp: 40,
  expPrice: 5,
  expItemAmount: 4,
  /** 商店刷新：第一次免费，之后每次 +refreshStep */
  refreshStep: 1,
  /** 卖价 = 买价（按 ★1 份数折算）× sellRate */
  sellRate: 0.6,
  reward: {
    wildGold: 9,
    eliteGold: 15,
    arenaWinGold: 16,
    arenaLoseGold: 9,
    /** 每段旅程额外金币（取整） */
    goldPerSegment: 1,
    wildExp: 2,
    eliteExp: 4,
    arenaWinExp: 3,
    arenaLoseExp: 2,
  },
  /** 爬塔模式 */
  tower: {
    /** 每层敌人强度增长（野怪 / 精英 / 塔主都按这个基准） */
    floorSlope: 1.08,
    wildPower: -0.55,
    elitePower: 0.1,
    bossPower: 0.6,
    /** 区首领（每 10 层）：比普通塔主多的强度、额外效果 ±%（它已经多一个技能和第二形态，所以数值往回收）、真身（第二形态）生命倍率 */
    zoneBossPower: -0.2,
    zoneBossEffect: -35,
    zoneBossP2Hp: 0.4,
    /** 困难塔主真身的生命倍率 */
    p2Hp: 0.3,
    /** 各类敌人额外的效果 +% 和生命倍率（第 1 层没有，到第 10 层加满；区首领不吃塔主这一份） */
    boost: { wildEff: 80, wildHp: 1.8, eliteEff: 90, eliteHp: 2, bossEff: 15, bossHp: 1.1 },
    /** 本层每打一场，怪物强度 +，上限；金币 -，最低 */
    alertPerFight: 0.06,
    alertCap: 0.45,
    goldDropPerFight: 0.08,
    goldMin: 0.5,
    /** 每层金币 +%、商品价格 +% */
    goldPerFloor: 0.08,
    pricePerFloor: 0.06,
    /** 伙伴经验：野怪 / 精英 / 塔主 / 输了，每两层再 +1（塔主 +2） */
    xpWild: 2,
    xpElite: 3,
    xpBoss: 5,
    xpLose: 1,
    /** 伙伴每级效果 +%、最高等级 */
    levelPct: 6,
    /** 卖掉伙伴时，累计经验的多少比例留进经验池 */
    poolKeep: 0.6,
    /** 每场战斗从经验池分给等级最低伙伴的最多经验 */
    poolPerFight: 8,
    /** 新伙伴入队等级 = 阵上平均等级 - N */
    joinLvBehind: 3,
    /** 商店里阵上已有 2 个以上的种族的出现权重 */
    boardRaceWeight: 1.5,
    maxLevel: 15,
    /** 轮回：每轮敌人强度 + */
    cyclePower: 3,
    /** 高塔远征：每往上一个区，敌人效果 +%、血量 +% */
    zonePress: 12,
    zoneHp: 0.1,
    /** 星砂：每通过一层 + 层数 × 系数，区首领额外 +，试炼层额外 + */
    sandPerFloor: 2,
    sandFloorMul: 0.15,
    sandZoneBoss: 25,
    sandTrial: 30,
    /** 器物掉落：野怪 / 精英几率，塔主（区首领必掉史诗以上） */
    gearWild: 0.12,
    gearElite: 0.5,
    gearBoss: 0.35,
    /** 高塔威压：从第几层后开始；效果加成 = 线性 × 超出层数 + 平方 × 超出层数² */
    pressFrom: 8,
    pressLinear: 5,
    pressQuad: 0.06,
    /** 敌人血量每层 ×，从第几层开始 */
    hpGrowth: 1.03,
    hpFrom: 7,
    /** 好品质出现率：基础 + 每层，最高 */
    goldQualBase: 0.01,
    goldQualPer: 0.013,
    goldQualMax: 0.22,
    purpleQualBase: 0.04,
    purpleQualPer: 0.022,
    purpleQualMax: 0.32,
    blueQualBase: 0.18,
    blueQualPer: 0.025,
    blueQualMax: 0.42,
  },
  shop: {
    /** 从第几段旅程起，商店可能出售 ★2 / ★3 伙伴 */
    star2FromSegment: 2,
    star2Chance: 0.15,
    star3FromSegment: 5,
    star3Chance: 0.03,
    /** ★2 / ★3 售价相对 3 / 9 个 ★1 的折扣 */
    starDiscount: 0.9,
    star3Discount: 0.85,
  },
  /** 金币消耗：商店常驻的修行（主角经验）和秘宝精炼，伙伴随旅程涨价，故事模式金币收入 */
  economy: { trainBase: 6, trainPerLevel: 1, trainStep: 3, refinePrice: 16, refineStep: 8, priceGrowth: 0.015, priceGrowthMax: 0.25, storyGoldMul: 0.9 },
  /** v1.16 新流程：每段能去几次非战斗地点；经典模式从第几段起偶数段也有精英 */
  /** storyEaseRamp：故事难度加成（storyEase）从开头逐步加到第几段加满 */
  /** rematchEase / rematchMax：输给同一场野怪 / 精英两次起，每再输一次它的生命和效果 -N%，最多几档 */
  flow: { classicExtras: 2, storyExtras: 1, eliteEveryFrom: 99, classicPower: 2.6, storyPower: 2.5, classicRamp: 5, storyRamp: 8, storyHpK: 1, storyEaseRamp: 6, rematchEase: 8, rematchMax: 6 },
  /** 特殊商人：传说伙伴 / 史诗伙伴 / 秘宝的价格倍率 */
  skills: { activePrice: 9, passivePrice: 7, perSeg: 0.6, towerMul: 1.4 },
  /** 灯火工坊（故事 / 经典常驻）：付费升星 = 买价 × upMul；引魂灯召唤 = 1 盏灯 + 买价 */
  /** 剧毒衰减：超过 decayFrom 层后，每次发作衰减 decayPct%（避免长战斗滚雪球） */
  poison: { decayFrom: 12, decayPct: 10 },
  /** 固定数值的辅助加成（攻击 +N 等）随加成者成长的比例：1 = 和它自己的攻击一样放大，0 = 不放大（v2.3） */
  buffGrow: 1,
  /** 随身灯器（高塔）：最多带几盏、每次给几盏挑、升级经验、每场经验、添灯油价格、每几层塔主送一次、开局引魂灯 */
  lamp: { max: 3, offer: 3, xpNeed: [5, 9, 14, 20], xpWild: 1, xpElite: 2, xpBoss: 3, upGold: 16, offerEvery: 5, startLanterns: 1, summonMul: 1.3 },
  workshop: { upMul: 2, enchEvery: 2, lanternMax: 3, lanternStartEasy: 1, eliteLantern: 0.25, lanternPrice: 9, summonT3Level: 4, summonOffers: 3 },
  /** 传说碎片（故事 / 经典）：3 片同名合成传说；首领 / 擂台必得 1 片，精英有几率（困难起减半）；特殊商人卖碎片；2 片换 1 片指定的 */
  /** 宝箱「不要秘宝」换升华石：块数 + 附带金币 */
  treasureStones: 2,
  treasureStoneGold: 4,
  shard: { maxLegends: 3, need: 3, eliteChance: 0.2, hardEliteMul: 0.5, price: 15, perSeg: 0.6, merchantMax: 2, trade: 2 },
  merchant: { epicMul: 0.95, relicMul: 1.25, relic3Mul: 1.5, stay: 3, fromSegment: 1, eliteMul: 2, bossMul: 3 },
  /** 敌人强度曲线：基础 + 斜率 × 段数 − 弯曲 × 段数²（弯曲让后期涨得慢一点） */
  /** 敌人校准：生成 k 个候选互相打循环赛（每对打 seeds 场），按强弱排好取第 pick 分位（0 最简单、1 最难；1 个候选 = 不校准） */
  /** 敌人强度饱和换算：等级/格子/秘宝等封顶后，超出 at 的强度每 1 点 = 全体效果 +power% 与生命 ×(1+hp) */
  saturate: { at: 13, power: 7, hp: 0.08 },
  calibrate: { k: 5, seeds: 1, keySeeds: 3, pick: 0.75, elitePick: 0.5, tplPick: 0.5, tplTower: -1, vetoT: 0.2, vetoDecks: ['beast_rush', 'dragon_fire', 'poison_bog', 'iron_wall', 'haste_combo', 'garden'] },
  /** 敌人卡组主题浓度（主题卡占格比例）上下限 */
  enemyTheme: { min: 0.35, max: 0.75 },
  curve: { classicBase: 1.6, classicSlope: 1.3, classicBend: 0.03, storyBase: 1.7, storySlope: 1.0, storyBend: 0.008, wildOff: -0.5, eliteOff: -0.05, bossOff: 0.7 },
  difficulty: {
    easy: { merchant: 0.1, name: '简单', desc: '敌人较弱，适合熟悉玩法', power: 0.9, hp: 0.9, extraUnits: -1, star: -0.1, relics: -1, gold: 1.3, enchantBuys: 4, potions: 12, lives: 5, relicChoices: 3, nodes: { wild: 0.9, elite: 0.7, shop: 1.2, enchanter: 1.1, event: 1, training: 1.1, treasure: 1.2 } },
    normal: { flowHp: 0.8, flowStoryEase: -1.15, classicHarder: 0.2, merchant: 0.14, name: '普通', desc: '标准体验', power: 1, hp: 1, extraUnits: 0, star: 0, relics: 0, gold: 1.15, enchantBuys: 3, potions: 8, lives: 5, relicChoices: 3, nodes: { wild: 1, elite: 1, shop: 1, enchanter: 1, event: 1, training: 1, treasure: 1 } },
    hard: { flowHp: 0.65, merchant: 0.18, name: '困难', desc: '敌人更多、血更厚', storyEase: -0.96, bossEase: 0, classicHarder: -0.17, power: 1, hp: 1.15, extraUnits: 0, star: 0, relics: 1, gold: 1, enchantBuys: 2, potions: 6, lives: 5, relicChoices: 2, nodes: { wild: 1.1, elite: 1.3, shop: 0.85, enchanter: 0.8, event: 0.9, training: 0.9, treasure: 0.7 } },
    nightmare: { flowHp: 0.6, merchant: 0.22, name: '噩梦', desc: '敌人更强更多、首领有第二形态和辅助控制、只有 3 点信心', storyEase: -0.9, bossEase: 0.2, classicHarder: -0.4, power: 1, hp: 1.18, extraUnits: 1, star: 0.03, relics: 1, gold: 1, enchantBuys: 2, potions: 5, lives: 3, relicChoices: 2, nodes: { wild: 1.2, elite: 1.4, shop: 0.8, enchanter: 0.7, event: 0.9, training: 0.8, treasure: 0.6 } },
    hell: { flowHp: 0.8, merchant: 0.26, name: '地狱', desc: '满编高品质的敌人、首领带史诗伙伴和克制技能、第 3 章起有第二形态、只有 3 点信心', storyEase: -1.0, flowStoryEase: -0.15, bossEase: 0.75, classicHarder: 0.3, power: 1, hp: 1.17, extraUnits: 1, star: 0.04, relics: 2, gold: 0.9, enchantBuys: 1, potions: 4, lives: 3, relicChoices: 2, nodes: { wild: 1.3, elite: 1.6, shop: 0.7, enchanter: 0.5, event: 0.8, training: 0.6, treasure: 0.5 } },
  } as Record<Difficulty, DiffSpec>,
};

export type GameConfig = typeof DEFAULT_CONFIG;

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** 运行时使用的配置（可被数值调整工具覆盖） */
export const CONFIG: GameConfig = clone(DEFAULT_CONFIG);

function deepAssign(target: Record<string, unknown>, src: Record<string, unknown>) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') deepAssign(target[k] as Record<string, unknown>, v as Record<string, unknown>);
    else if (k in target) target[k] = v;
  }
}

export function applyConfig(override: Partial<GameConfig> | null | undefined) {
  const fresh = clone(DEFAULT_CONFIG);
  for (const k of Object.keys(CONFIG)) delete (CONFIG as Record<string, unknown>)[k];
  Object.assign(CONFIG, fresh);
  if (override) deepAssign(CONFIG as unknown as Record<string, unknown>, override as Record<string, unknown>);
}
