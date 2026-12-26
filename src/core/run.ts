import { EVOS, evoChoices, type EvoId } from './evolve';
import type { EnchantKind, Loadout, PartnerDef, Placed, Race, RelicEffect, Star, Stat, TriggerOn, Unit } from './types';
import { SHOP_PARTNERS as PARTNERS, PARTNER_MAP, EXTRA_DEFS, registerExtraDef, partnerDef, LEGENDS } from '../data/partners';
import { COMMUNITY_GHOSTS } from '../data/lineupsCommunity';
import { HERO_MAP, RELICS, RELIC_MAP } from '../data/relics';
import { SKILL_MAP, SHOP_SKILLS, heroSignature, LEARN_ACTIVE_MAX, LEARN_PASSIVE_MAX } from '../data/skills';
import { CHAINS, EVENTS, EVENT_MAP } from '../data/events';
import { canPlace, cellsAt, findSpot, occupancy, unlockedSet, cellKey, UNLOCK_ORDER, buildAdjacency } from './grid';
import { scaleAction, scaleTrigger } from './stats';
import { CONFIG, type Difficulty } from './config';
import { Rng, newSeed } from './rng';
import { captureOptions, genEnemy } from './enemy';
import { ENEMY_DECKS, type EnemyDeck } from '../data/enemyDecks';
import { ENCHANT_BASE, ENCHANT_CFG, enchantDesc, enchantName, enchantSlots, enchantsOf, mergeEnchants, rollQuality, setEnchants, type EnchantLv } from './enchant';
import { championLoadout, championScore, type Champion } from './champion';
import { BAG_SIZE, ITEM_MAP, GM_ITEMS, itemDef, isGmItem, type GmItemDef, type ItemId } from '../data/items';
import { BLESSING_MAP } from '../data/blessings';
import { CHAPTERS, SEGMENTS_PER_CHAPTER, bookOf, STORY_STEPS, bossImg, isBossSegment, type Chapter } from '../data/story';
import { Battle } from './battle';
import { BUILTIN_CHAMPIONS } from '../data/champions';
import { botArrange, botShop, botStep, type BotSkill } from './bot';
import { BOSS_TEMPLATES, type BossTemplate } from '../data/bossTemplates';
import { RANDOM_TRAITS, type TraitId } from '../data/bossTraits';
import { arenaLoadout, type AiChallenge } from './aiChallenge';
import { gearEffects, gearName as GEAR_NAME, gearSlotsFor, rollGear, type Gear } from './gear';
import { SUMMON_TAGS, SUMMON_TAG_MAP } from './workshop';
import { LAMP_TOOLS, LAMP_TOOL_MAP, LAMP_TOOL_MAX_LV } from '../data/lampTools';
import { TOWER_FLOORS, isZoneBoss, zoneOf, zoneIndex as zoneIdxOf } from '../data/towerZones';
import { MASTERY_PCT, masteryLevel } from '../data/towerTalents';
import { CHAPTER_RULES, CHAPTER_RULE_MAP, type ChapterRule } from '../data/chapterRules';
import { AFFIX_KINDS, QUALITY_PRICE, unitMaxLv, unitXpNeed, affixScore, rollAffixValue, rollAffixes, rollQuality as rollQual, qualPlan, type Affix, type Quality } from './affix';

export type NodeType = 'wild' | 'elite' | 'shop' | 'enchanter' | 'event' | 'training' | 'treasure' | 'arena' | 'boss' | 'duel' | 'forge';

export const NODE_INFO: Record<NodeType, { name: string; icon: string; desc: string }> = {
  wild: { name: '野怪', icon: '⚔️', desc: '较弱的敌人。胜利可俘获伙伴' },
  elite: { name: '精英', icon: '💀', desc: '强敌。胜利获得秘宝和伙伴' },
  shop: { name: '商人', icon: '🛒', desc: '购买伙伴、秘宝、附魔' },
  event: { name: '奇遇', icon: '❓', desc: '随机事件' },
  training: { name: '训练场', icon: '🏋️', desc: '免费升星一个伙伴，或获得经验' },
  treasure: { name: '宝箱', icon: '🎁', desc: '三选一秘宝' },
  arena: { name: '奖杯擂台', icon: '🏆', desc: '胜利获得奖杯，失败扣信心' },
  enchanter: { name: '附魔工坊', icon: '🔮', desc: '附魔（随机效果和品质，可重随）、生命药剂' },
  boss: { name: '章节首领', icon: '👑', desc: '击败首领进入下一章；失败扣信心，可再次挑战' },
  duel: { name: '对决', icon: '⚔️', desc: '和对手的阵容对战，输的一方扣灯火' },
  forge: { name: '词条工坊', icon: '⚒️', desc: '洗练、重铸伙伴的词条，或提升品质' },
};

/** 附魔一览（名称 / 图标 / 大型附魔的说明）。具体数值见 core/enchant.ts */
export const ENCHANTS: Record<EnchantKind, { name: string; icon: string; desc: string }> = Object.fromEntries(
  (Object.keys(ENCHANT_BASE) as EnchantKind[]).map((k) => [k, { name: ENCHANT_BASE[k].name, icon: ENCHANT_BASE[k].icon, desc: enchantDesc(k, 3) }]),
) as Record<EnchantKind, { name: string; icon: string; desc: string }>;
export const ENCHANT_KINDS = Object.keys(ENCHANTS) as EnchantKind[];

export const TROPHIES_TO_WIN = 7;
export const MAX_CONF = 5;
export const BENCH_SIZE = 15; // 仓库是 3×5 全开放的格子
export const BENCH_CELLS = unlockedSet(15);
export type Where = 'board' | 'bench';
export const BASE_RELIC_SLOTS = 6;
/** 神秘旅人的特价（商店里稀有伙伴 5 金起） */
export const TRAVELER_PRICE = 4;
/** 旅人特价折扣 */
export const TRAVELER_DISCOUNT = 0.65;
/** 塔主生成规则的版本：数值曲线改了就加 1，旧存档里预先生成的塔主会重新生成 */
export const TOWER_BOSS_VER = 7;
/** 升华石：精英掉落几率、商店价格、商店额外出现几率 */
export const STONE = { eliteChance: 0.5, price: 10, shopChance: 0.15 };
/** 每个等级最多带几件（普通不限） */
export const RELIC_TIER_CAP: Record<number, number> = { 2: 4, 3: 2 };
/** 各进度档的 普通 / 稀有 / 传说 权重 */
export const RELIC_TIER_ODDS: [number, number, number][] = [[80, 20, 0], [60, 35, 5], [40, 45, 15], [25, 50, 25], [15, 50, 35]];
export const MAX_LEVEL = 13;
/** 经典模式每段旅程的步数（之后是擂台） */
export const STEPS_PER_SEGMENT = 4;
export type GameMode = 'classic' | 'story' | 'versus' | 'tower';

/** 对战：arena = 灯火对决（每回合备战 + 对战），race = 竞速对决（各自走经典模式，每到奖杯擂台后对决一场） */
export type VsKind = 'arena' | 'race';
/** 爬塔：本层怪物被惊动的强度上限（默认值，实际用 CONFIG.tower.alertCap） */
export const FLOOR_ALERT_CAP = 0.45;
export const VS_LAMP = 30;
export const VS_PREP_SECONDS = 60;
export const VS_MAX_ROUNDS = 25;
export const VS_LEVEL_NAME = ['新手', '老手', '大师'];
export const VS_AI_GOLD = [-3, 0, 2];
/** 输一场扣的灯火：1 + 回合数的三分之一（向下取整）+ 胜方存活伙伴数的三分之一（向上取整），最多 12 */
export const vsDamage = (round: number, alive: number) => Math.min(12, 1 + Math.floor(round / 3) + Math.ceil(alive / 3));

export interface VsState {
  kind: VsKind;
  aiLevel: BotSkill;
  /** 对手的完整状态（本地电脑按它自己的进度行动） */
  ai: RunState;
  lamp: [number, number];
  round: number;
  history: { won: boolean; dmg: number }[];
  /** 对手上一场对决的阵容（备战时可以查看） */
  lastFoe?: Loadout;
  /** 竞速：本段双方是否拿到奖杯 */
  note?: string;
  /** 对手由 DeepSeek 大模型操作（灯火对决） */
  llm?: boolean;
  /** 本回合对手还没备战完（等大模型回复） */
  aiPending?: boolean;
  /** 对手说的话 */
  say?: string;
  /** 竞速对决里大模型定的发展方向（第几次对决前定的） */
  plan?: { races?: string[]; ids?: string[]; round: number };
}

/** 大模型给出的备战操作 */
export type AiAction =
  | { do: 'buy'; item: number; r?: number; c?: number }
  | { do: 'move'; unit: number; r: number; c: number }
  | { do: 'bench'; unit: number }
  | { do: 'sell'; unit: number }
  | { do: 'enchant'; unit: number }
  | { do: 'skill' }
  | { do: 'relic'; pick: number };

export const ALL_RACES: Race[] = ['beast', 'dragon', 'mech', 'plant', 'spirit'];
const STAR_COPIES: Record<Star, number> = { 1: 1, 2: 2, 3: 4 }; // 品质：精良 = 2 张普通，史诗 = 2 张精良 = 4 张
/** 普通模式合成：2 个同名同品质合成高一档（普通 → 精良 → 史诗；内部仍用 star 1/2/3 表示） */
export const MERGE_NEED: Record<number, number> = { 1: 2, 2: 2 };

export interface RunOptions {
  mode?: GameMode;
  /** 经典模式最后一座擂台对阵冠军阵容 */
  championFight?: boolean;
  /** 起始祝福（成就解锁） */
  blessing?: string;
  /** 每日挑战日期 YYYY-MM-DD */
  daily?: string;
  difficulty?: Difficulty;
  races?: Race[];
  /** 种族是随机抽的（主角绑定种族替换其中一个，而不是追加） */
  raceRandom?: boolean;
  versus?: { kind: VsKind; aiLevel: BotSkill; aiHero?: string; llm?: boolean };
  /** 故事模式：AI 生成的自定义故事 */
  story?: Chapter[];
  /** 故事模式：第几部（缺省第一部） */
  book?: number;
  /** 不把自制伙伴（mod_ 开头）放进本局 */
  noCustom?: boolean;
  /** AI 挑战：DeepSeek 设计的 7 座擂台 */
  custom?: AiChallenge;
  /** 本周擂主：最后一座奖杯擂台固定对阵这支真实冠军阵容 */
  rival?: { id: string; week: string };
  /** 高塔远征：跨局的成长带进这一局 */
  tower?: TowerStart;
  /** 故事模式二周目：每章随机章节规则 */
  remix?: boolean;
  /** 用旧的路线流程（对战模式里的电脑对手） */
  oldFlow?: boolean;
}

/** 进塔时带进来的东西（来自存档里的高塔成长） */
export interface TowerStart {
  /** 带进塔的器物 */
  gear: Gear[];
  /** 星砂天赋等级 */
  talents: Record<string, number>;
  /** 伙伴熟练度（经验） */
  mastery: Record<string, number>;
  /** 从第几层营地出发（1 / 11 / 21 ……） */
  startFloor: number;
  /** 轮回次数（通关 60 层后可以再来，敌人更强、星砂更多） */
  cycle: number;
  /** 今天的试炼层还没打 */
  trial: boolean;
  /** 每周塔战：固定种子 / 主角 / 规则，打到第 cap 层算通关 */
  weekly?: TowerWeekly;
}

export interface TowerWeekly { week: string; rule?: string; miasma?: number; cap: number; name: string }

/** 这一局在塔里的收获（结束时写回存档） */
export interface TowerRun {
  talents: Record<string, number>;
  mastery: Record<string, number>;
  cycle: number;
  startFloor: number;
  trial: boolean;
  /** 本局获得的星砂 */
  sand: number;
  /** 本局新找到的器物数 */
  found: number;
  trialDone?: boolean;
  /** 已经登顶（通过第 60 层） */
  summit?: boolean;
  /** 本局到过的最高营地（10 / 20 ……） */
  camp?: number;
  /** 本层是试炼层 */
  trialFloor?: number;
  /** 营地存档（层数 → 当时的整局快照），结束时存进高塔存档 */
  campSnaps?: Record<number, RunState>;
  weekly?: TowerWeekly;
}

export interface ShopItem {
  type: 'partner' | 'relic' | 'enchant' | 'mystery' | 'potion' | 'exp' | 'item' | 'stone' | 'lantern' | 'shard';
  /** 特殊商人的稀有货（传说伙伴等） */
  rare?: boolean;
  /** 可以反复购买（工坊的随机附魔） */
  repeat?: boolean;
  /** 附魔档次 */
  lv?: EnchantLv;
  id: string;
  price: number;
  star?: Star;
  sold?: boolean;
  /** 爬塔：品质与词条（买之前就能看到） */
  qual?: Quality;
  affixes?: Affix[];
}

export type Phase =
  | { kind: 'map' }
  | { kind: 'battle'; node: NodeType; enemy: Loadout; enemyLevel: number; seed: number; ghost?: boolean; champion?: boolean; /** 战斗技能：手动施放记录 / 从第几秒起自动施放 */ casts?: { t: number; id: string }[]; skillAuto?: number }
  | { kind: 'reward'; node: NodeType; won: boolean; gold: number; exp: number; capture: string[]; relics: string[]; trophy: boolean; confLost: boolean; levelUps: number; skipped?: boolean; unitUps?: string[]; unitXp?: number; partialPct?: number; stones?: number; gear?: Gear; sand?: number; shard?: string; lampXp?: number; lampUp?: number }
  | { kind: 'shop'; items: ShopItem[]; refreshes: number; variant?: 'enchanter' | 'store' | 'merchant' | 'workshop'; enchBought?: number }
  | { kind: 'event'; eventId: string; result?: string; offer?: string[]; deals?: TravelerDeal[]; chainBonus?: boolean }
  | { kind: 'workshop' }
  | { kind: 'training'; done?: boolean; /** 新流程：之前选过「稍后再来」 */ held?: boolean }
  | { kind: 'forge'; uses: number; upgraded?: boolean }
  | { kind: 'treasure'; relics: string[]; stone?: boolean; shard?: string }
  | { kind: 'story'; scenes: string[]; idx: number; next: 'map' | 'boss' | 'win' }
  | { kind: 'vsResult'; won: boolean; dmg: number; round: number; gold?: number; note?: string }
  | { kind: 'over'; won: boolean; note?: string };

/** 神秘旅人的特价货：精良稀有伙伴 / 顶级伙伴 / 高一档秘宝，三选一 */
export interface TravelerDeal { type: 'partner' | 'relic'; id: string; star?: Star; price: number; was: number }

export interface Ghost {
  arena: number;
  heroId: string;
  level: number;
  board: Placed[];
  relics: string[];
  /** 玩家上传的真实阵容：来自哪个难度 */
  difficulty?: string;
  community?: boolean;
  bonusHp?: number;
  /** 故事模式的擂台阵容：第几段（经典模式按第几座擂台匹配） */
  mode?: 'classic' | 'story';
  segment?: number;
}

export interface RunState {
  v: 1;
  rng: number;
  heroId: string;
  level: number;
  exp: number;
  gold: number;
  confidence: number;
  trophies: number;
  arenas: number;
  segment: number;
  step: number;
  board: Placed[];
  bench: Placed[]; // 仓库也是 3×5 格子
  relics: string[];
  nextUid: number;
  options: NodeType[];
  phase: Phase;
  pendingEnchant?: EnchantKind;
  pendingEnchantLv?: EnchantLv;
  bonusHp?: number; // 生命药剂累计
  /** 升华石：精良 → 史诗要消耗 1 块 */
  stones?: number;
  /** 不需要升华石（对战模式、电脑对手） */
  freeAscend?: boolean;
  /** 故事模式二周目：每章的章节规则（章节下标 → 规则 id） */
  chapterRules?: string[];
  /** 经典模式冠军安排：final 只在最后一座 / twin 第 4 座一支较弱的 + 最后一座 / gauntlet 最后一座两支车轮战 */
  champPlan?: 'final' | 'twin' | 'gauntlet';
  /** 本章是否已在商店出过升华石 */
  stoneShopCh?: number;
  /** 起始祝福：整局效果（不占秘宝栏）、商店折扣、额外秘宝栏、附魔工坊多买次数、技能冷却缩短 */
  blessFx?: RelicEffect;
  blessDiscount?: number;
  bonusRelicSlots?: number;
  bonusEnchantBuys?: number;
  skillCdCut?: number;
  /** 高塔远征 */
  tower?: TowerRun;
  /** 高塔：背包里的器物（没装备的） */
  gearBag?: Gear[];
  /** 血之契约：接下来还剩几场战斗（敌人生命 +25%、金币翻倍） */
  pact?: number;
  potions?: number; // 已买药剂数（涨价用）
  pendingRelic?: string; // 秘宝栏满时等待替换
  /** 刚升到史诗、等着选进化路线的伙伴 */
  pendingEvo?: number[];
  /** 进行中的事件链：下一段在之后旅程的奇遇里出现 */
  chain?: { id: string; step: number; seg: number; flag?: string };
  chainsDone?: string[];
  /** 秘宝等级（没有记录 = 1 级） */
  relicLv?: Record<string, number>;
  /** 这一局买过几次秘宝精炼（越买越贵） */
  refineBought?: number;
  /** 背包道具 */
  items?: ItemId[];
  /** 灯灵（DeepSeek）这一局定制的伙伴和道具：读档时重新登记 */
  gmDefs?: PartnerDef[];
  gmItems?: GmItemDef[];
  /** 灯灵送过几次东西（送过的局不上传阵容、不进排行） */
  gm?: { gifts: number; log: string[] };
  /** 起始祝福带来的额外信心上限 */
  bonusLives?: number;
  /** 金币倍率（每周挑战等） */
  goldMul?: number;
  /** 每周挑战（ISO 周，例如 2026-W48） */
  weekly?: string;
  /** 本周擂主（对战模式里的一种玩法） */
  rival?: { id: string; week: string };
  /** 烟雾弹：跳过下一场野怪 / 精英 */
  skipNext?: boolean;
  difficulty: Difficulty;
  races: Race[]; // 本局可出现的种族
  /** 局内难度微调（玩家觉得太简单 / 太难时，之后的敌人生命和效果按百分比调整） */
  adjust?: { hp: number; atk: number; note?: string };
  /** 爬塔：经验池（卖掉伙伴留下的经验） */
  xpPool?: number;
  /** AI 生成的自定义故事（故事模式） */
  story?: Chapter[];
  /** 故事模式：第几部（缺省第一部） */
  book?: number;
  /** 不加入自制卡牌 */
  noCustom?: boolean;
  /** 商店保底：每个伙伴上次出现在商店的刷新序号 */
  shopSeen?: Record<string, number>;
  shopRolls?: number;
  cells: number[]; // 已解锁的格子
  pendingUnlocks: number; // 升级后待玩家选择解锁的格子数
  skillCd: number; // 主角技能剩余冷却（步）
  nextFx?: RelicEffect; // 主角技能：下一场战斗生效的加成
  /** 奇遇的下一场战斗代价：主角生命 -N%、敌人生命 +N% */
  evNext?: { hpPct?: number; foeHpPct?: number };
  shopDiscount?: number; // 主角技能：本次商店折扣 %
  sellFull?: boolean; // 主角技能：本次商店出售全额返还
  freeRefresh?: number; // 主角技能：免费刷新次数
  stats: { wins: number; losses: number; battles: number; merges: number };
  mode: GameMode;
  championFight?: boolean;
  daily?: string;
  championBeaten?: boolean;
  bossRetry?: boolean;
  /** 首领战失败后的整顿步数（这几步只出商店 / 训练 / 野怪等，走完再挑战首领） */
  detour?: number;
  /** 本章首领输了几次（每次削弱首领） */
  bossLosses?: number;
  /** 关键战（擂台 / 首领）专用随机种子：同一段旅程里怎么走都遇到同一个对手，所以能提前侦察 */
  foeSeed?: number;
  /** 连败次数（连败时下一个对手变弱，赢一场清零） */
  loseStreak?: number;
  /** 刚输了一场：下一步只出发育地点（商店 / 训练 / 附魔 / 宝箱 / 奇遇） */
  recover?: boolean;
  /** 本段旅程走过的地点 */
  trail?: NodeType[]; // 首领战失败，下一步继续挑战
  bosses?: number; // 已击败首领数
  /** 对战模式 */
  vs?: VsState;
  /** 爬塔：本层已经打了几场（怪物被惊动，越打越强、金币越少） */
  floorFights?: number;
  /** AI 挑战（DeepSeek 设计的擂台对手和规则） */
  custom?: AiChallenge;
  /** 爬塔：本层塔主（提前生成，可以查看） */
  floorBoss?: { floor: number; enemy: Loadout; level: number; v?: number };
  /** 爬塔：本层逛过几次商店 */
  floorShops?: number;
  /** 爬塔：本层训练场用过了 */
  floorTrained?: boolean;
  /** 爬塔：本层选了精英层（敌人更强、金币更多） */
  floorElite?: boolean;
  /** 招募令：接下来几次商店只出某个种族 */
  recruit?: { race: Race; left: number };
  /** v1.16 新流程（经典 / 故事）：每段固定的怪物清单 + 常驻商店 + 特殊商人 */
  flow?: 2;
  /** 本段还要打的怪（全部打完才能挑战擂台 / 首领；输了留在清单里，之后再打同一批敌人） */
  roster?: RosterFight[];
  /** 本段还能去几次非战斗地点（奇遇 / 宝箱 / 附魔 / 训练） */
  extras?: number;
  /** 正在打清单里的第几场 */
  rosterIdx?: number;
  /** 常驻商店的货架（每打完一场战斗换一批） */
  store?: { items: ShopItem[]; refreshes: number };
  /** 特殊商人（打完一场后有几率出现，下一场战斗结束后离开） */
  merchant?: { items: ShopItem[]; seen?: boolean; /** 还停留几场战斗 */ left?: number };
  /** 战斗技能：在技能商店学会的主动 / 被动 */
  learnA?: string[];
  learnP?: string[];
  /** 技能商店本段的货（每段换一批） */
  skillShop?: { seg: number; offers: string[]; bought: string[] };
  /** 打赢精英 / 首领后的三选一技能卡（免费学一个；可免费刷新一次，也可跳过） */
  skillPick?: { offers: string[]; refresh: number };
  /** 界面设置：战斗技能手动施放（机器人 / 模拟不设，自动施放） */
  manualSkill?: boolean;
  /** 训练场选了「稍后再来」：之后的地图上会一直留着 */
  trainHeld?: boolean;
  /** 灯火工坊：免费升星次数、引魂灯、这场战斗前已附魔几次、工坊货架、每种能力的召唤候选 */
  freeUps?: number;
  lanterns?: number;
  wsEnch?: number;
  wsItems?: ShopItem[];
  summonOffers?: Record<string, string[]>;
  /** 电脑：上次逛工坊时打过几场 */
  wsVisit?: number;
  /** 传说碎片：传说 id → 片数 */
  shards?: Record<string, number>;
  /** 随身灯器（高塔）：带着的灯器、点亮的是第几盏、等着选的新灯器 */
  lamps?: LampTool[];
  lampOn?: number;
  lampOffer?: string[];
}

export interface LampTool {
  id: string;
  lv: number;
  xp: number;
}

/** 怪物清单里的一场：输过的话记住敌人，下次还是它 */
export interface RosterFight { node: 'wild' | 'elite'; enemy?: Loadout; level?: number; lost?: number }

/** 升到下一级要的经验：前几级很快（早期没钱也没格子，先把格子开出来），5 级以后照旧 level + 2 */
export const EXP_EARLY = [0, 2, 2, 3, 4, 5];
export const expToNext = (level: number) => EXP_EARLY[level] ?? level + 2;

/** ★1 买价：梯队价 + 体型加价 */
export const basePrice = (def: PartnerDef) => def.price ?? CONFIG.partnerPrice[def.tier] + CONFIG.sizePrice[def.size];

/** 卖价：按 ★1 份数折算后的 60%，最少 1 金 */
export const sellPrice = (u: Unit) =>
  u.qual !== undefined
    ? Math.max(1, Math.round(basePrice(partnerDef(u.defId)) * QUALITY_PRICE[u.qual] * 2 ** (u.star - 1) * CONFIG.sellRate)) // 爬塔：2 合 1
    : Math.max(1, Math.round(basePrice(partnerDef(u.defId)) * STAR_COPIES[u.star] * CONFIG.sellRate));

/** 伙伴累计获得的经验（从 Lv1 算起） */
export const unitTotalXp = (u: Unit) => {
  let n = u.xp ?? 0;
  for (let l = 1; l < (u.lv ?? 1); l++) n += unitXpNeed(l);
  return n;
};

/** 爬塔附魔槽：普通 / 精良 1 个，史诗 2 个，传说 3 个 */
export const towerSlots = (u: Unit): Star => ((u.qual ?? 0) >= 3 ? 3 : (u.qual ?? 0) >= 2 ? 2 : 1);

/** 商店里 ★N 伙伴的价格 */
export const starPrice = (def: PartnerDef, star: Star) =>
  star === 1 ? basePrice(def) : Math.round(basePrice(def) * STAR_COPIES[star] * (star === 2 ? CONFIG.shop.starDiscount : CONFIG.shop.star3Discount));

/** 商品名（日志 / 提示词用） */
export function shopItemName(it?: ShopItem): string {
  if (!it) return '?';
  if (it.type === 'partner') return partnerDef(it.id).name + (it.star && it.star > 1 ? `（${['', '普通', '精良', '史诗'][it.star]}）` : '');
  if (it.type === 'relic') return RELIC_MAP[it.id]?.name ?? it.id;
  if (it.type === 'enchant') return enchantName(it.id as EnchantKind, it.lv);
  if (it.type === 'item') return ITEM_MAP[it.id as ItemId]?.name ?? it.id;
  return it.type === 'potion' ? '生命药剂' : it.type === 'mystery' ? '附魔' : it.id === 'exp_service' ? '修行' : '修行手册';
}

export class Game {
  s: RunState;
  rng: Rng;
  /** 最近一次合成升星（给界面播动画，不存档） */
  lastMerge?: { defId: string; star: Star; qual?: number };

  constructor(state: RunState) {
    this.s = state;
    this.rng = new Rng(state.rng);
    // 兼容旧存档：仓库曾是无坐标的列表
    // 兼容旧存档：难度 / 种族 / 自选解锁
    state.difficulty ??= 'normal';
    state.races ??= [...ALL_RACES];
    state.pendingUnlocks ??= 0;
    state.skillCd ??= 0;
    state.mode ??= 'classic';
    state.foeSeed ??= (state.rng ^ 0x9e3779b9) >>> 0;
    for (const d of state.gmDefs ?? []) if (!EXTRA_DEFS[d.id]) registerExtraDef(d);
    for (const it of state.gmItems ?? []) GM_ITEMS[it.id] ??= it;
    if (!state.cells) {
      const lv = state.level;
      const h = HERO_MAP[state.heroId];
      state.cells = [...unlockedSet(Math.min(15, 2 + lv + (h?.extraCellAt5 && lv >= 5 ? 1 : 0)))];
    }
    const old = state.bench;
    if (old.some((u) => u.r === undefined)) {
      this.s.bench = [];
      for (const u of old) {
        const spot = this.benchSpot(u.defId);
        if (spot) this.s.bench.push({ ...u, r: spot[0], c: spot[1] });
      }
    }
  }

  static newRun(heroId: string, seed = newSeed(), opts: RunOptions = {}): Game {
    const races = opts.races && opts.races.length ? [...opts.races] : [...ALL_RACES];
    // 绑定种族的主角：本局必定有这个种族（随机种族时替换掉一个）
    const hr = HERO_MAP[heroId]?.race;
    if (hr && !races.includes(hr)) {
      if (opts.raceRandom && races.length) races[Math.floor(((seed >>> 0) % 997) / 997 * races.length)] = hr;
      else races.push(hr);
    }
    const s: RunState = {
      v: 1, rng: seed, heroId, level: 1, exp: 0, gold: CONFIG.startGold, confidence: CONFIG.difficulty[opts.difficulty ?? 'normal'].lives ?? MAX_CONF, trophies: 0, arenas: 0,
      segment: 0, step: 0, board: [], bench: [], relics: [], nextUid: 1, options: [], phase: { kind: 'map' },
      difficulty: opts.difficulty ?? 'normal', races, cells: [...unlockedSet(4)], pendingUnlocks: 0, skillCd: 0,
      stats: { wins: 0, losses: 0, battles: 0, merges: 0 }, mode: opts.mode ?? 'classic', bosses: 0, championFight: opts.championFight ?? true, daily: opts.daily,
      flow: (opts.mode ?? 'classic') !== 'tower' && (opts.mode ?? 'classic') !== 'versus' && !opts.versus && !opts.oldFlow ? 2 : undefined,
    };
    const g = new Game(s);
    if (s.flow) g.startSegment();
    // 简单 / 普通开局送 1 盏引魂灯
    if (s.flow && (s.difficulty === 'easy' || s.difficulty === 'normal')) s.lanterns = CONFIG.workshop.lanternStartEasy;
    // 初始伙伴：3 个能打伤害的 ★1 小型伙伴（优先普通品质）
    const dmg = (p: PartnerDef) => p.cd !== undefined && p.actions.some((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn');
    const pool = g.pool;
    let cand = pool.filter((p) => p.tier === 1 && p.size === 's' && dmg(p));
    if (cand.length < 3) cand = pool.filter((p) => p.tier <= 2 && p.size === 's' && dmg(p));
    if (cand.length < 3) cand = pool.filter((p) => p.size === 's' && p.cd !== undefined);
    // 绑定种族的主角：困难及以下开局 3 个里有 1 个一定是本族伙伴；噩梦 / 地狱改为多给金币，开局自己去买
    const hard = s.difficulty === 'nightmare' || s.difficulty === 'hell';
    const raceCand = hr ? pool.filter((p) => p.race === hr && p.tier === 1 && p.size === 's' && dmg(p)) : [];
    const raceStart = hr && !hard && !opts.versus ? g.rng.sample(raceCand.length ? raceCand : pool.filter((p) => p.race === hr && p.tier === 1 && p.cd !== undefined), 1) : [];
    const starters = [...raceStart, ...g.rng.sample(cand.filter((p) => !raceStart.includes(p)), 3 - raceStart.length)];
    for (const d of starters) g.acquire(d.id);
    if (hr && hard) s.gold += CONFIG.raceStartGold;
    g.genOptions();
    if (opts.blessing) BLESSING_MAP[opts.blessing]?.apply(g);
    if (s.mode === 'story' && opts.story?.length) s.story = opts.story;
    else if (s.mode === 'story' && opts.book && opts.book > 1) s.book = opts.book;
    if (opts.noCustom) s.noCustom = true;
    if (s.mode === 'story' && opts.remix) s.chapterRules = g.chapters.map(() => g.rng.pick(CHAPTER_RULES).id);
    if (s.mode === 'story') s.phase = { kind: 'story', scenes: [g.chapters[0].id + ':intro'], idx: 0, next: 'map' };
    if (opts.custom) {
      // AI 挑战：套用开局规则，擂台对手用设计好的阵容
      s.custom = opts.custom;
      s.championFight = false;
      if (opts.custom.rules.startGold !== undefined) s.gold = opts.custom.rules.startGold;
      if (opts.custom.rules.lives !== undefined) s.confidence = opts.custom.rules.lives;
    }
    if (s.mode === 'tower' && !opts.versus) g.initLamps();
    if (opts.tower && s.mode === 'tower') g.initTower(opts.tower, true);
    // 冠军安排随机：一半是传统的最后一座，其余是中途加一场或车轮战
    if (s.championFight && s.mode === 'classic') s.champPlan = g.rng.pick(['final', 'final', 'twin', 'gauntlet'] as const);
    if (opts.rival && s.mode === 'classic') { s.rival = opts.rival; s.championFight = true; s.champPlan = 'final'; }
    if (opts.versus) {
      const v = opts.versus;
      const others = Object.keys(HERO_MAP).filter((id) => id !== heroId);
      const aiHero = v.aiHero && HERO_MAP[v.aiHero] ? v.aiHero : g.rng.pick(others);
      const aiG = Game.newRun(aiHero, g.rng.int(2 ** 31), { mode: v.kind === 'arena' ? 'versus' : 'classic', difficulty: s.difficulty, races, championFight: false, oldFlow: true });
      aiG.s.freeAscend = true;
      const ai = aiG;
      s.championFight = false;
      s.vs = { kind: v.kind, aiLevel: v.aiLevel, ai: ai.toJSON(), lamp: [VS_LAMP, VS_LAMP], round: 0, history: [], llm: v.llm ? true : undefined };
      if (v.kind === 'arena') g.vsStartRound();
    }
    return g;
  }

  /** 信心上限（随难度） */
  get maxConf() {
    if (this.s.custom?.rules.lives !== undefined) return this.s.custom.rules.lives + (this.s.bonusLives ?? 0);
    return (this.diff.lives ?? MAX_CONF) + (this.s.bonusLives ?? 0);
  }

  get isStory() {
    return this.s.mode === 'story';
  }

  /** 每段旅程的步数（之后是擂台 / 首领） */
  get steps() {
    return this.isStory || this.isTower ? STORY_STEPS : STEPS_PER_SEGMENT;
  }

  /** 爬塔模式 */
  get isTower() {
    return this.s.mode === 'tower';
  }

  /** 当前楼层（从 1 开始） */
  get floor() {
    return this.s.segment + 1;
  }

  /** 爬塔：价格随楼层上涨 */
  get towerInflation() {
    return this.isTower ? (1 + CONFIG.tower.pricePerFloor * this.s.segment) * (1 - 0.05 * (this.s.tower?.talents.trade ?? 0)) : 1;
  }

  /** 故事章节：AI 生成的自定义故事，或内置 5 章 */
  get chapters(): Chapter[] {
    return this.s.story?.length ? this.s.story : bookOf(this.s.book).chapters;
  }

  get chapter() {
    const cs = this.chapters;
    return cs[Math.min(cs.length - 1, Math.floor(this.s.segment / SEGMENTS_PER_CHAPTER))];
  }

  /** 本段终点：擂台或首领 */
  get goal(): NodeType {
    return this.isStory && isBossSegment(this.s.segment) ? 'boss' : 'arena';
  }

  /** 某段旅程（可带小数）的基准敌人强度：经典每段 +1.12，故事每段 +0.78 */
  segPower(seg: number) {
    if (this.isTower) return 1 + seg * CONFIG.tower.floorSlope + Math.max(0, seg - 8) * 0.25 + (this.s.tower?.cycle ?? 0) * CONFIG.tower.cyclePower; // 越往上涨得越快；轮回再加
    // 前期稍难、后期涨得慢一点（玩家成长也是先快后慢），让难度曲线平顺
    const D = CONFIG.curve;
    return this.isStory ? D.storyBase + seg * D.storySlope - seg * seg * D.storyBend : D.classicBase + seg * D.classicSlope - seg * seg * D.classicBend;
  }

  /** 故事模式剧情推进 */
  continueStory() {
    const ph = this.s.phase;
    if (ph.kind !== 'story') return;
    if (ph.idx < ph.scenes.length - 1) { ph.idx++; return; }
    if (ph.next === 'boss') this.startBattle('boss', []);
    else if (ph.next === 'win') this.s.phase = { kind: 'over', won: true };
    else this.s.phase = { kind: 'map' };
  }

  toJSON(): RunState {
    this.s.rng = this.rng.state;
    return this.s;
  }

  get hero() {
    return HERO_MAP[this.s.heroId];
  }

  get cellCount() {
    return this.s.cells.length;
  }

  get unlocked() {
    return new Set(this.s.cells);
  }

  /** 本局可用的伙伴（按自定义种族过滤，不含亡语专属） */
  get pool() {
    const races = new Set(this.s.races);
    // 中立伙伴不属于任何种族，任何种族组合都会出现
    // 下架的伙伴（精简名单）不再出现
    // 自制卡牌（mod_ 开头）一律算中立；开局可以选择不加入
    return PARTNERS.filter((p) => !p.retired && (races.has(p.race) || p.race === 'neutral' || p.id.startsWith('mod_')) && !(this.s.noCustom && p.id.startsWith('mod_')));
  }

  get diff() {
    return CONFIG.difficulty[this.s.difficulty];
  }

  /** 玩家选择解锁一个格子 */
  unlockCell(r: number, c: number): boolean {
    const k = cellKey(r, c);
    if (this.s.pendingUnlocks <= 0 || this.s.cells.includes(k) || r < 0 || r > 2 || c < 0 || c > 4) return false;
    this.s.cells.push(k);
    this.s.pendingUnlocks--;
    return true;
  }

  /** 按默认顺序自动解锁（模拟器 / 机器人用） */
  autoUnlock() {
    for (const [r, c] of UNLOCK_ORDER) if (this.s.pendingUnlocks > 0) this.unlockCell(r, c);
  }

  /** 秘宝等级倍率：Lv1 ×1，Lv2 ×1.5，Lv3 ×2 */
  relicLevel(id: string) {
    return Math.max(1, Math.min(3, this.s.relicLv?.[id] ?? 1));
  }

  /** 按等级放大后的秘宝效果 */
  relicEffect(id: string): RelicEffect {
    const lv = this.relicLevel(id);
    const m = [1, 1, 1.5, 2][lv];
    const out: RelicEffect = {};
    for (const [k, v] of Object.entries(RELIC_MAP[id].effect)) (out as Record<string, number>)[k] = typeof v === 'number' ? Math.round(v * m * 10) / 10 : v;
    // "每第 N 次"越小越强：每升 1 级 N -1（最少 2）
    if (RELIC_MAP[id].effect.critEvery) out.critEvery = Math.max(2, RELIC_MAP[id].effect.critEvery - (lv - 1));
    return out;
  }

  /** 得到一个秘宝：已有的升 1 级（最高 3 级）；没有的放进秘宝栏（满了返回 full） */
  addRelic(id: string): 'ok' | 'up' | 'full' | 'max' {
    if (this.s.relics.includes(id)) {
      const lv = this.relicLevel(id);
      if (lv >= 3) return 'max';
      (this.s.relicLv ??= {})[id] = lv + 1;
      return 'up';
    }
    if (this.s.relics.length >= this.relicSlots || this.relicTierFull(RELIC_MAP[id].tier)) return 'full';
    this.s.relics.push(id);
    return 'ok';
  }

  /** 某个等级的秘宝是否已带满（传说最多 2 件、稀有最多 4 件） */
  relicTierFull(tier: number) {
    const cap = RELIC_TIER_CAP[tier];
    return cap !== undefined && this.s.relics.filter((r) => RELIC_MAP[r]?.tier === tier).length >= cap;
  }

  /** 秘宝栏满 / 同级带满时，新秘宝可以替换哪些位置（同级满了只能换同级的） */
  relicReplaceable(id: string): number[] {
    const t = RELIC_MAP[id]?.tier ?? 1;
    const idx = this.s.relics.map((_, i) => i);
    return this.relicTierFull(t) ? idx.filter((i) => RELIC_MAP[this.s.relics[i]]?.tier === t) : idx;
  }

  get relicSlots() {
    return BASE_RELIC_SLOTS + (this.s.level >= 9 ? 1 : 0) + (this.s.level >= 12 ? 1 : 0) + (this.s.bonusRelicSlots ?? 0);
  }

  get maxHp() {
    return Math.round((this.hero.hp + CONFIG.hpPerLevel * (this.s.level - 1)) * CONFIG.hpScale) + (this.s.bonusHp ?? 0);
  }

  /** 进度值：用于敌人强度 */
  get progress() {
    return this.s.segment * 4 + (this.s.step * 4) / (this.steps + 1);
  }

  playerLoadout(): Loadout {
    const h = this.hero;
    return {
      name: h.name,
      icon: h.icon,
      art: h.art,
      img: 'hero_' + h.id,
      maxHp: this.s.evNext?.hpPct ? Math.round(this.maxHp * (1 - this.s.evNext.hpPct / 100)) : this.maxHp,
      board: this.s.board.map((p) => this.battleUnit(p)),
      effects: [h.effect, ...(this.s.level >= 5 ? [h.lv5Effect] : []), ...this.s.relics.map((id) => this.relicEffect(id)), ...(this.s.nextFx ? [this.s.nextFx] : []), ...(this.s.blessFx ? [this.s.blessFx] : []), ...(this.chapterRule?.meFx ? [this.chapterRule.meFx] : []), ...this.passiveSkillFx, ...(this.lampFx ? [this.lampFx] : [])],
      relicIds: [...this.s.relics],
      relicLv: { ...(this.s.relicLv ?? {}) },
      cells: [...this.s.cells],
      ...this.skillLoadout(),
    };
  }

  /** 战斗技能：主动技能列表 + 施放方式（正在打的这场带上手动施放记录，重算结果时一致） */
  private skillLoadout(): Pick<Loadout, 'skills' | 'casts' | 'skillAuto'> {
    const lv = this.s.level;
    const ids = [heroSignature(this.hero.id)?.id, ...(this.s.learnA ?? [])].filter((x): x is string => !!x && !!SKILL_MAP[x]);
    if (!ids.length) return {};
    const ph = this.s.phase;
    const casts = ph.kind === 'battle' ? ph.casts : undefined;
    const auto = ph.kind === 'battle' && ph.skillAuto !== undefined ? ph.skillAuto : this.s.manualSkill ? undefined : 0;
    return { skills: ids.map((id) => ({ id, lv })), ...(casts?.length ? { casts: casts.map((c) => ({ ...c })) } : {}), ...(auto !== undefined ? { skillAuto: auto } : {}) };
  }

  /** 被动技能的效果 */
  get passiveSkillFx(): RelicEffect[] {
    return (this.s.learnP ?? []).map((id) => SKILL_MAP[id]?.passive?.(this.s.level)).filter((x): x is RelicEffect => !!x);
  }

  // ───────── 技能商店 ─────────
  get hasSkillShop() {
    return this.newFlow || (this.isTower && !this.s.vs);
  }
  /** 技能商店换货的批次：经典 / 故事每段一批，高塔每 5 层一批 */
  private get skillBatch() {
    return this.isTower ? -1 - Math.floor((this.floor - 1) / 5) : this.s.segment;
  }

  skillPrice(id: string) {
    const d = SKILL_MAP[id];
    const base = d.kind === 'active' ? CONFIG.skills.activePrice : CONFIG.skills.passivePrice;
    // 高塔：价格跟着楼层物价走（和商店一样）
    if (this.isTower) return Math.round(base * CONFIG.skills.towerMul * this.towerInflation);
    return Math.round(base + CONFIG.skills.perSeg * (this.isStory ? this.s.segment * 0.6 : this.s.segment));
  }

  /** 本段技能商店的货：3 个（至少 1 主动、1 被动），已学会的不再出现 */
  skillOffers(): string[] {
    const s = this.s;
    if (s.skillShop && s.skillShop.seg === this.skillBatch) return s.skillShop.offers;
    const known = new Set([...(s.learnA ?? []), ...(s.learnP ?? [])]);
    const pool = SHOP_SKILLS.filter((x) => !known.has(x.id));
    const rng = this.rng;
    const act = rng.shuffle(pool.filter((x) => x.kind === 'active'));
    const pas = rng.shuffle(pool.filter((x) => x.kind === 'passive'));
    const offers = [act[0], pas[0], rng.chance(0.5) ? act[1] : pas[1]].filter(Boolean).map((x) => x!.id);
    s.skillShop = { seg: this.skillBatch, offers, bought: [] };
    return offers;
  }

  /** 三选一技能卡的候选：没学过的，尽量主动、被动都有 */
  private rollSkillPick(exclude: string[] = []): string[] {
    const s = this.s;
    const known = new Set([...(s.learnA ?? []), ...(s.learnP ?? []), ...exclude]);
    const pool = SHOP_SKILLS.filter((x) => !known.has(x.id));
    const rng = this.rng;
    const act = rng.shuffle(pool.filter((x) => x.kind === 'active'));
    const pas = rng.shuffle(pool.filter((x) => x.kind === 'passive'));
    const out = [act[0], pas[0], rng.chance(0.5) ? act[1] ?? pas[1] : pas[1] ?? act[1]].filter(Boolean).map((x) => x!.id);
    return [...new Set(out)];
  }
  /** 三选一：刷新（免费次数用完就不能刷） */
  refreshSkillPick(): string | null {
    const p = this.s.skillPick;
    if (!p) return '没有可选的技能';
    if (p.refresh <= 0) return '刷新次数用完了';
    const offers = this.rollSkillPick(p.offers);
    if (!offers.length) return '没有别的技能了';
    p.offers = offers;
    p.refresh--;
    return null;
  }
  skipSkillPick() {
    this.s.skillPick = undefined;
  }
  /** 三选一：免费学会；栏位满了要指定替换哪个 */
  pickSkill(id: string, replace?: string): string | null {
    const s = this.s;
    const p = s.skillPick;
    const d = SKILL_MAP[id];
    if (!p || !d || !p.offers.includes(id)) return '选不了';
    const list = d.kind === 'active' ? (s.learnA ??= []) : (s.learnP ??= []);
    const max = d.kind === 'active' ? LEARN_ACTIVE_MAX : LEARN_PASSIVE_MAX;
    if (list.includes(id)) return '已经学会了';
    if (list.length >= max) {
      if (!replace || !list.includes(replace)) return d.kind === 'active' ? '主动技能栏已满（最多学 1 个），选一个替换' : '被动技能栏已满（最多 2 个），选一个替换';
      list.splice(list.indexOf(replace), 1);
    }
    list.push(id);
    s.skillPick = undefined;
    return null;
  }

  /** 学技能；栏位满了要指定替换哪个（replace） */
  buySkill(id: string, replace?: string): string | null {
    const s = this.s;
    const d = SKILL_MAP[id];
    if (!d || d.hero || !this.hasSkillShop) return '买不了';
    if (!this.skillOffers().includes(id) || s.skillShop!.bought.includes(id)) return '已经卖完了';
    const price = this.skillPrice(id);
    if (s.gold < price) return '金币不够';
    const list = d.kind === 'active' ? (s.learnA ??= []) : (s.learnP ??= []);
    const max = d.kind === 'active' ? LEARN_ACTIVE_MAX : LEARN_PASSIVE_MAX;
    if (list.includes(id)) return '已经学会了';
    if (list.length >= max) {
      if (!replace || !list.includes(replace)) return d.kind === 'active' ? '主动技能栏已满（最多学 1 个），选一个替换' : '被动技能栏已满（最多 2 个），选一个替换';
      list.splice(list.indexOf(replace), 1);
    }
    list.push(id);
    s.gold -= price;
    s.skillShop!.bought.push(id);
    return null;
  }

  /** 高塔远征：把跨局成长带进这一局（fresh = 新开一局；否则是从营地存档继续） */
  initTower(t: TowerStart, fresh: boolean, seed?: number) {
    const s = this.s;
    const tl = (id: string) => t.talents[id] ?? 0;
    this.initLamps();
    s.tower = { talents: { ...t.talents }, mastery: { ...t.mastery }, cycle: t.cycle, startFloor: t.startFloor, trial: t.trial, sand: 0, found: 0, ...(t.weekly ? { weekly: { ...t.weekly } } : {}) };
    s.gearBag = t.gear.map((x) => ({ ...x, affixes: x.affixes.map((a) => ({ ...a })) }));
    for (const u of this.allUnits()) u.gear = [];
    if (fresh) {
      s.gold += tl('purse') * 5;
      s.confidence += tl('grit');
      s.bonusLives = (s.bonusLives ?? 0) + tl('grit');
    } else {
      // 营地存档：回到当时的队伍，信心回满，重新进这一层（换一个随机种子，每次不一样）
      this.rng = new Rng(seed ?? newSeed());
      s.bonusLives = tl('grit');
      s.confidence = this.maxConf;
      s.segment = t.startFloor - 1;
      s.floorFights = 0; s.floorTrained = false; s.floorShops = 0; s.floorElite = false; s.floorBoss = undefined;
      s.step = 0;
      s.phase = { kind: 'map' };
      this.genOptions();
    }
  }

  /** 营地存档：去掉器物和高塔字段的整局快照（下次从这里出发） */
  campSnapshot(): RunState {
    const snap = JSON.parse(JSON.stringify(this.s)) as RunState;
    delete snap.tower;
    snap.gearBag = [];
    for (const u of [...snap.board, ...snap.bench]) delete u.gear;
    return snap;
  }

  /** 战斗快照里的伙伴：高塔器物变成词条和额外行动，熟练度变成效果加成 */
  private battleUnit(p: Placed): Placed {
    const out: Placed = { ...p };
    if (!this.s.tower && !p.gear?.length) return out;
    const ge = gearEffects(p.gear);
    const ml = this.s.tower ? masteryLevel(this.s.tower.mastery[p.defId] ?? 0) : 0;
    out.affixes = [...(p.affixes ?? []), ...ge.affixes, ...(ml ? [{ k: 'power' as const, v: ml * MASTERY_PCT }] : [])];
    if (ge.actions.length) out.extraActions = ge.actions;
    delete out.gear;
    return out;
  }

  // ───────── 高塔器物 ─────────
  gearSlots(u: Unit) {
    return this.isTower ? gearSlotsFor(u.qual) : u.star >= 3 ? 2 : 1;
  }

  /** 把背包里的器物装到伙伴身上（槽满了就换下最早的那件） */
  equipGear(uid: number, gearId: string): boolean {
    const f = this.findUnit(uid);
    const bag = this.s.gearBag ?? [];
    const i = bag.findIndex((x) => x.id === gearId);
    if (!f || i < 0) return false;
    const u = f.unit;
    u.gear ??= [];
    if (u.gear.length >= this.gearSlots(u)) bag.push(u.gear.shift()!);
    u.gear.push(bag.splice(i, 1)[0]);
    return true;
  }

  unequipGear(uid: number, gearId: string): boolean {
    const f = this.findUnit(uid);
    const i = f?.unit.gear?.findIndex((x) => x.id === gearId) ?? -1;
    if (!f || i < 0) return false;
    (this.s.gearBag ??= []).push(f.unit.gear!.splice(i, 1)[0]);
    return true;
  }

  /** 这一局所有的器物（背包 + 装在伙伴身上） */
  allGear(): Gear[] {
    return [...(this.s.gearBag ?? []), ...this.allUnits().flatMap((u) => u.gear ?? [])];
  }

  // ───────── 地图 ─────────
  // ───────── v1.16 新流程 ─────────
  /** 新流程：经典 / 故事模式（对战、高塔、旧存档不用） */
  get newFlow() {
    return this.s.flow === 2 && !this.isTower && !this.s.vs;
  }

  /** 每段开始：排好这一段要打的怪和能去几次别的地方 */
  startSegment() {
    const seg = this.s.segment;
    const F = CONFIG.flow;
    let nodes: RosterFight['node'][];
    if (this.isStory) nodes = seg % 3 === 1 ? ['wild', 'elite'] : ['wild', 'wild'];
    else nodes = seg === 0 ? ['wild', 'wild'] : seg % 2 === 1 ? ['wild', 'wild', 'elite'] : ['wild', 'wild'];
    if (!this.isStory && seg >= F.eliteEveryFrom && seg % 2 === 0) nodes.push('elite');
    this.s.roster = nodes.map((node) => ({ node }));
    // 原来路线上的训练场：每段送 1 次免费升级（在灯火工坊用）
    this.s.freeUps = (this.s.freeUps ?? 0) + 1;
    // 工坊附魔台：每 enchEvery 段旅程恢复一次附魔次数（相当于原来路上的附魔工坊）
    if (seg % CONFIG.workshop.enchEvery === 0) {
      this.s.wsEnch = 0;
      this.s.wsItems = undefined;
    }
    this.s.extras = this.isStory ? F.storyExtras : F.classicExtras;
    this.s.rosterIdx = undefined;
    this.s.store = undefined;
  }

  /** 新流程的地图选项：清单里的怪 + 一两个别的地方；清单打完出现擂台 / 首领 */
  private genFlowOptions() {
    const r = this.s.roster ?? [];
    const opts: NodeType[] = [];
    for (const f of r) if (!opts.includes(f.node)) opts.push(f.node);
    if (!r.length) opts.push(this.goal);
    const left = this.s.extras ?? 0;
    if (left > 0) {
      const base: Partial<Record<NodeType, number>> = { event: 2, treasure: 0.8 };
      const pool = (Object.keys(base) as NodeType[]).filter((t) => (base[t] ?? 0) > 0);
      const weight = (t: NodeType) => (base[t] ?? 0) * (this.diff.nodes?.[t as keyof typeof this.diff.nodes] ?? 1);
      const want = Math.min(2, left);
      for (let guard = 0; opts.filter((t) => pool.includes(t)).length < want && guard < 30; guard++) {
        const t = this.rng.weighted(pool, weight);
        if (!opts.includes(t)) opts.push(t);
      }
    }
    this.s.options = opts;
  }

  /** 常驻商店：随时进，每打完一场换一批货 */
  openStore() {
    if (!this.newFlow || this.s.phase.kind !== 'map') return false;
    this.s.store ??= { items: this.genShop(), refreshes: 0 };
    this.s.phase = { kind: 'shop', items: this.s.store.items, refreshes: this.s.store.refreshes, variant: 'store' };
    return true;
  }

  /** 特殊商人：有的时候才能进 */
  openMerchant() {
    if (!this.newFlow || this.s.phase.kind !== 'map' || !this.s.merchant) return false;
    this.s.merchant.seen = true;
    this.s.phase = { kind: 'shop', items: this.s.merchant.items, refreshes: 0, variant: 'merchant' };
    return true;
  }

  /** 离开常驻商店 / 特殊商人：回到地图，不算走了一步 */
  leaveShop() {
    const ph = this.s.phase;
    if (ph.kind !== 'shop') return;
    if (ph.variant === 'store') this.s.store = { items: ph.items, refreshes: ph.refreshes };
    else if (ph.variant === 'workshop') { this.s.wsItems = ph.items; this.s.wsEnch = ph.enchBought ?? 0; }
    else if (ph.variant === 'merchant' && this.s.merchant) this.s.merchant = ph.items.some((it) => !it.sold) ? { ...this.s.merchant, items: ph.items, seen: true } : undefined;
    this.s.shopDiscount = undefined;
    this.s.sellFull = undefined;
    this.s.phase = ph.variant === 'workshop' ? { kind: 'workshop' } : { kind: 'map' };
  }

  /** 训练场：这次不训练（训练场消失），或者稍后再来（留在地图上，不占步数） */
  leaveTraining(later: boolean) {
    const ph = this.s.phase;
    if (ph.kind !== 'training' || ph.done || !this.newFlow) return;
    if (later) {
      // 第一次进来时占用了一次地点，留着就退回去（之后再进不再占用）
      if (!ph.held) this.s.extras = (this.s.extras ?? 0) + 1;
      this.s.trainHeld = true;
      this.s.phase = { kind: 'map' };
      this.s.options = [...this.s.options.filter((t) => t !== 'training'), 'training' as NodeType];
      return;
    }
    ph.done = true;
    this.advance();
  }

  // ───────── 灯火工坊（v2.1，故事 / 经典常驻）─────────
  /** 常驻工坊：升级伙伴、附魔、召唤，随时进，不占步数 */
  openWorkshop() {
    if (!(this.newFlow || (this.isTower && !this.s.vs)) || this.s.phase.kind !== 'map') return false;
    this.s.phase = { kind: 'workshop' };
    return true;
  }
  leaveWorkshop() {
    if (this.s.phase.kind === 'workshop') this.s.phase = { kind: 'map' };
  }
  /** 付费升星的价格：这张卡买价 × 1.5 */
  upgradePrice(defId: string) {
    return Math.ceil(starPrice(partnerDef(defId), 1) * CONFIG.workshop.upMul);
  }
  /** 工坊里能升星的伙伴：普通品质（★1），传说 / 召唤物除外 */
  upgradable(): Placed[] {
    return this.allUnits().filter((u) => u.star === 1 && !partnerDef(u.defId).legend && !partnerDef(u.defId).token);
  }
  /** 普通 → 精良：用免费次数，或者付钱 */
  wsUpgrade(uid: number, free: boolean): string | null {
    if (this.s.phase.kind !== 'workshop') return '现在不能升级';
    const f = this.findUnit(uid);
    if (!f || f.unit.star !== 1) return '只有普通品质的伙伴能在这里升级';
    if (free) {
      if ((this.s.freeUps ?? 0) <= 0) return '没有免费升级次数了';
      this.s.freeUps = (this.s.freeUps ?? 0) - 1;
    } else {
      const price = this.upgradePrice(f.unit.defId);
      if (this.s.gold < price) return '金币不够';
      this.s.gold -= price;
    }
    f.unit.star = 2;
    this.runTriggers(f.unit, 'starUp');
    const same = this.needStone ? [] : this.allUnits().filter((x) => x.defId === f.unit.defId && x.star === 2 && x.uid !== uid);
    if (same.length >= MERGE_NEED[2] - 1) {
      this.removeUnit(uid);
      this.mergeInto(f.unit, same);
    }
    return null;
  }
  /** 免费升级次数换 5 点经验 */
  wsFreeToExp() {
    if (this.s.phase.kind !== 'workshop' || (this.s.freeUps ?? 0) <= 0) return false;
    this.s.freeUps = (this.s.freeUps ?? 0) - 1;
    this.gainExp(5);
    return true;
  }
  /** 工坊的附魔台：随机附魔 + 生命药剂（每段旅程恢复可附魔次数） */
  openWsEnchant() {
    if (this.s.phase.kind !== 'workshop') return false;
    this.s.wsItems ??= this.genEnchanter();
    this.s.phase = { kind: 'shop', items: this.s.wsItems, refreshes: 0, variant: 'workshop', enchBought: this.s.wsEnch ?? 0 };
    return true;
  }
  gainLanterns(n: number) {
    this.s.lanterns = Math.max(0, Math.min(CONFIG.workshop.lanternMax, (this.s.lanterns ?? 0) + n));
  }
  /** 能召唤的伙伴：本局种族 + 中立 + 自制卡；不含传说 / 召唤物，顶级要到等级 4 */
  private summonPool(): PartnerDef[] {
    return this.pool.filter((d) => !d.legend && !d.token && (d.tier < 3 || this.s.level >= CONFIG.workshop.summonT3Level));
  }
  /** 每种能力有几个可召唤的伙伴（0 个的不显示） */
  summonTags(): { id: string; name: string; icon: string; n: number }[] {
    const pool = this.summonPool();
    return SUMMON_TAGS.map(([id, name, icon, f]) => ({ id, name, icon, n: pool.filter(f).length })).filter((t) => t.n > 0);
  }
  /** 某种能力的候选（每场战斗之间固定，避免来回切换刷候选） */
  summonOffers(tag: string): string[] {
    const t = SUMMON_TAG_MAP[tag];
    if (!t) return [];
    const cache = (this.s.summonOffers ??= {});
    if (!cache[tag]) cache[tag] = this.rng.sample(this.summonPool().filter(t[3]), CONFIG.workshop.summonOffers).map((d) => d.id);
    return cache[tag];
  }
  summonPrice(defId: string) {
    // 高塔：和商店的普通品质同价，随楼层上涨
    if (this.isTower) return Math.round(starPrice(partnerDef(defId), 1) * QUALITY_PRICE[0] * CONFIG.lamp.summonMul * this.towerInflation);
    return starPrice(partnerDef(defId), 1);
  }

  // ───────── 随身灯器（v2.3，高塔）─────────
  /** 点亮的那盏灯器 */
  get activeLamp(): LampTool | undefined {
    const l = this.s.lamps;
    return l?.length ? l[Math.min(l.length - 1, this.s.lampOn ?? 0)] : undefined;
  }
  get lampFx(): RelicEffect | undefined {
    const a = this.activeLamp;
    return a && LAMP_TOOL_MAP[a.id] ? LAMP_TOOL_MAP[a.id].fx(a.lv) : undefined;
  }
  /** 升到下一级要的经验 */
  lampXpNeed(lv: number) {
    return CONFIG.lamp.xpNeed[lv - 1] ?? 999;
  }
  /** 高塔开局：随身灯器挑一盏、引魂灯 1 盏（旧营地存档没有灯器的也补上） */
  initLamps() {
    if (this.s.lamps) return;
    this.s.lamps = [];
    this.s.lampOn = 0;
    this.offerLamps();
    this.s.lanterns = Math.max(this.s.lanterns ?? 0, CONFIG.lamp.startLanterns);
  }
  /** 给 3 盏没带过的灯器让玩家挑 */
  offerLamps() {
    const have = new Set((this.s.lamps ?? []).map((x) => x.id));
    const pool = LAMP_TOOLS.filter((t) => !have.has(t.id));
    if (pool.length) this.s.lampOffer = this.rng.sample(pool, Math.min(CONFIG.lamp.offer, pool.length)).map((t) => t.id);
  }
  /** 选一盏新灯器；带满了要换掉一盏（replace = 换掉第几盏） */
  pickLamp(id: string, replace?: number): string | null {
    if (!this.s.lampOffer?.includes(id)) return '没有这盏灯器';
    const l = (this.s.lamps ??= []);
    const t: LampTool = { id, lv: 1, xp: 0 };
    if (l.length >= CONFIG.lamp.max) {
      if (replace === undefined || !l[replace]) return `最多带 ${CONFIG.lamp.max} 盏，选一盏换掉`;
      l[replace] = t;
    } else {
      l.push(t);
      // 第一盏自动点亮
      if (l.length === 1) this.s.lampOn = 0;
    }
    this.s.lampOffer = undefined;
    return null;
  }
  skipLampOffer() {
    this.s.lampOffer = undefined;
  }
  /** 换着点：战斗之间随便换，没点亮的不涨经验 */
  setLamp(i: number) {
    if (!this.s.lamps?.[i] || this.s.phase.kind === 'battle') return false;
    this.s.lampOn = i;
    return true;
  }
  /** 添灯油：花金币直接升 1 级（越高越贵，跟着楼层物价走） */
  lampUpPrice(t = this.activeLamp) {
    return t ? Math.round(CONFIG.lamp.upGold * t.lv * this.towerInflation) : 0;
  }
  lampUp(i = this.s.lampOn ?? 0): string | null {
    const t = this.s.lamps?.[i];
    if (!t) return '没有这盏灯器';
    if (t.lv >= LAMP_TOOL_MAX_LV) return '已经满级了';
    const price = this.lampUpPrice(t);
    if (this.s.gold < price) return '金币不够';
    this.s.gold -= price;
    t.lv++;
    t.xp = 0;
    return null;
  }
  /** 点亮的灯器涨经验，返回升了几级 */
  private gainLampXp(n: number) {
    const t = this.activeLamp;
    if (!t || n <= 0) return 0;
    let ups = 0;
    t.xp += n;
    while (t.lv < LAMP_TOOL_MAX_LV && t.xp >= this.lampXpNeed(t.lv)) {
      t.xp -= this.lampXpNeed(t.lv);
      t.lv++;
      ups++;
    }
    if (t.lv >= LAMP_TOOL_MAX_LV) t.xp = 0;
    return ups;
  }
  /** 召唤：1 盏引魂灯 + 这张卡的正常买价，得到一个普通品质的伙伴 */
  summon(tag: string, defId: string): string | null {
    if (this.s.phase.kind !== 'workshop') return '现在不能召唤';
    if (!this.summonOffers(tag).includes(defId)) return '召唤不到这个伙伴';
    if ((this.s.lanterns ?? 0) <= 0) return '没有引魂灯';
    const price = this.summonPrice(defId);
    if (this.s.gold < price) return '金币不够';
    if (!this.acquire(defId, 1)) return '阵上和仓库都满了';
    this.s.gold -= price;
    this.s.lanterns = (this.s.lanterns ?? 0) - 1;
    this.s.summonOffers = undefined;
    return null;
  }

  genOptions() {
    if (this.newFlow) return this.genFlowOptions();
    if (this.isTower) {
      // 爬塔：每层是一个大厅，想打多少次都行，觉得够强了再挑战塔主
      const rot = this.rng.pick(['forge', 'forge', 'enchanter', 'event'] as NodeType[]);
      this.s.options = ['wild', 'elite', 'shop', rot, ...(this.s.floorTrained ? [] : ['training' as NodeType]), 'arena'];
      return;
    }
    if (this.s.detour && this.isTower) {
      // 爬塔整顿：每一步都有一场能赚金币和经验的战斗，再加一个花钱培养的地方
      const fight: NodeType = this.s.segment >= 2 && this.rng.chance(0.5) ? 'elite' : 'wild';
      const grow = this.rng.pick(['shop', 'shop', 'forge', 'training'] as NodeType[]);
      this.s.options = [...new Set<NodeType>(['wild', fight, grow])];
      return;
    }
    if (this.s.recover) {
      // 刚输了一场：只出发育地点，必有商店
      const rest = this.rng.sample(['training', 'enchanter', 'treasure', 'event'] as NodeType[], 2);
      this.s.options = ['shop', ...rest];
      return;
    }
    if (this.s.detour) {
      // 整顿：保证有一个能发育的地方（商店 / 附魔 / 训练），再随机两个，不出精英
      const grow: NodeType[] = this.rng.sample(['shop', 'shop', 'training', 'enchanter', 'treasure'] as NodeType[], 1);
      const rest = this.rng.sample((['wild', 'wild', 'shop', 'event', 'training', 'treasure'] as NodeType[]).filter((t) => !grow.includes(t)), 2);
      this.s.options = [...new Set([...grow, ...rest])];
      return;
    }
    if (this.s.step >= this.steps) {
      this.s.options = [this.goal];
      return;
    }
    // 基础权重 × 难度倍率（高难度：商店、宝箱、附魔工坊更少）
    const base: Record<string, number> = { wild: 3, elite: 1, shop: 2, enchanter: 0.5, event: 2, training: 1, treasure: 1, ...(this.isTower ? { forge: 1.2, enchanter: 0.8 } : {}) };
    const pool = Object.keys(base) as NodeType[];
    const weight = (t: NodeType) => base[t] * (this.diff.nodes?.[t as keyof typeof this.diff.nodes] ?? 1);
    const n = 3;
    const opts = new Set<NodeType>();
    if (this.s.step === 0) opts.add('wild');
    if (this.s.segment === 0 && this.s.step === 0) {
      this.s.options = ['wild', 'shop'];
      return;
    }
    let guard = 0;
    while (opts.size < n && guard++ < 50) {
      const t = this.rng.weighted(pool, weight);
      if ((t === 'elite' || t === 'enchanter') && this.s.segment === 0) continue;
      opts.add(t);
    }
    this.s.options = [...opts];
  }

  /** 战前侦察：复制一份本局推演，看看走进这个关键战会遇到谁（不动本局的随机数） */
  previewFoe(t: NodeType, ghosts: Ghost[] = [], champions: Champion[] = []): Loadout | undefined {
    const ri = this.newFlow && (t === 'wild' || t === 'elite') ? (this.s.roster ?? []).findIndex((f) => f.node === t) : -1;
    if (!this.isGoalFight(t) && ri < 0) return;
    if (ri >= 0 && this.s.roster![ri].enemy) return this.rematchFoe(this.s.roster![ri]);
    try {
      const tmp = new Game(JSON.parse(JSON.stringify({ ...this.s, rng: this.rng.state, rosterIdx: ri >= 0 ? ri : this.s.rosterIdx })) as RunState);
      tmp.startBattle(t, t === 'boss' ? [] : ghosts, t === 'boss' ? [] : champions);
      const ph = tmp.s.phase;
      return ph.kind === 'battle' ? ph.enemy : undefined;
    } catch {
      return undefined;
    }
  }

  /** 清单里输过的敌人已削弱几档：第 2 次输起每次 1 档，避免卡死在同一场 */
  rematchEase(f: RosterFight): number {
    return Math.max(0, Math.min(CONFIG.flow.rematchMax, (f.lost ?? 0) - 1));
  }

  /** 再战时的敌人：同一套阵容，按削弱档数减生命和效果 */
  private rematchFoe(f: RosterFight): Loadout | undefined {
    if (!f.enemy) return undefined;
    const lo = JSON.parse(JSON.stringify(f.enemy)) as Loadout;
    const pct = this.rematchEase(f) * CONFIG.flow.rematchEase;
    if (pct > 0) {
      lo.maxHp = Math.max(1, Math.round(lo.maxHp * (1 - pct / 100)));
      for (const u of lo.board) u.affixes = [...(u.affixes ?? []), { k: 'power', v: -pct }];
    }
    return lo;
  }

  chooseNode(t: NodeType, ghosts: Ghost[] = [], champions: Champion[] = []) {
    if (this.s.phase.kind !== 'map' || !this.s.options.includes(t)) return;
    if (this.newFlow) {
      if (t === 'wild' || t === 'elite') {
        const i = (this.s.roster ?? []).findIndex((f) => f.node === t);
        if (i < 0) return;
        this.s.rosterIdx = i;
        const f = this.s.roster![i];
        if (f.enemy) {
          // 之前输给过它：还是同一批敌人（连输两次起逐次削弱）
          this.s.phase = { kind: 'battle', node: t, enemy: this.rematchFoe(f)!, enemyLevel: f.level ?? 1, seed: this.rng.int(2 ** 31) };
          return;
        }
      } else if (t !== 'training' && t !== 'arena' && t !== 'boss') this.s.extras = Math.max(0, (this.s.extras ?? 0) - 1);
      else if (t === 'training' && !this.s.trainHeld) this.s.extras = Math.max(0, (this.s.extras ?? 0) - 1);
      if (t === 'training') {
        const held = !!this.s.trainHeld;
        this.s.trainHeld = undefined;
        this.s.phase = { kind: 'training', held: held || undefined };
        return;
      }
    }
    // 足迹：记下这一段走过的地点（地图上显示）
    this.s.recover = undefined;
    const trail = (this.s.trail ??= []);
    trail[this.s.step] = t;
    trail.length = this.s.step + 1;
    switch (t) {
      case 'wild':
      case 'elite':
      case 'arena':
        this.startBattle(t, ghosts, champions);
        // 烟雾弹：跳过野怪 / 精英战斗，算胜利但金币减半
        if (this.s.skipNext && (t === 'wild' || t === 'elite')) {
          this.s.skipNext = false;
          this.finishBattle(true);
          const ph = this.s.phase as Phase;
          if (ph.kind === 'reward') {
            const cut = Math.floor(ph.gold / 2);
            this.s.gold -= cut;
            ph.gold -= cut;
            ph.skipped = true;
          }
        }
        break;
      case 'boss':
        this.s.phase = { kind: 'story', scenes: [this.chapter.id + ':boss'], idx: 0, next: 'boss' };
        break;
      case 'shop':
        this.s.phase = { kind: 'shop', items: this.genShop(), refreshes: 0 };
        break;
      case 'enchanter':
        this.s.phase = { kind: 'shop', items: this.genEnchanter(), refreshes: 0, variant: 'enchanter' };
        break;
      case 'event': {
        // 事件链：进行中的链在下一段旅程接着讲；否则有一定几率开始一条新链
        const ch = this.s.chain;
        const fresh = CHAINS.filter((c) => !(this.s.chainsDone ?? []).includes(c));
        let eid: string;
        if (ch && this.s.segment > ch.seg && !this.isTower && !this.s.vs) eid = `${ch.id}_${ch.step}`;
        else if (!ch && fresh.length && (this.s.chainsDone?.length ?? 0) < 2 && !this.isTower && !this.s.vs && this.rng.chance(0.35)) eid = `${this.rng.pick(fresh)}_1`;
        else eid = this.rng.pick(EVENTS.filter((e) => !e.special)).id;
        // 事件链的续篇是「额外」的：讲完之后还有这次本来的奇遇，不占奇遇次数
        this.s.phase = { kind: 'event', eventId: eid, chainBonus: !!EVENT_MAP[eid]?.chain && eid.endsWith('_1') === false };
        // 神秘旅人：先摆出两个稀有伙伴，看清楚再买
        if (this.s.phase.eventId === 'traveler') this.s.phase.deals = this.travelerDeals();
        break;
      }
      case 'training':
        this.s.phase = { kind: 'training' };
        break;
      case 'forge':
        this.s.phase = { kind: 'forge', uses: 0 };
        break;
      case 'treasure':
        this.s.phase = { kind: 'treasure', relics: this.relicChoices(this.diff.relicChoices ?? 3, 1), stone: this.needStone || undefined, shard: this.newFlow ? this.rollShard() : undefined };
        break;
    }
  }

  /** 新流程：做完一件事回到地图；清单打完、赢了擂台 / 首领才进下一段 */
  private flowAdvance() {
    const ph0 = this.s.phase;
    // 灯火工坊：离开不算走了一步
    if (ph0.kind === 'shop' && ph0.variant === 'workshop') return this.leaveShop();
    if (ph0.kind === 'workshop') return this.leaveWorkshop();
    if (this.s.skillCd > 0) this.s.skillCd--;
    this.s.shopDiscount = undefined;
    this.s.sellFull = undefined;
    this.s.freeRefresh = undefined;
    if (this.checkOver()) return;
    const ph = this.s.phase;
    if (ph.kind === 'shop' && (ph.variant === 'store' || ph.variant === 'merchant')) return this.leaveShop();
    this.s.bossRetry = false;
    if (ph.kind === 'reward' && (ph.node === 'arena' || ph.node === 'boss')) {
      if (ph.node === 'boss' && !ph.won) {
        // 首领没打过：首领留在地图上（每输一次变弱），多给一次去别处发育的机会
        this.s.extras = (this.s.extras ?? 0) + 1;
        this.s.phase = { kind: 'map' };
        this.genOptions();
        return;
      }
      const wasBoss = ph.node === 'boss';
      const ch = this.chapter;
      this.s.segment++;
      this.s.step = 0;
      this.s.trail = [];
      this.s.trainHeld = undefined;
      this.startSegment();
      if (wasBoss) {
        const last = this.chapters.indexOf(ch) === this.chapters.length - 1;
        this.s.confidence = Math.min(this.maxConf, this.s.confidence + 1);
        this.s.phase = last
          ? { kind: 'story', scenes: [ch.id + ':outro'], idx: 0, next: 'win' }
          : { kind: 'story', scenes: [ch.id + ':outro', this.chapter.id + ':intro'], idx: 0, next: 'map' };
        this.genOptions();
        return;
      }
    } else this.s.step = Math.min(this.steps, this.s.step + 1);
    this.s.phase = { kind: 'map' };
    this.genOptions();
  }

  /** 结束当前节点，前进一步 */
  advance() {
    // 三选一技能卡没选就离开 = 跳过
    if (this.s.phase.kind === 'reward') this.s.skillPick = undefined;
    // 事件链续篇讲完：接着进这次本来的奇遇
    { const ph = this.s.phase; if (ph.kind === 'event' && ph.chainBonus && ph.result) { this.s.phase = { kind: 'event', eventId: this.rng.pick(EVENTS.filter((e) => !e.special && !e.chain)).id }; if (this.s.phase.eventId === 'traveler') this.s.phase.deals = this.travelerDeals(); return; } }
    if (this.isTower) return this.towerAdvance();
    if (this.newFlow) return this.flowAdvance();
    const vs = this.s.vs;
    if (vs) {
      const ph = this.s.phase;
      if (vs.kind === 'arena') return this.vsAdvance();
      // 竞速：拿完擂台奖励 → 对手追上进度 → 对决
      if (ph.kind === 'reward' && ph.node === 'arena') return this.raceDuel();
      if (ph.kind === 'vsResult' && this.vsEnded()) return;
    }
    if (this.s.skillCd > 0) this.s.skillCd--;
    this.s.shopDiscount = undefined;
    this.s.sellFull = undefined;
    this.s.freeRefresh = undefined;
    if (this.checkOver()) return;
    if (this.s.bossRetry) {
      // 首领战失败：先整顿两步（商店 / 训练 / 野怪发育），再回来挑战，首领也会变弱
      this.s.bossRetry = false;
      this.s.detour = this.isTower ? 3 : 2;
      this.s.phase = { kind: 'map' };
      this.genOptions();
      return;
    }
    if (this.s.detour) {
      this.s.detour--;
      this.s.phase = { kind: 'map' };
      this.genOptions();
      return;
    }
    // 输了一场（首领战另有整顿）：下一步先发育；如果下一步本来就是擂台 / 首领，多给一步，不消耗路程
    const ph0 = this.s.phase;
    if (ph0.kind === 'reward' && !ph0.won && ph0.node !== 'boss') {
      this.s.recover = true;
      if (this.s.step + 1 >= this.steps && this.s.step < this.steps) {
        this.s.phase = { kind: 'map' };
        this.genOptions();
        return;
      }
    }
    if (this.s.step >= this.steps) {
      const wasBoss = this.goal === 'boss';
      const ch = this.chapter;
      this.s.segment++;
      this.s.step = 0;
      this.s.trail = [];
      if (wasBoss) {
        const last = this.chapters.indexOf(ch) === this.chapters.length - 1;
        this.s.confidence = Math.min(this.maxConf, this.s.confidence + 1);
        this.s.phase = last
          ? { kind: 'story', scenes: [ch.id + ':outro'], idx: 0, next: 'win' }
          : { kind: 'story', scenes: [ch.id + ':outro', this.chapter.id + ':intro'], idx: 0, next: 'map' };
        this.genOptions();
        return;
      }
    } else {
      this.s.step++;
    }
    this.s.phase = { kind: 'map' };
    this.genOptions();
  }

  /** 爬塔：做完一件事回到本层大厅；赢了塔主就上楼 */
  private towerAdvance() {
    // 灯火工坊：离开不算一步
    if (this.s.phase.kind === 'workshop') return this.leaveWorkshop();
    if (this.s.skillCd > 0) this.s.skillCd--;
    this.s.shopDiscount = undefined;
    this.s.sellFull = undefined;
    this.s.freeRefresh = undefined;
    if (this.checkOver()) return;
    const ph = this.s.phase;
    if (ph.kind === 'reward' && ph.node === 'arena' && ph.won) {
      this.s.segment++;
      this.s.floorFights = 0;
      this.s.floorTrained = false;
      this.s.floorShops = 0;
      this.s.trail = [];
      this.s.floorElite = false;
      // 高塔远征：打倒区首领 → 营地（下次可以从这里出发）；通过第 60 层 → 登顶
      const passed = this.floor - 1;
      if (this.s.tower && isZoneBoss(passed)) {
        this.s.tower.camp = Math.max(this.s.tower.camp ?? 0, passed);
        const wk = this.s.tower.weekly;
        if (wk && passed >= wk.cap) {
          this.s.phase = { kind: 'over', won: true, note: `每周塔战通关！打穿了 ${wk.cap} 层（${wk.name}）` };
          return;
        }
        if (passed < TOWER_FLOORS && !wk) this.s.tower.campSnaps = { ...(this.s.tower.campSnaps ?? {}), [passed]: this.campSnapshot() };
        if (passed >= TOWER_FLOORS) {
          this.s.tower.summit = true;
          this.s.phase = { kind: 'over', won: true, note: `登顶！通过了全部 ${TOWER_FLOORS} 层${this.s.tower.cycle ? `（第 ${this.s.tower.cycle + 1} 轮）` : ''}` };
          return;
        }
        this.s.step = 0;
        this.s.phase = { kind: 'event', eventId: 'towercamp' };
        return;
      }
      // 每 5 层一个岔路：选下一层是精英层还是休整层
      if ((this.floor - 1) % 5 === 0 && this.floor > 1) {
        this.s.step = 0;
        this.s.phase = { kind: 'event', eventId: 'towerfork' };
        return;
      }
    } else if (ph.kind === 'reward') this.s.floorFights = (this.s.floorFights ?? 0) + 1;
    if (ph.kind === 'training') this.s.floorTrained = true;
    if (ph.kind === 'shop') this.s.floorShops = (this.s.floorShops ?? 0) + 1;
    this.s.step = 0;
    this.s.phase = { kind: 'map' };
    this.genOptions();
  }

  /** 本层被惊动的程度：怪物强度 +6% / 场（最多 +45%，精英也始终比塔主弱），金币 -8% / 场（最多减半） */
  get floorAlert() {
    const n = this.s.floorFights ?? 0;
    const T = CONFIG.tower;
    return { power: Math.min(T.alertCap, T.alertPerFight * n), gold: Math.max(T.goldMin, 1 - T.goldDropPerFight * n), capped: T.alertPerFight * n >= T.alertCap };
  }

  checkOver(): boolean {
    if (this.isTower) {
      if (this.s.confidence <= 0) {
        this.s.phase = { kind: 'over', won: this.s.tower ? !!this.s.tower.summit : this.s.trophies >= 10, note: `爬到了第 ${this.floor} 层（通过 ${this.s.trophies} 层）${this.s.tower ? ` · ${zoneOf(this.floor).name}` : ''}` };
        return true;
      }
      return false;
    }
    if (!this.isStory && this.s.trophies >= TROPHIES_TO_WIN) {
      const vs = this.s.vs;
      // 竞速对决：集齐奖杯时比剩余灯火
      if (vs) this.s.phase = { kind: 'over', won: vs.lamp[0] >= vs.lamp[1], note: `集齐 ${TROPHIES_TO_WIN} 座奖杯！灯火 ${vs.lamp[0]} : ${vs.lamp[1]}` };
      else this.s.phase = { kind: 'over', won: true };
      return true;
    }
    if (this.s.vs && this.s.confidence <= 0) {
      this.s.phase = { kind: 'over', won: false, note: '信心耗尽，冒险中断，输掉了对战' };
      return true;
    }
    if (this.s.confidence <= 0) {
      this.s.phase = { kind: 'over', won: false };
      return true;
    }
    return false;
  }

  // ───────── 对战模式 ─────────
  get isVersus() {
    return !!this.s.vs;
  }

  /** 对手（电脑）的游戏状态；改动直接写回存档 */
  aiGame(): Game {
    return new Game(this.s.vs!.ai);
  }

  private aiSave(ai: Game) {
    this.s.vs!.ai = ai.toJSON();
  }

  /** 对手出场的阵容 */
  vsFoeLoadout(ai = this.aiGame()): Loadout {
    const lo = ai.playerLoadout();
    return { ...lo, name: `${this.vsFoeTitle}·${ai.hero.name}` };
  }

  get vsFoeTitle() {
    const vs = this.s.vs!;
    return vs.llm ? 'DeepSeek' : '电脑' + VS_LEVEL_NAME[vs.aiLevel];
  }

  /** 灯火对决：开始新回合（双方发金币、加经验、开商店；第 3、6、9…回合先三选一秘宝） */
  vsStartRound() {
    const vs = this.s.vs!;
    vs.round++;
    const ai = this.aiGame();
    for (const [side, g] of [[0, this], [1, ai]] as [number, Game][]) {
      g.s.segment = Math.floor((vs.round - 1) / 2);
      const bonus = side === 1 ? VS_AI_GOLD[vs.aiLevel] : 0; // 新手少拿金币，大师多拿
      g.s.gold = Math.max(4, Math.min(20, 6 + 2 * vs.round) + bonus);
      if (vs.round > 1) g.gainExp(5);
      if (g.s.skillCd > 0 && vs.round > 1) g.s.skillCd--;
      g.s.shopDiscount = undefined;
      g.s.sellFull = undefined;
      g.s.freeRefresh = undefined;
      g.s.phase = vs.round % 3 === 0 ? { kind: 'treasure', relics: g.relicChoices(3) } : { kind: 'shop', items: g.genShop(), refreshes: 0 };
    }
    // 大模型对手：先停在商店（秘宝也让它选），等界面去问；其余情况电脑这一回合直接备战完
    if (vs.llm) {
      vs.aiPending = true;
      if (ai.s.phase.kind === 'shop') ai.s.phase = { ...ai.s.phase };
      this.aiSave(ai);
      return;
    }
    if (ai.s.phase.kind === 'treasure') {
      const r = ai.s.phase.relics[0];
      if (r) ai.takeRelic(r);
      ai.cancelRelic();
      ai.s.phase = { kind: 'shop', items: ai.genShop(), refreshes: 0 };
    }
    botShop(ai, vs.aiLevel);
    botArrange(ai, vs.aiLevel);
    ai.s.phase = { kind: 'map' };
    this.aiSave(ai);
  }

  /** 灯火对决里点"继续 / 准备好" */
  private vsAdvance() {
    const ph = this.s.phase;
    if (ph.kind === 'treasure') {
      this.s.phase = { kind: 'shop', items: this.genShop(), refreshes: 0 };
      return;
    }
    if (ph.kind === 'shop') return this.startDuel();
    if (ph.kind === 'vsResult') {
      if (this.vsEnded()) return;
      this.vsStartRound();
    }
  }

  /** 执行大模型给出的备战操作（不合法的步骤跳过），然后自动布阵。返回实际执行的说明 */
  vsApplyAi(actions: AiAction[], say?: string): string[] {
    const vs = this.s.vs!;
    if (!vs.aiPending) return [];
    const ai = this.aiGame();
    const log: string[] = [];
    // 先处理秘宝三选一
    if (ai.s.phase.kind === 'treasure') {
      const ph = ai.s.phase;
      const pick = actions.find((a) => a.do === 'relic') as Extract<AiAction, { do: 'relic' }> | undefined;
      const r = ph.relics[pick && pick.pick >= 0 && pick.pick < ph.relics.length ? pick.pick : 0];
      if (r) { ai.takeRelic(r); log.push('秘宝 ' + (RELIC_MAP[r]?.name ?? r)); }
      ai.cancelRelic();
      if (actions.some((x) => x.do === 'skill') && !ai.skillBlock()) { ai.useSkill(); log.push('技能 ' + ai.skill.name); }
      // 选完秘宝进商店，还在等大模型决定怎么买
      ai.s.phase = { kind: 'shop', items: ai.genShop(), refreshes: 0 };
      vs.say = say ? String(say).slice(0, 40) : vs.say;
      this.aiSave(ai);
      return log;
    }
    const shopItems = ai.s.phase.kind === 'shop' ? ai.s.phase.items.map((x) => ({ ...x })) : [];
    for (const a of actions.slice(0, 20)) {
      if (ai.s.phase.kind !== 'shop') break;
      if (a.do === 'buy' && Number.isInteger(a.item)) {
        const it = shopItems[a.item];
        const uid = ai.s.nextUid;
        if (ai.buy(a.item) === 'ok') {
          log.push('买 ' + shopItemName(it));
          // 指定了位置：放到那一格（合成升星时新卡不存在，就不用放）
          if (a.r !== undefined && a.c !== undefined && ai.findUnit(uid)) ai.moveUnit(uid, a.r, a.c, 'board');
        }
        ai.cancelRelic();
      } else if (a.do === 'move' && ai.findUnit(a.unit)) {
        if (ai.moveUnit(a.unit, a.r, a.c, 'board')) log.push(`${partnerDef(ai.findUnit(a.unit)!.unit.defId).name} 移到 ${a.r + 1} 行 ${a.c + 1} 列`);
      } else if (a.do === 'bench' && ai.findUnit(a.unit)?.where === 'board') {
        ai.toBench(a.unit);
      } else if (a.do === 'sell' && ai.findUnit(a.unit)) {
        const name = partnerDef(ai.findUnit(a.unit)!.unit.defId).name;
        ai.sell(a.unit);
        log.push('卖 ' + name);
      } else if (a.do === 'enchant' && ai.s.pendingEnchant && ai.findUnit(a.unit)?.where === 'board') {
        if (ai.applyEnchant(a.unit) === 'ok') log.push('附魔 ' + partnerDef(ai.findUnit(a.unit)!.unit.defId).name);
      } else if (a.do === 'skill' && !ai.skillBlock()) {
        ai.useSkill();
        log.push('技能 ' + ai.skill.name);
      }
    }
    // 收尾：没指定目标的附魔给最强伙伴，仓库里的尽量上阵
    if (ai.s.pendingEnchant) {
      for (const u of [...ai.s.board].sort((x, y) => y.star - x.star)) if (ai.applyEnchant(u.uid) === 'ok') break;
      ai.s.pendingEnchant = undefined;
      ai.s.pendingEnchantLv = undefined;
    }
    // 大模型自己决定站位：只把仓库里的伙伴补进空格，不再调换它摆好的阵型
    ai.autoUnlock();
    for (const u of [...ai.s.bench]) ai.autoPlace(u.uid);
    ai.s.phase = { kind: 'map' };
    vs.aiPending = false;
    vs.say = say ? String(say).slice(0, 40) : undefined;
    this.aiSave(ai);
    return log;
  }

  /** 大模型没来得及回复：本回合由电脑大师代打 */
  private vsAiFallback() {
    const vs = this.s.vs!;
    if (!vs.aiPending) return;
    const ai = this.aiGame();
    if (ai.s.phase.kind === 'treasure') {
      const r = ai.s.phase.relics[0];
      if (r) ai.takeRelic(r);
      ai.cancelRelic();
      ai.s.phase = { kind: 'shop', items: ai.genShop(), refreshes: 0 };
    }
    botShop(ai, 2);
    botArrange(ai, 2);
    ai.s.phase = { kind: 'map' };
    vs.aiPending = false;
    vs.say = undefined;
    this.aiSave(ai);
  }

  private startDuel() {
    this.vsAiFallback();
    const ai = this.aiGame();
    const enemy = this.vsFoeLoadout(ai);
    this.s.vs!.lastFoe = enemy;
    this.s.phase = { kind: 'battle', node: 'duel', enemy, enemyLevel: ai.s.level, seed: this.rng.int(2 ** 31) };
  }

  /** 竞速对决：拿完擂台奖励后，电脑追到同样的进度，然后对决 */
  private raceDuel() {
    const vs = this.s.vs!;
    const ph = this.s.phase;
    const meTrophy = ph.kind === 'reward' && ph.trophy;
    const ai = this.aiGame();
    const before = ai.s.trophies;
    // 电脑档次：新手每段少拿金币，大师多拿
    ai.s.gold = Math.max(0, ai.s.gold + 2 * VS_AI_GOLD[vs.aiLevel]);
    for (let guard = 0; guard < 400 && ai.s.arenas < this.s.arenas && ai.s.phase.kind !== 'over'; guard++) botStep(ai, vs.aiLevel, vs.plan);
    // 电脑停在擂台奖励之后：把奖励领完，回到路线上
    if (ai.s.phase.kind === 'reward') botStep(ai, vs.aiLevel, vs.plan);
    this.aiSave(ai);
    if (ai.s.phase.kind === 'over') {
      this.s.phase = { kind: 'over', won: true, note: `对手${ai.hero.name}在冒险中信心耗尽，你赢了！` };
      return;
    }
    const aiTrophy = ai.s.trophies > before;
    // 先拿到奖杯的一方多拿 3 金
    let note = '';
    if (meTrophy && !aiTrophy) { this.s.gold += 3; note = '你拿到了奖杯，对手没有：奖励 3 金'; }
    else if (aiTrophy && !meTrophy) { ai.s.gold += 3; this.aiSave(ai); note = '对手拿到了奖杯，你没有：对手多得 3 金'; }
    else if (meTrophy) note = '双方都拿到了奖杯';
    else note = '双方都没拿到奖杯';
    vs.note = note;
    vs.round++;
    this.startDuel();
  }

  /** 对决结束：输的一方扣灯火（见 vsDamage） */
  private finishDuel(won: boolean) {
    const ph = this.s.phase;
    if (ph.kind !== 'battle') return;
    const vs = this.s.vs!;
    const b = new Battle(this.playerLoadout(), ph.enemy, ph.seed);
    b.runToEnd();
    const winSide = won ? 0 : 1;
    const alive = b.units[winSide].filter((u) => !u.dead).length;
    const dmg = vsDamage(vs.round, alive);
    vs.lamp[won ? 1 : 0] = Math.max(0, vs.lamp[won ? 1 : 0] - dmg);
    vs.history.push({ won, dmg });
    this.s.stats.battles++;
    if (won) this.s.stats.wins++;
    else this.s.stats.losses++;
    const ai = this.aiGame();
    if (won) for (const u of [...this.s.board]) this.runTriggers(u, 'battleWin');
    else for (const u of [...ai.s.board]) ai.runTriggers(u, 'battleWin');
    this.s.nextFx = undefined;
    ai.s.nextFx = undefined;
    // 竞速：对决赢了多拿 2 金
    let gold = 0;
    if (vs.kind === 'race') {
      gold = 2;
      if (won) this.s.gold += gold;
      else ai.s.gold += gold;
    }
    this.aiSave(ai);
    this.s.phase = { kind: 'vsResult', won, dmg, round: vs.round, gold: won ? gold : 0, note: vs.kind === 'race' ? vs.note : undefined };
  }

  /** 灯火有一方归零 / 回合用完：结束对战（返回 true 表示已结束） */
  vsEnded(): boolean {
    const vs = this.s.vs!;
    const [me, foe] = vs.lamp;
    if (me <= 0 || foe <= 0 || (vs.kind === 'arena' && vs.round >= VS_MAX_ROUNDS)) {
      const won = foe <= 0 ? true : me <= 0 ? false : me >= foe;
      this.s.phase = { kind: 'over', won, note: `灯火 ${me} : ${foe}` };
      return true;
    }
    return false;
  }

  // ───────── 战斗 ─────────
  /** 这一场擂台是否对阵冠军阵容（经典模式最后一座奖杯） */
  get championNext() {
    return this.championSlot !== null;
  }

  /** 这一座擂台的冠军安排：main = 正式冠军，weak = 中途的较弱冠军，gauntlet = 两支冠军车轮战；null = 不是冠军擂台 */
  get championSlot(): 'main' | 'weak' | 'gauntlet' | null {
    if (this.isStory || !this.s.championFight) return null;
    const plan = this.s.champPlan ?? 'final';
    const t = this.s.trophies;
    if (t === TROPHIES_TO_WIN - 1) return plan === 'gauntlet' ? 'gauntlet' : 'main';
    if (plan === 'twin' && t === 3) return 'weak';
    return null;
  }

  /** 按难度从冠军阵容里挑一支：先按实力排序，简单挑弱的、地狱挑最强的；weak 再往弱的方向挪 */
  pickChampion(champions: Champion[], band: 'main' | 'weak'): Champion {
    const sorted = [...champions].sort((a, b) => championScore(a) - championScore(b));
    const B: Record<string, [number, number]> = { easy: [0, 0.3], normal: [0.15, 0.5], hard: [0.35, 0.7], nightmare: [0.55, 0.9], hell: [0.7, 1] };
    let [lo, hi] = B[this.s.difficulty] ?? B.normal;
    if (band === 'weak') { lo = Math.max(0, lo - 0.35); hi = Math.max(0.2, hi - 0.35); }
    const n = sorted.length;
    const a = Math.min(n - 1, Math.floor(lo * n)), b = Math.max(a + 1, Math.min(n, Math.ceil(hi * n)));
    return sorted[a + this.rng.int(b - a)];
  }

  /** 这一段旅程的关键战：用独立的随机数生成，和路上做了什么无关 */
  private isGoalFight(node: NodeType) {
    return !this.isTower && !this.s.vs && (node === 'boss' || node === 'arena');
  }

  private goalRng() {
    let h = ((this.s.foeSeed ?? 1) ^ Math.imul(this.s.segment + 1, 0x85ebca6b) ^ Math.imul((this.s.bossLosses ?? 0) + 1, 0xc2b2ae35)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
    return new Rng(h);
  }

  /** 新流程清单里的野怪 / 精英：按「段 + 清单序号」固定随机数，排清单时就定了，可以提前侦察（v2.14） */
  private rosterRng(i: number) {
    let h = ((this.s.foeSeed ?? 1) ^ Math.imul(this.s.segment + 1, 0x27d4eb2d) ^ Math.imul(i + 7, 0x165667b1) ^ 0x5bd1e995) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    return new Rng(h);
  }

  private startBattle(node: NodeType, ghosts: Ghost[], champions: Champion[] = []) {
    const ri = this.newFlow && (node === 'wild' || node === 'elite') && this.s.rosterIdx !== undefined ? this.s.rosterIdx : -1;
    if (this.isGoalFight(node) || ri >= 0) {
      const main = this.rng;
      this.rng = ri >= 0 ? this.rosterRng(ri) : this.goalRng();
      try { this.startBattleRaw(node, ghosts, champions); } finally { this.rng = main; }
      this.rng.next(); // 主随机数照常往前走一步
    } else this.startBattleRaw(node, ghosts, champions);
    const ph = this.s.phase;
    if (ph.kind === 'battle' && ph.node !== 'duel') {
      this.applyAdjust(ph.enemy);
      // 章节规则：敌人技能 / 效果 / 生命
      const cr = this.chapterRule;
      if (cr) for (const lo of [ph.enemy, ...(ph.enemy.phase2 ? [ph.enemy.phase2] : [])]) {
        if (cr.trait && !(lo.traits ?? []).includes(cr.trait)) lo.traits = [...(lo.traits ?? []), cr.trait];
        if (cr.foeFx) lo.effects = [...lo.effects, cr.foeFx];
        if (cr.foeHp) lo.maxHp = Math.round(lo.maxHp * cr.foeHp);
      }
      if (this.s.pact) {
        ph.enemy.maxHp = Math.round(ph.enemy.maxHp * 1.25);
        if (ph.enemy.phase2) ph.enemy.phase2.maxHp = Math.round(ph.enemy.phase2.maxHp * 1.25);
      }
      const foe = this.s.evNext?.foeHpPct;
      if (foe) {
        ph.enemy.maxHp = Math.round(ph.enemy.maxHp * (1 + foe / 100));
        if (ph.enemy.phase2) ph.enemy.phase2.maxHp = Math.round(ph.enemy.phase2.maxHp * (1 + foe / 100));
      }
    }
  }

  /** 故事模式金币倍率（路程长、金币容易过剩；困难以上本来就紧，不打折） */
  get storyGoldMul(): number {
    return (this.isStory && (this.s.difficulty === 'easy' || this.s.difficulty === 'normal') ? CONFIG.economy.storyGoldMul : 1) * (this.chapterRule?.gold ?? 1);
  }

  /** 当前章节规则（故事模式二周目） */
  get chapterRule(): ChapterRule | undefined {
    if (!this.isStory || !this.s.chapterRules) return undefined;
    return CHAPTER_RULE_MAP[this.s.chapterRules[this.chapters.indexOf(this.chapter)]];
  }

  /** 局内难度微调：敌人生命 +hp%、所有效果 +atk%（之后的每场战斗都生效） */
  applyAdjust(lo: Loadout) {
    const a = this.s.adjust;
    if (!a || (!a.hp && !a.atk)) return;
    for (const l of [lo, ...(lo.phase2 ? [lo.phase2] : [])]) {
      if (a.hp) l.maxHp = Math.round(l.maxHp * (1 + a.hp / 100));
      if (a.atk) l.board = l.board.map((u) => ({ ...u, affixes: [...(u.affixes ?? []), { k: 'power' as const, v: a.atk }] }));
    }
  }

  /** 设置局内难度微调（百分比，-90% ~ +1000%） */
  setAdjust(hp: number, atk: number, note?: string) {
    const c = (v: number) => Math.max(-90, Math.min(1000, Math.round(v)));
    this.s.adjust = { hp: c(hp), atk: c(atk), note: note?.slice(0, 80) };
  }

  private startBattleRaw(node: NodeType, ghosts: Ghost[], champions: Champion[] = []) {
    // 强度按"在这段旅程走到哪了"递增：野怪 < 精英 < 擂台 < 首领
    const here = this.segPower(this.s.segment + this.s.step / (this.steps + 1));
    const end = this.segPower(this.s.segment + this.steps / (this.steps + 1));
    const D = CONFIG.curve;
    let power = here + D.wildOff;
    if (node === 'elite') power = here + D.eliteOff;
    if (node === 'arena') power = end + 0.25;
    if (this.isTower) {
      // 爬塔：野怪 < 精英 < 塔主；本层打得越多，怪物越强
      const base = this.segPower(this.s.segment);
      const T = CONFIG.tower;
      power = node === 'arena' ? base + T.bossPower : (node === 'elite' ? base + T.elitePower : base + T.wildPower) + this.floorAlert.power;
      if (this.s.floorElite) power += 0.3;
    }
    if (node === 'boss') power = end + D.bossOff - 0.3 * Math.min(3, this.s.bossLosses ?? 0);
    // 连败保护：连输时下一个对手变弱（最多两档）
    power -= 0.35 * Math.min(2, this.s.loseStreak ?? 0);
    // 故事难度加成在前几段逐步加满（开局阵容还没成型，一上来就给满会卡死在第 2 段）
    if (this.isStory) power -= !this.newFlow ? this.diff.storyEase ?? 0 : ((this.diff.storyEase ?? 0) + (this.diff.flowStoryEase ?? 0)) * Math.min(1, (this.s.segment + 0.5) / Math.max(0.5, CONFIG.flow.storyEaseRamp));
    else if (!this.isTower) power += this.diff.classicHarder ?? 0;
    // 新流程：商店每场换货、阵容更容易成型，敌人相应更强
    // 资源是一点点攒起来的：开头不加，越往后加得越多（经典第 5 段、故事第 8 段起加满）
    // 工坊 / 碎片让阵容越往后越强，敌人主角血量也随进度加厚（flowHp，开头不加）
    let flowHp = 1;
    if (this.newFlow) {
      const at = node === 'arena' || node === 'boss' ? 1 : this.s.step / (this.steps + 1); // 关键战按段末算，侦察看到的就是实际对手
      const ramp = Math.min(1, (this.s.segment + at) / (this.isStory ? CONFIG.flow.storyRamp : CONFIG.flow.classicRamp));
      power += ramp * ((this.isStory ? CONFIG.flow.storyPower : CONFIG.flow.classicPower));
      flowHp = 1 + ramp * (this.diff.flowHp ?? 0) * (this.isStory ? CONFIG.flow.storyHpK : 1);
    }
    const bias = this.isStory ? this.chapter.race : this.isTower ? zoneOf(this.floor).race : undefined;
    if (node === 'boss') {
      // 首领品质高、带辅助和控制（strengthenBoss），所以人数 / 预算相应少一点：更精、不是更多
      power -= this.diff.bossEase ?? 0;
      const b = this.chapter.boss;
      const spec = this.typical(() => {
      const tpl = this.pickTemplate(bias);
      const signature = this.rng.pick([b.fixed, ...(b.alts ?? [])]);
      const spec = genEnemy(this.rng, power + (tpl?.adj ?? 0), 'arena', this.diff, this.pool, {
        bias, template: tpl, fixed: signature, hpMul: flowHp * b.hpMul * (1 - 0.1 * Math.min(3, this.s.bossLosses ?? 0)), relicIds: b.relics, look: { name: b.name, icon: b.icon, art: b.art, img: bossImg(b) },
      });
      // 第二形态：噩梦难度每章首领都有，困难难度只有最终首领
      const lastCh = this.chapters.indexOf(this.chapter) === this.chapters.length - 1;
      const d = this.s.difficulty;
      const chIdx = this.chapters.indexOf(this.chapter);
      // 首领第二形态：困难、噩梦从第 4 章起，地狱从第 3 章起（地狱的真身更强）
      if ((d === 'hell' && chIdx >= 2) || (d === 'nightmare' && chIdx >= 3) || (d === 'hard' && chIdx >= 3)) {
        const nm = d === 'hell';
        const t2 = this.pickTemplate(bias, tpl?.id);
        const p2 = genEnemy(this.rng, power + (nm ? 0.4 : 0.25) + (t2?.adj ?? 0), 'arena', this.diff, this.pool, {
          bias, template: t2, hpMul: b.hpMul * (nm ? 0.9 : 0.85), relicIds: [...b.relics, 'whetstone', 'hourglass'].filter((x, i, a) => a.indexOf(x) === i), look: { name: b.name + '·真身', icon: b.icon, art: b.art, img: bossImg(b) },
        });
        spec.loadout.phase2 = this.asPhase2(p2.loadout);
      }
      // 首领技能：简单难度只有招牌技能，困难以上额外一个随机技能
      const tr = [...(b.traits ?? [])];
      if (this.s.difficulty === 'easy') tr.splice(1);
      // 额外技能：困难随机；噩梦一半几率、地狱必定挑一个克制你主力打法的技能
      const counter = d === 'hell' || (d === 'nightmare' && this.rng.chance(0.5)) ? this.counterTrait(tr) : null;
      if (counter) tr.push(counter);
      else if (d === 'hard' || d === 'nightmare' || d === 'hell') this.addTraits(tr, 1);
      spec.loadout.traits = tr;
      if (spec.loadout.phase2) spec.loadout.phase2.traits = [...tr];
      this.strengthenBoss(spec.loadout, chIdx, signature.map(([id]) => id));
      if (spec.loadout.phase2) this.strengthenBoss(spec.loadout.phase2, chIdx);
      return spec;
      }, true, true, (rng, deck) => genEnemy(rng, power, 'arena', this.diff, this.pool, { deck, hpMul: flowHp }).loadout);
      this.s.phase = { kind: 'battle', node, enemy: spec.loadout, enemyLevel: spec.level, seed: this.rng.int(2 ** 31) };
      return;
    }
    if (node === 'arena' && this.s.custom) {
      const spec = arenaLoadout(this.s.custom.arenas[Math.min(this.s.arenas, this.s.custom.arenas.length - 1)], this.s.arenas);
      this.s.phase = { kind: 'battle', node, enemy: spec.loadout, enemyLevel: spec.level, seed: this.rng.int(2 ** 31) };
      return;
    }
    const slot = node === 'arena' ? this.championSlot : null;
    if (slot && champions.length) {
      // 按难度挑实力合适的冠军阵容（不再随机挑到一支特别强或特别弱的）；本周擂主固定是那一支
      const rival = this.s.rival && slot === 'main' ? champions.find((x) => x.id === this.s.rival!.id) : undefined;
      const c = rival ?? this.pickChampion(champions, slot === 'weak' ? 'weak' : 'main');
      const enemy = championLoadout(c, this.diff);
      if (rival) enemy.name = `本周擂主 · ${enemy.name.replace(/^冠军阵容·/, '')}`;
      if (slot === 'gauntlet' && champions.length > 1) {
        // 车轮战：先打一支较弱的冠军，打赢后第二支满血上场
        const first = this.pickChampion(champions.filter((x) => x.id !== c.id), 'weak');
        const lead = championLoadout(first, this.diff);
        lead.name = `车轮战 · ${lead.name}`;
        lead.phase2 = this.asPhase2(enemy, false);
        this.s.phase = { kind: 'battle', node, enemy: lead, enemyLevel: Math.max(first.level, c.level), seed: this.rng.int(2 ** 31), champion: true };
        return;
      }
      this.s.phase = { kind: 'battle', node, enemy, enemyLevel: c.level, seed: this.rng.int(2 ** 31), champion: true };
      return;
    }
    // 噩梦 / 地狱：擂台优先用玩家上传的真实阵容（同一座擂台、来自同级或更高难度）
    const DR = ['easy', 'normal', 'hard', 'nightmare', 'hell'];
    // 故事模式（v1.10 起）：同一段旅程的擂台也用；首领是剧情角色，不换
    const sameStage = (g: Ghost) => (this.isStory ? !this.s.story?.length && !this.s.book && g.mode === 'story' && g.segment === this.s.segment : (g.mode ?? 'classic') === 'classic' && g.arena === this.s.arenas);
    const real = node === 'arena' && DR.indexOf(this.s.difficulty) >= 3 && !this.s.custom
      ? COMMUNITY_GHOSTS.filter((g) => sameStage(g) && HERO_MAP[g.heroId] && g.board.every((b) => PARTNER_MAP[b.defId]) && DR.indexOf(g.difficulty ?? 'hard') >= DR.indexOf(this.s.difficulty) - 1)
      : [];
    const ghostPool = real.length ? real : node === 'arena' && !this.isStory ? ghosts.filter((g) => g.arena === this.s.arenas && HERO_MAP[g.heroId]) : [];
    // 过去的自己：只挑和这座擂台正常对手实力相当的（和正常对手打 4 场赢 1~3 场），避免突然出现一个特别强的
    const ghostOk = (gh: Ghost) => {
      const hh = HERO_MAP[gh.heroId];
      const lo: Loadout = { name: '', icon: '', maxHp: Math.round((hh.hp + CONFIG.hpPerLevel * (gh.level - 1)) * CONFIG.hpScale), board: gh.board.map((b, i) => ({ ...b, uid: 2000 + i })), effects: [hh.effect, ...(gh.level >= 5 ? [hh.lv5Effect] : []), ...gh.relics.filter((id) => RELIC_MAP[id]).map((id) => RELIC_MAP[id].effect)], relicIds: gh.relics };
      const ref = genEnemy(new Rng(this.s.segment * 131 + 7), power, 'arena', this.diff, this.pool, { bias }).loadout;
      let w = 0;
      for (let i = 1; i <= 4; i++) if (new Battle(lo, ref, i * 4421).runToEnd() === 0) w++;
      // 真实阵容：只排除太弱的（4 场全输）；自己的幽灵：只挑实力相当的
      return gh.community ? w >= 1 : w >= 1 && w <= 3;
    };
    const fairGhosts = ghostPool.length && this.rng.chance(real.length ? 0.85 : 0.5) ? this.rng.shuffle([...ghostPool]).slice(0, 3).filter(ghostOk) : [];
    if (fairGhosts.length) {
      const g = fairGhosts[0];
      const h = HERO_MAP[g.heroId];
      const enemy: Loadout = {
        name: (g.community ? '挑战者·' : '过去的') + h.name,
        icon: h.icon,
        art: h.art,
        img: 'hero_' + h.id,
        maxHp: Math.round((h.hp + CONFIG.hpPerLevel * (g.level - 1)) * CONFIG.hpScale) + (g.bonusHp ?? 0),
        board: g.board.map((b, i) => ({ ...b, uid: 2000 + i })),
        effects: [h.effect, ...(g.level >= 5 ? [h.lv5Effect] : []), ...g.relics.filter((id) => RELIC_MAP[id]).map((id) => RELIC_MAP[id].effect)],
        relicIds: g.relics,
      };
      this.s.phase = { kind: 'battle', node, enemy, enemyLevel: g.level, seed: this.rng.int(2 ** 31), ghost: true };
      return;
    }
    // 爬塔：塔主在进入本层时就定好了（可以提前查看），其他敌人现生成
    if (this.isTower) {
      const spec = node === 'arena' ? this.towerBoss() : this.typical(() => this.genTowerEnemy(node, power, bias));
      this.s.phase = { kind: 'battle', node, enemy: JSON.parse(JSON.stringify(spec.loadout)), enemyLevel: spec.level, seed: this.rng.int(2 ** 31) };
      return;
    }
    const spec = this.typical(() => {
    const tpl = node === 'arena' ? this.pickTemplate(bias) : undefined; // 擂台用首领阵容模板，野怪 / 精英仍随机
    const spec = genEnemy(this.rng, power + (tpl?.adj ?? 0), node === 'arena' ? 'arena' : node === 'elite' ? 'elite' : 'wild', this.diff, this.pool, { bias, hpMul: flowHp, template: tpl });
    // 经典模式后期擂台：对手带首领技能（第 5 座起 1 个，最后一座 2 个；困难以上提前一座）
    if (node === 'arena' && !this.isStory) {
      const hard = this.s.difficulty === 'hard' || this.s.difficulty === 'nightmare' || this.s.difficulty === 'hell';
      const k = this.s.trophies + (hard ? 1 : 0);
      // 第 6 座起 1 个技能、第 7 座 2 个（困难以上提前一座），避免第 5 座突然变难
      const n = k >= 6 ? 2 : k >= 5 ? 1 : 0;
      if (n) {
        spec.loadout.traits = this.addTraits([], n - (this.s.difficulty === 'hell' ? 1 : 0), tpl?.traits);
        if (this.s.difficulty === 'hell') { const c = this.counterTrait(spec.loadout.traits); spec.loadout.traits.push(c ?? this.addTraits(spec.loadout.traits, 1).pop()!); }
      }
    }
    return spec;
    }, node === 'arena', node === 'arena', node === 'arena' ? (rng, deck) => genEnemy(rng, power, 'arena', this.diff, this.pool, { deck, hpMul: flowHp }).loadout : undefined, node === 'elite' ? CONFIG.calibrate.elitePick : undefined);
    this.s.phase = { kind: 'battle', node, enemy: spec.loadout, enemyLevel: spec.level, seed: this.rng.int(2 ** 31) };
  }

  /**
   * 故事首领加强：品质随章节和难度提高（后期首领和你一样是精良 / 史诗），
   * 并且保证有辅助（治疗 / 恢复 / 护甲）和控制（冰冻 / 减速）伙伴，不再是只会慢慢打的木桩。
   * keep：剧情里的招牌伙伴，补角色时不换掉它们。
   */
  strengthenBoss(lo: Loadout, chIdx: number, keep: string[] = []) {
    const d = this.s.difficulty;
    // [最低品质（1 普通 / 2 精良），史诗比例]，按章节（0 起）
    const table: Record<string, (c: number) => [number, number]> = {
      easy: () => [1, 0],
      normal: () => [1, 0],
      hard: () => [1, 0],
      nightmare: () => [1, 0],
      hell: (c) => [c >= 4 ? 2 : 1, c >= 4 ? 0.35 : c >= 3 ? 0.15 : 0],
    };
    const [minStar, epic] = (table[d] ?? table.normal)(chIdx);
    // 角色补全：困难以上要辅助 + 控制，普通只要辅助
    const roles: ((p: PartnerDef) => boolean)[] = [];
    const isSupport = (p: PartnerDef) => p.actions.some((a) => a.kind === 'heal' || a.kind === 'regen' || a.kind === 'shield');
    const isControl = (p: PartnerDef) => p.actions.some((a) => a.kind === 'freeze' || a.kind === 'slow');
    if (d !== 'easy') roles.push(isSupport);
    if (d === 'hard' || d === 'nightmare' || d === 'hell') roles.push(isControl);
    const pool = this.pool.filter((p) => p.cd !== undefined && !p.token);
    for (const role of roles) {
      if (lo.board.some((u) => role(partnerDef(u.defId)))) continue;
      // 换掉最弱、且不承担任何角色的伙伴，换成同体型的辅助 / 控制伙伴
      const cands = [...lo.board].filter((u) => !keep.includes(u.defId) && !roles.some((r) => r(partnerDef(u.defId)))).sort((a, b) => partnerDef(a.defId).tier - partnerDef(b.defId).tier);
      for (const u of cands) {
        const def = partnerDef(u.defId);
        const opts = pool.filter((p) => role(p) && p.size === def.size && (p.orient ?? 'h') === (def.orient ?? 'h') && p.tier >= def.tier);
        if (!opts.length) continue;
        u.defId = this.rng.pick(opts).id;
        break;
      }
    }
    // 品质：先抬到最低品质，再按比例升到史诗（优先高梯队伙伴）
    for (const u of lo.board) if (u.star < minStar) u.star = minStar as Star;
    const order = [...lo.board].sort((a, b) => partnerDef(b.defId).tier - partnerDef(a.defId).tier);
    const nEpic = Math.round(order.length * epic);
    for (const u of order.slice(0, nEpic)) u.star = 3;
  }

  /** 克制技能：按你阵上伙伴的主要打法（品质加权）挑一个对应的克制技能；阵容太杂时返回 null */
  counterTrait(have: string[]): TraitId | null {
    const w: Record<string, number> = {};
    for (const u of this.s.board) {
      const d = partnerDef(u.defId);
      const q = u.star === 3 ? 3.2 : u.star === 2 ? 1.7 : 1;
      const add = (k: string, x = 1) => (w[k] = (w[k] ?? 0) + q * d.tier * x);
      for (const a of d.actions) {
        if (a.kind === 'burn' || a.kind === 'detonate') add('quench');
        else if (a.kind === 'poison') add('antidote');
        else if (a.kind === 'attack') add('bulwark', a.value >= 40 ? 1.5 : 1);
        else if (a.kind === 'shield') add(d.reflectPer10Shield ? 'mirror' : 'sunder');
        else if (a.kind === 'heal' || a.kind === 'regen') add('wither');
        else if (a.kind === 'freeze' || a.kind === 'slow') add('steadfast');
      }
      if (d.reflectPer10Shield) add('mirror', 2);
    }
    const best = Object.entries(w).filter(([k]) => !have.includes(k)).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 4 ? (best[0] as TraitId) : null;
  }

  /** 随机补充 n 个首领技能（不重复） */
  addTraits(list: string[], n: number, prefer: string[] = []): string[] {
    // 首领模板有偏好的技能：先从偏好里挑（顺序随机），不够再随机补
    const pref = this.rng.shuffle(RANDOM_TRAITS.filter((t) => prefer.includes(t) && !list.includes(t)));
    const a = pref.slice(0, n);
    list.push(...a);
    const left = RANDOM_TRAITS.filter((t) => !list.includes(t));
    list.push(...this.rng.sample(left, Math.min(n - a.length, left.length)));
    return list;
  }

  /** 首领阵容模板：挑一套本局凑得起来的（本局有的伙伴 ≥6 个），本章 / 本区种族的优先 */
  pickTemplate(bias?: Race, avoid?: string): BossTemplate | undefined {
    const ids = new Set(this.pool.map((d) => d.id));
    const ok = BOSS_TEMPLATES.filter((t) => t.id !== avoid && t.units.filter((u) => ids.has(u)).length >= 6);
    if (!ok.length) return undefined;
    return this.rng.weighted(ok, (t) => (bias && t.races.includes(bias) ? 3 : 1));
  }

  /**
   * 同一强度随机出来的敌人强弱差很多（实测同一场的胜率常在 0% 和 100% 之间跳）：
   * 一次生成几个候选，让它们互相打一轮循环赛比强弱，按难度排队取偏难的那个（默认 5 个里第 2 强），
   * 不再抽到特别强或特别弱的。只和候选之间比，跟你的阵容无关：战前侦察看到的就是实际对手。
   */
  /** 临时换一个随机数跑 fn（不动本局的随机数） */
  private withRng<R>(rng: Rng, fn: () => R): R {
    const main = this.rng;
    this.rng = rng;
    try { return fn(); } finally { this.rng = main; }
  }

  /** 克制离群否决用的流派参照队：同强度、各一种主力打法（固定随机数，和本局无关） */
  private refTeams(ref: (rng: Rng, deck: EnemyDeck) => Loadout): Loadout[] {
    const ids = CONFIG.calibrate.vetoDecks;
    const out: Loadout[] = [];
    ids.forEach((id, i) => {
      const d = ENEMY_DECKS.find((x) => x.id === id);
      if (!d || (d.races && !d.races.some((r) => this.pool.some((p) => p.race === r))) || this.pool.filter((p) => d.score(p) >= 2).length < 4) return;
      try { out.push({ ...ref(new Rng(97001 + i * 7919 + this.s.segment * 131), d), phase2: undefined }); } catch { /* 组不起来就跳过 */ }
    });
    return out;
  }

  typical<T extends { loadout: Loadout }>(make: () => T, key = false, tpl = false, ref?: (rng: Rng, deck: EnemyDeck) => Loadout, pickAt?: number): T {
    const { k } = CONFIG.calibrate;
    // 首领模板已经对齐过强度：候选里取中间那个，不再偏向最强的模板
    const pick = pickAt ?? (tpl ? CONFIG.calibrate.tplPick : CONFIG.calibrate.pick);
    const seeds = key ? CONFIG.calibrate.keySeeds : CONFIG.calibrate.seeds; // 首领 / 擂台 / 塔主这类关键战多打几场，排得更准
    if (k <= 1) return make();
    const cands = Array.from({ length: k }, make);
    // 候选 x 当敌人、候选 y 当「玩家」打：x 输了按 y 掉了多少血算 0~0.5，x 赢了按自己剩多少血算 0.5~1
    const pain = cands.map(() => 0);
    for (let x = 0; x < k; x++) for (let y = 0; y < k; y++) {
      if (x === y) continue;
      const me = { ...cands[y].loadout, phase2: undefined };
      for (let i = 0; i < seeds; i++) {
        const b = new Battle(me, JSON.parse(JSON.stringify(cands[x].loadout)), 6007 * (i + 1) + x * 31 + y);
        const [h0, h1] = b.heroes;
        pain[x] += b.runToEnd() === 0 ? 0.5 * (1 - Math.max(0, h0.hp) / h0.maxHp) : 0.5 + 0.5 * Math.max(0, h1.hp) / h1.maxHp;
      }
    }
    const order = cands.map((c, i) => ({ c, v: pain[i] })).sort((a, b) => a.v - b.v);
    const at = Math.round(pick * (order.length - 1));
    // 克制离群否决（v2.14）：选中的候选再和几支流派参照队各打几场；
    // 对某一流派明显比其他候选更狠（专克）或明显更软（白给），就换排名相邻的候选，最多换 2 次
    const T = CONFIG.calibrate.vetoT;
    if (!ref || !(T > 0)) return order[at].c;
    const refs = this.refTeams(ref);
    if (refs.length < 2) return order[at].c;
    const vs = order.map(({ c }, x) => refs.map((r, j) => {
      let v = 0;
      for (let i = 0; i < 2; i++) {
        const b = new Battle(r, JSON.parse(JSON.stringify({ ...c.loadout, phase2: undefined })), 7103 * (i + 1) + x * 17 + j);
        const [h0, h1] = b.heroes;
        v += b.runToEnd() === 0 ? 0.5 * (1 - Math.max(0, h0.hp) / h0.maxHp) : 0.5 + 0.5 * Math.max(0, h1.hp) / h1.maxHp;
      }
      return v / 2;
    }));
    const avg = refs.map((_, j) => vs.reduce((n, row) => n + row[j], 0) / vs.length);
    const dev = (x: number) => Math.max(...vs[x].map((v, j) => Math.abs(v - avg[j])));
    if (dev(at) <= T) return order[at].c;
    // 两侧相邻候选对称地比较，避免总往更强（或更弱）一侧偏
    const near = [at - 1, at + 1].filter((x) => x >= 0 && x < order.length);
    const best = (xs: number[]) => xs.reduce((a, b) => (dev(b) < dev(a) ? b : a));
    const ok = near.filter((x) => dev(x) <= T);
    return order[ok.length ? best(ok) : best([at, ...near])].c;
  }

  /** 本层塔主（进入本层时生成一次，打赢之前一直是同一个，方便提前查看） */
  towerBoss(): { loadout: Loadout; level: number } {
    const fb = this.s.floorBoss;
    // 旧版本生成的塔主（当时的数值曲线更陡）重新生成
    if (fb && fb.floor === this.floor && fb.v === TOWER_BOSS_VER) return { loadout: fb.enemy, level: fb.level };
    const f = this.floor;
    const spec = this.typical(() => {
    const zr = this.s.tower ? zoneOf(this.floor).race : undefined;
    const tpl = this.pickTemplate(zr);
    const spec = this.genTowerEnemy('arena', this.segPower(this.s.segment) + CONFIG.tower.bossPower + (this.s.tower && isZoneBoss(this.floor) ? CONFIG.tower.zoneBossPower : 0), zr, tpl);
    // 塔主技能：3 层起 1 个，8 层起 2 个，18 层起 3 个（优先模板偏好的技能）
    spec.loadout.traits = this.addTraits([], f >= 18 ? 3 : f >= 8 ? 2 : f >= 3 ? 1 : 0, tpl?.traits);
    // 区首领（10、20……60 层）：更强、多一个技能、一定有第二形态
    if (this.s.tower && isZoneBoss(f)) {
      const z = zoneOf(f);
      spec.loadout.name = `${z.name}之主 · ${z.boss}`;
      spec.loadout.img = `boss_tower_z${zoneIdxOf(f) + 1}`;
      spec.loadout.traits = this.addTraits(spec.loadout.traits, 1, tpl?.traits);
      for (const u of spec.loadout.board) u.affixes = [...(u.affixes ?? []), { k: 'power', v: CONFIG.tower.zoneBossEffect }];
      if (!spec.loadout.phase2) {
        const p2 = this.genTowerEnemy('arena', this.segPower(this.s.segment) + CONFIG.tower.bossPower + CONFIG.tower.zoneBossPower, z.race, this.pickTemplate(z.race, tpl?.id));
        p2.loadout.name = `${z.boss}·真身`;
        p2.loadout.img = `boss_tower_z${zoneIdxOf(f) + 1}`;
        p2.loadout.phase2 = undefined;
        p2.loadout.maxHp = Math.round(p2.loadout.maxHp * CONFIG.tower.zoneBossP2Hp);
        spec.loadout.phase2 = this.asPhase2(p2.loadout);
      }
    }
    // 10 层起，塔主额外带一个克制你主力打法的技能
    if (f >= 10) { const c = this.counterTrait(spec.loadout.traits); if (c) spec.loadout.traits.push(c); }
    if (spec.loadout.phase2) spec.loadout.phase2.traits = [...spec.loadout.traits];
    this.applyZoneRule(spec.loadout);
    return spec;
    }, true, true, (rng, deck) => this.withRng(rng, () => this.genTowerEnemy('arena', this.segPower(this.s.segment) + CONFIG.tower.bossPower, undefined, undefined, deck).loadout));
    // 每日试炼层：今天第一次到第 3 层以上的非首领层，塔主多一个技能，打赢奖励翻倍
    if (this.s.tower?.trial && !this.s.tower.trialDone && f >= 3 && !isZoneBoss(f) && this.s.tower.trialFloor === undefined) {
      this.s.tower.trialFloor = f;
      spec.loadout.name = `试炼 · ${spec.loadout.name}`;
      spec.loadout.traits = this.addTraits(spec.loadout.traits ?? [], 1);
      if (spec.loadout.phase2) spec.loadout.phase2.traits = [...spec.loadout.traits];
    }
    this.s.floorBoss = { floor: this.floor, enemy: spec.loadout, level: spec.level, v: TOWER_BOSS_VER };
    return spec;
  }

  /** 用当前阵容和本层塔主模拟几场，估算胜率（只是参考，实际战斗的随机数不同） */
  towerOdds(n = 32): { win: number; avgLeftPct: number } {
    const boss = JSON.parse(JSON.stringify(this.towerBoss().loadout)) as Loadout;
    this.applyAdjust(boss);
    const me = this.playerLoadout();
    let win = 0, left = 0;
    for (let i = 0; i < n; i++) {
      const b = new Battle(me, boss, 7919 * (i + 1));
      if (b.runToEnd() === 0) {
        win++;
        left += Math.max(0, b.heroes[0].hp) / b.heroes[0].maxHp;
      }
    }
    return { win: win / n, avgLeftPct: win ? Math.round((left / win) * 100) : 0 };
  }

  /** 生成塔里的敌人：带品质词条，高层有威压；塔主在高难度有第二形态 */
  private genTowerEnemy(node: NodeType, power: number, bias: Race | undefined, tpl?: BossTemplate, deck?: EnemyDeck): { loadout: Loadout; level: number } {
    // 饱和换算：层数增长已由生命/威压负责，这里只把「比本层野怪强多少」换算进去，野怪/精英/塔主/区首领才拉得开
    const p0 = this.segPower(this.s.segment) + CONFIG.tower.wildPower;
    // 上限 = 普通塔主比野怪强的那一截：区首领本来就有 +15% 效果、多一个技能和第二形态，不再叠加换算
    const over = p0 * this.diff.power >= CONFIG.saturate.at ? Math.min(CONFIG.tower.bossPower - CONFIG.tower.wildPower, Math.max(0, power - p0)) * this.diff.power : undefined;
    if (tpl) power += (tpl.adj ?? 0) + CONFIG.calibrate.tplTower; // 模板阵容配合更好，高塔塔主整体往回收一点
    const spec = genEnemy(this.rng, power, node === 'arena' ? 'arena' : node === 'elite' ? 'elite' : 'wild', this.diff, this.pool, { bias, noPower: true, over, template: tpl, deck, hpMul: Math.pow(CONFIG.tower.hpGrowth, Math.max(0, this.s.segment - (CONFIG.tower.hpFrom - 1))) * (1 + (this.s.tower ? zoneIdxOf(this.floor) * CONFIG.tower.zoneHp : 0)) });
    {
      // 塔里的敌人也带品质和词条，越往上越好；守层者额外加一档
      const boost = node === 'arena' ? Math.min(3, this.floor / 4) : node === 'elite' ? Math.min(1, this.floor / 8) : -2; // 前几层塔主别太早出史诗
      // 高塔威压：第 8 层以上，敌人所有效果越来越强（越往上涨得越快）
      const over = Math.max(0, this.s.segment - (CONFIG.tower.pressFrom - 1));
      // 各类敌人的额外加成：第 10 层加满；区首领另有自己的规则
      const B = CONFIG.tower.boost, ramp = Math.min(1, (this.floor - 1) / 9);
      const [be, bh] = node === 'arena' ? (this.s.tower && isZoneBoss(this.floor) ? [0, 1] : [B.bossEff, B.bossHp]) : node === 'elite' ? [B.eliteEff, B.eliteHp] : [B.wildEff, B.wildHp];
      const bEff = be * ramp, bHp = 1 + (bh - 1) * ramp;
      const press = Math.round(over * CONFIG.tower.pressLinear + over * over * CONFIG.tower.pressQuad + (this.s.tower ? zoneIdxOf(this.floor) * CONFIG.tower.zonePress : 0) + bEff);
      spec.loadout.maxHp = Math.round(spec.loadout.maxHp * bHp);
      // 模板首领的品质不掷骰子：按概率算出金 / 紫 / 蓝各几个，排在前面的核心先拿
      const tq = new Map<Placed, Quality>();
      if (tpl) {
        const rank = (u: Placed) => { const i = tpl.units.indexOf(u.defId); return i < 0 ? 99 : i; };
        const plan = qualPlan(this.s.segment, boost, spec.loadout.board.length);
        [...spec.loadout.board].sort((x, y) => rank(x) - rank(y)).forEach((u, i) => tq.set(u, plan[i]));
      }
      for (const u of spec.loadout.board) {
        // 爬塔没有星级：敌人的星级换算成品质
        const q = Math.min(3, (tq.get(u) ?? rollQual(this.rng, this.s.segment, boost)) + (u.star - 1)) as Quality;
        u.star = 1;
        if (q > 0) { u.qual = q; u.affixes = rollAffixes(this.rng, q); }
        if (press) u.affixes = [...(u.affixes ?? []), { k: 'power', v: press }];
      }
      if (node === 'arena') {
        spec.loadout.name = `第 ${this.floor} 层塔主 · ${spec.loadout.name}`;
        // 第二形态：噩梦难度每层塔主都有，困难难度第 10 层起每 5 层一次
        if (this.s.difficulty === 'hell' || (this.s.difficulty === 'nightmare' && this.floor % 3 === 0) || (this.s.difficulty === 'hard' && this.floor >= 10 && this.floor % 5 === 0)) {
          const nm = this.s.difficulty === 'nightmare' || this.s.difficulty === 'hell';
          const t2 = tpl ? this.pickTemplate(bias, tpl.id) : undefined;
          const p2 = genEnemy(this.rng, power + (nm ? 0.5 : 0.3) + (t2?.adj ?? 0), 'arena', this.diff, this.pool, { bias, noPower: true, template: t2, hpMul: Math.pow(CONFIG.tower.hpGrowth, Math.max(0, this.s.segment - (CONFIG.tower.hpFrom - 1))) * (nm ? 0.75 : CONFIG.tower.p2Hp) });
          for (const u of p2.loadout.board) {
            const q = Math.min(3, rollQual(this.rng, this.s.segment, 5) + (u.star - 1)) as Quality;
            u.star = 1;
            u.qual = q; u.affixes = rollAffixes(this.rng, q);
            if (press) u.affixes.push({ k: 'power', v: press });
          }
          p2.loadout.name = `第 ${this.floor} 层塔主·真身`;
          spec.loadout.phase2 = this.asPhase2(p2.loadout);
        }
      }
    }
    if (node !== 'arena') this.applyZoneRule(spec.loadout);
    return { loadout: spec.loadout, level: spec.level };
  }

  /** 高塔远征区规则：本区所有敌人都带这个技能 / 开战给你剧毒 */
  private applyZoneRule(lo: Loadout) {
    if (!this.s.tower) return;
    const z = zoneOf(this.floor);
    for (const x of [lo, ...(lo.phase2 ? [lo.phase2] : [])]) {
      if (z.rule && !(x.traits ?? []).includes(z.rule)) x.traits = [...(x.traits ?? []), z.rule];
    }
    if (z.miasma) lo.effects = [...lo.effects, { startEnemyPoison: z.miasma + Math.max(0, Math.floor((this.floor - 21) / 3)) }];
    // 每周塔战：整座塔都套上本周规则
    const wk = this.s.tower.weekly;
    if (wk?.rule) for (const x of [lo, ...(lo.phase2 ? [lo.phase2] : [])]) if (!(x.traits ?? []).includes(wk.rule)) x.traits = [...(x.traits ?? []), wk.rule];
    if (wk?.miasma) lo.effects = [...lo.effects, { startEnemyPoison: wk.miasma }];
  }

  /** 战斗结束后结算 */
  finishBattle(won: boolean) {
    const ph = this.s.phase;
    if (ph.kind !== 'battle') return;
    if (ph.node === 'duel') return this.finishDuel(won);
    this.s.stats.battles++;
    if (won) this.s.stats.wins++;
    else this.s.stats.losses++;
    this.s.loseStreak = won ? 0 : (this.s.loseStreak ?? 0) + 1;
    if (won) for (const u of [...this.s.board]) this.runTriggers(u, 'battleWin');
    const node = ph.node;
    const R = CONFIG.reward;
    const segBonus = Math.floor(this.s.segment * R.goldPerSegment);
    let gold = 0, exp = 0, trophy = false, confLost = false;
    let capture: string[] = [];
    let relics: string[] = [];
    let partial: { gold: number; pct: number } | undefined;
    if (node === 'boss') {
      if (won) {
        trophy = true; this.s.trophies++; this.s.bosses = (this.s.bosses ?? 0) + 1; this.s.bossLosses = 0;
        gold = R.arenaWinGold + segBonus + 3; exp = R.arenaWinExp + 2; relics = this.relicChoices(this.diff.relicChoices ?? 3, 1);
        for (const u of [...this.s.board]) this.runTriggers(u, 'arenaWin');
      } else { confLost = true; this.s.confidence--; gold = R.arenaLoseGold + segBonus; exp = R.arenaLoseExp; this.s.bossRetry = true; this.s.bossLosses = (this.s.bossLosses ?? 0) + 1; }
    } else if (node === 'arena' && this.isTower) {
      // 塔主：赢了上楼并三选一秘宝；输了扣信心，回到本层继续练
      this.s.arenas++;
      if (won) { trophy = true; this.s.trophies++; gold = R.arenaWinGold + segBonus; exp = R.arenaWinExp; relics = this.relicChoices(3, 1); for (const u of [...this.s.board]) this.runTriggers(u, 'arenaWin'); }
      else { confLost = true; this.s.confidence--; gold = R.arenaLoseGold; exp = R.arenaLoseExp; }
    } else if (node === 'arena') {
      this.s.arenas++;
      if (won) {
        trophy = true; this.s.trophies++; gold = R.arenaWinGold + segBonus; exp = R.arenaWinExp;
        if (ph.champion) this.s.championBeaten = true;
        for (const u of [...this.s.board]) this.runTriggers(u, 'arenaWin');
      }
      else { confLost = true; this.s.confidence--; gold = R.arenaLoseGold + segBonus; exp = R.arenaLoseExp; }
    } else if (node === 'elite') {
      if (won) { gold = R.eliteGold + segBonus; exp = R.eliteExp; relics = this.relicChoices(this.diff.relicChoices ?? 3, 1); capture = captureOptions(this.rng, ph.enemy, 3, this.pool); }
      else {
        // 新流程：同一支精英只扣一次信心（它会留在清单里等你再战）；再输只给野怪的金币，免得反复送输刷钱
        const again = this.eliteRematch;
        if (!again) { confLost = true; this.s.confidence--; }
        exp = 1; partial = this.partialGold((again ? R.wildGold : R.eliteGold) + segBonus); gold = partial.gold;
      }
    } else {
      if (won) { gold = R.wildGold + segBonus; exp = R.wildExp; capture = captureOptions(this.rng, ph.enemy, 3, this.pool); }
      else {
        // 新流程：野怪输了不扣信心（留在清单里，之后再打）
        if (!this.newFlow) { confLost = true; this.s.confidence--; }
        exp = 1; partial = this.partialGold(R.wildGold + segBonus); gold = partial.gold;
      }
    }
    if (this.newFlow) this.flowAfterBattle(node, won, ph.enemy, ph.enemyLevel, confLost);
    // 高塔：召唤候选每场换一批；精英 / 塔主输了给 1 盏引魂灯，赢精英有几率给；点亮的灯器涨经验
    let lampXp = 0;
    let lampUp = 0;
    if (this.isTower && !this.s.vs) {
      this.s.summonOffers = undefined;
      if (!won && node !== 'wild') this.gainLanterns(1);
      else if (won && node === 'elite' && this.rng.chance(CONFIG.workshop.eliteLantern)) this.gainLanterns(1);
      if (won && this.activeLamp) {
        const LC = CONFIG.lamp;
        lampXp = node === 'arena' ? LC.xpBoss : node === 'elite' ? LC.xpElite : LC.xpWild;
        lampUp = this.gainLampXp(lampXp);
      }
      // 每 5 层的塔主：送一盏新灯器挑
      if (won && node === 'arena' && this.floor % CONFIG.lamp.offerEvery === 0) this.offerLamps();
    }
    if (this.isTower) gold = Math.round(gold * (1 + CONFIG.tower.goldPerFloor * this.s.segment) * (node === 'arena' ? 1 : this.floorAlert.gold) * (this.s.floorElite ? 1.6 : 1));
    gold = Math.round(gold * this.diff.gold * (this.s.custom?.rules.goldMul ?? 1) * this.storyGoldMul * (this.s.goldMul ?? 1));
    // 血之契约：这几场金币翻倍（输了也算一场）
    if (this.s.pact) {
      gold *= 2;
      this.s.pact--;
    }
    this.s.nextFx = undefined; // 技能加成只对这一场有效
    this.s.evNext = undefined;
    this.s.gold += gold;
    const levelUps = this.gainExp(exp);
    // 爬塔：阵上伙伴获得经验（赢：野怪 1、精英 2、守层者 3；输也有 1 点）
    // 楼层越高经验越多
    const fl = Math.floor(this.s.segment / 2);
    const TX = CONFIG.tower;
    const unitXp = this.isTower ? (!won ? TX.xpLose + fl : node === 'arena' ? TX.xpBoss + fl * 2 : node === 'elite' ? TX.xpElite + fl : TX.xpWild + fl) : undefined;
    const unitUps = unitXp ? this.grantUnitXp(Math.round(unitXp * (1 + 0.2 * (this.s.tower?.talents.drill ?? 0)))) : undefined;
    // 高塔远征：器物掉落、星砂、伙伴熟练度
    let gearFound: Gear | undefined;
    let sand = 0;
    const tw = this.s.tower;
    if (tw && won) {
      const T = CONFIG.tower;
      const f = this.floor;
      const z = zoneOf(f);
      const boss = node === 'arena';
      const zb = boss && isZoneBoss(f);
      const trial = boss && tw.trialFloor === f && !tw.trialDone;
      const chance = zb || trial ? 1 : (boss ? T.gearBoss : node === 'elite' ? T.gearElite : T.gearWild) * (1 + 0.1 * (tw.talents.loot ?? 0));
      if (this.rng.chance(Math.min(1, chance))) {
        gearFound = rollGear(this.rng, f + tw.cycle * 20, { minQ: zb || trial ? 2 : node === 'elite' ? 1 : undefined, prefer: z.gear });
        (this.s.gearBag ??= []).push(gearFound);
        tw.found++;
      }
      if (boss) {
        sand = T.sandPerFloor + f * T.sandFloorMul + (zb ? T.sandZoneBoss : 0) + (trial ? T.sandTrial : 0);
        sand = Math.round(sand * (1 + 0.15 * (tw.talents.sand ?? 0)) * (1 + 0.5 * tw.cycle));
        tw.sand += sand;
        if (trial) tw.trialDone = true;
        for (const u of this.s.board) tw.mastery[u.defId] = (tw.mastery[u.defId] ?? 0) + 1;
      }
    }
    // 升华石：首领 / 擂台必得，精英一半几率
    let stones = 0;
    if (won && this.needStone) {
      if (node === 'boss' || node === 'arena') stones = 1;
      else if (node === 'elite' && this.rng.chance(STONE.eliteChance)) stones = 1;
      if (stones) this.gainStones(stones);
    }
    // 传说碎片：首领 / 擂台必得 1 片，精英有几率（困难起减半）
    let shard: string | undefined;
    if (won && this.newFlow) {
      const S = CONFIG.shard;
      const hard = ['hard', 'nightmare', 'hell'].includes(this.s.difficulty);
      if (node === 'boss' || node === 'arena' || (node === 'elite' && this.rng.chance(S.eliteChance * (hard ? S.hardEliteMul : 1)))) {
        shard = this.rollShard();
        if (shard) this.gainShard(shard);
      }
    }
    // 三选一技能卡：精英 / 首领 / 擂台胜利后（有技能商店的模式）
    this.s.skillPick = undefined;
    if (won && this.hasSkillShop && !this.s.vs && (node === 'elite' || node === 'boss' || node === 'arena')) {
      const offers = this.rollSkillPick();
      if (offers.length) this.s.skillPick = { offers, refresh: 1 };
    }
    this.s.phase = { kind: 'reward', node, won, gold, exp, capture, relics, trophy, confLost, levelUps, unitUps, unitXp, partialPct: partial?.pct, stones: stones || undefined, gear: gearFound, sand: sand || undefined, shard, lampXp: lampXp || undefined, lampUp: lampUp || undefined };
  }

  /** 正在打的是不是之前输过的那支精英（再输不扣信心） */
  get eliteRematch() {
    const i = this.s.rosterIdx;
    const f = this.newFlow && i !== undefined ? this.s.roster?.[i] : undefined;
    return f?.node === 'elite' && (f.lost ?? 0) > 0;
  }

  /** 新流程：清单记账、商店换货、特殊商人来去 */
  private flowAfterBattle(node: NodeType, won: boolean, enemy: Loadout, level: number, confLost: boolean) {
    const r = this.s.roster ?? [];
    const i = this.s.rosterIdx;
    if ((node === 'wild' || node === 'elite') && i !== undefined && r[i]) {
      if (won) r.splice(i, 1);
      else {
        r[i].enemy ??= JSON.parse(JSON.stringify(enemy));
        r[i].level ??= level;
        r[i].lost = (r[i].lost ?? 0) + 1;
      }
    }
    this.s.rosterIdx = undefined;
    this.s.store = undefined;
    this.s.summonOffers = undefined;
    // 引魂灯：关键战输了给 1 盏（卡关时召唤缺的伙伴；重打同一支精英再输不给），打赢精英有几率给
    if (this.newFlow && !won && confLost) this.gainLanterns(1);
    else if (this.newFlow && won && node === 'elite' && this.rng.chance(CONFIG.workshop.eliteLantern)) this.gainLanterns(1);
    // 特殊商人：只在打赢精英 / 擂台 / 首领之后才有机会来（第 1 段旅程不来，那时还买不起）；
    // 停留几场战斗，够你攒钱；难度越高越常来
    const m = this.s.merchant;
    if (m) {
      m.left = (m.left ?? 1) - 1;
      if (m.left <= 0) this.s.merchant = undefined;
    } else if (won && this.s.segment >= CONFIG.merchant.fromSegment && node !== 'wild') {
      const p = (this.diff.merchant ?? 0.15) * (node === 'elite' ? CONFIG.merchant.eliteMul : CONFIG.merchant.bossMul);
      if (this.rng.chance(p)) this.s.merchant = { items: this.genMerchant(), left: CONFIG.merchant.stay };
    }
  }

  gainExp(n: number): number {
    let ups = 0;
    this.s.exp += n;
    while (this.s.level < MAX_LEVEL && this.s.exp >= expToNext(this.s.level)) {
      this.s.exp -= expToNext(this.s.level);
      this.s.level++;
      ups++;
      // 每升一级可自选解锁 1 格；驯兽人 Lv5 额外 1 格
      if (this.s.cells.length + this.s.pendingUnlocks < 15) this.s.pendingUnlocks++;
      if (this.s.level === 5 && this.hero.extraCellAt5 && this.s.cells.length + this.s.pendingUnlocks < 15) this.s.pendingUnlocks++;
    }
    if (this.s.level >= MAX_LEVEL) this.s.exp = 0;
    return ups;
  }

  // ───────── 奖励 ─────────
  takeCapture(defId: string): boolean {
    const ph = this.s.phase;
    if (ph.kind !== 'reward' || !ph.capture.includes(defId)) return false;
    const q = this.isTower ? rollQual(this.rng, this.s.segment) : undefined;
    if (!this.acquire(defId, 1, q === undefined ? undefined : { qual: q, affixes: rollAffixes(this.rng, q) })) return false;
    ph.capture = [];
    return true;
  }

  /** 俘获伙伴的卖价（不带走，直接换金币） */
  captureSellPrice(defId: string): number {
    return sellPrice({ uid: 0, defId, star: 1 });
  }

  /** 不带走，直接把俘获的伙伴卖成金币（三选一，选了就结束俘获） */
  sellCapture(defId: string): number {
    const ph = this.s.phase;
    if (ph.kind !== 'reward' || !ph.capture.includes(defId)) return 0;
    const g = this.captureSellPrice(defId);
    this.s.gold += g;
    ph.capture = [];
    return g;
  }

  takeRelic(id: string): 'ok' | 'full' | 'bad' {
    const ph = this.s.phase;
    const list = ph.kind === 'reward' ? ph.relics : ph.kind === 'treasure' ? ph.relics : null;
    if (!list || !list.includes(id)) return 'bad';
    const r = this.addRelic(id);
    if (r === 'full') {
      this.s.pendingRelic = id;
      return 'full';
    }
    if (r === 'max') return 'bad';
    list.length = 0;
    return 'ok';
  }

  /** 秘宝栏已满时，用 pendingRelic 替换 index 位置的秘宝 */
  replaceRelic(index: number) {
    const id = this.s.pendingRelic;
    if (!id || !this.relicReplaceable(id).includes(index)) return;
    this.s.relics[index] = id;
    this.s.pendingRelic = undefined;
    const ph = this.s.phase;
    if (ph.kind === 'reward' || ph.kind === 'treasure') ph.relics.length = 0;
    if (ph.kind === 'shop') {
      const it = ph.items.find((x) => x.type === 'relic' && x.id === id && !x.sold);
      if (it) { it.sold = true; this.s.gold -= this.priceOf(it); }
    }
  }

  cancelRelic() {
    this.s.pendingRelic = undefined;
  }

  relicChoices(n: number, bonus = 0, maxTier = 3): string[] {
    // 已有的秘宝也可能再出现（拿到就升级），满级的不再出现；按进度决定普通 / 稀有 / 传说的比例
    const pool = RELICS.filter((r) => r.tier <= maxTier && (!this.s.relics.includes(r.id) || this.relicLevel(r.id) < 3));
    const odds = RELIC_TIER_ODDS[Math.min(RELIC_TIER_ODDS.length - 1, this.relicStage + bonus)];
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const left = pool.filter((r) => !out.includes(r.id));
      if (!left.length) break;
      const tw = [0, ...odds].map((w, t) => (left.some((r) => r.tier === t) ? w : 0));
      const t = this.rng.weighted([1, 2, 3], (x) => tw[x]) ?? 1;
      const tierPool = left.filter((r) => r.tier === t);
      out.push(this.rng.pick(tierPool.length ? tierPool : left).id);
    }
    return out;
  }

  /** 秘宝出现等级的进度档（0~4）：故事按章节、经典按段、爬塔按层 */
  /** 商店 / 旅行商人能卖的最高秘宝品级：前期只有普通，中后期加稀有，永远不卖传说 */
  get shopRelicTier(): 1 | 2 {
    return this.relicStage >= 2 ? 2 : 1;
  }
  /** 可以用精炼升级的秘宝（传说秘宝不能精炼，只能再次获得升级） */
  get refinable(): string[] {
    return this.s.relics.filter((r) => this.relicLevel(r) < 3 && RELIC_MAP[r]?.tier < 3);
  }

  get relicStage() {
    if (this.isTower) return Math.min(4, Math.floor(this.s.segment / 8));
    if (this.isStory) return Math.min(4, Math.floor(this.s.segment / SEGMENTS_PER_CHAPTER));
    return Math.min(4, Math.floor(this.s.segment * 0.7));
  }

  // ───────── 商店 ─────────
  genShop(): ShopItem[] {
    const lvl = this.s.level;
    const w = (t: number) => (t === 1 ? 5 : t === 2 ? Math.min(4, lvl * 0.6) : Math.max(0, (lvl - 4) * 0.4));
    const items: ShopItem[] = [];
    const S = CONFIG.shop;
    // 招募令：接下来几次商店只出某个种族
    const rc = this.s.recruit;
    const pool = rc && rc.left > 0 ? this.pool.filter((p) => p.race === rc.race) : this.pool;
    if (rc && rc.left > 0) rc.left--;
    // 已有的 ★1 伙伴（还差 1~2 个凑三连）
    // 已有的伙伴更容易再刷到（方便凑合成），但史诗（T3 核心卡）不享受这个加成，避免核心卡太容易成型
    const owned = [...new Set(this.allUnits().filter((u) => u.star < 3).map((u) => u.defId))].filter((id) => pool.some((p) => p.id === id) && partnerDef(id).tier < 3);
    // 爬塔：阵上已有 2 个以上的种族更容易刷到（凑联动），商店多 1 个伙伴
    const boardRaces = new Map<string, number>();
    if (this.isTower) for (const u of this.s.board) { const r = partnerDef(u.defId).race; boardRaces.set(r, (boardRaces.get(r) ?? 0) + 1); }
    const raceW = (p: PartnerDef) => ((boardRaces.get(p.race) ?? 0) >= 2 ? CONFIG.tower.boardRaceWeight : 1);
    for (let i = 0; i < CONFIG.shopPartners + (this.isTower ? 1 : 0); i++) {
      // 主角绑定的种族在商店里更常见（×1.6）
      const hr = this.hero.race;
      // 种族越多卡池越大，主角种族的加成也越大（3 族 ×1.6，全种族 ×2.2）
      const hrMul = 1.6 + Math.max(0, this.s.races.length - 3) * 0.3;
      // 保底：很久没在商店出现的伙伴权重逐渐变大（每次刷新没出现 +15%，最多 ×3），多刷几次每张卡都能见到
      const seen = (this.s.shopSeen ??= {});
      const nRoll = this.s.shopRolls ?? 0;
      const pity = (p: PartnerDef) => Math.min(CONFIG.shopPityMax, 1 + CONFIG.shopPity * (nRoll - (seen[p.id] ?? 0)));
      const d = owned.length && this.rng.chance(CONFIG.shopOwnedChance) ? partnerDef(this.rng.pick(owned)) : this.rng.weighted(pool.length ? pool : this.pool, (p) => w(p.tier) * (hr && p.race === hr ? hrMul : 1) * raceW(p) * pity(p));
      seen[d.id] = nRoll;
      // 推进到后期，商店有几率直接出售 ★2 / ★3
      let star: Star = 1;
      if (this.s.segment >= S.star3FromSegment && this.rng.chance(S.star3Chance)) star = 3;
      else if (this.s.segment >= S.star2FromSegment && this.rng.chance(S.star2Chance)) star = 2;
      if (this.isTower) star = 1;
      if (this.isTower) {
        // 爬塔：同一个伙伴随机品质和词条，楼层越高好品质越多；价格看品质并随楼层上涨
        const q = rollQual(this.rng, this.s.segment);
        items.push({ type: 'partner', id: d.id, star, qual: q, affixes: rollAffixes(this.rng, q), price: Math.round(starPrice(d, star) * QUALITY_PRICE[q] * this.towerInflation) });
      } else items.push({ type: 'partner', id: d.id, star, price: starPrice(d, star) });
    }
    this.s.shopRolls = (this.s.shopRolls ?? 0) + 1;
    // 最后一格轮换：秘宝 / 附魔 / 道具 / 生命药剂（附魔不要太常见；经验只在常驻的「修行」里买，避免两个效果一样的书）
    const roll = this.rng.next();
    // 商店只卖普通秘宝，中后期才有稀有；传说秘宝只能从宝箱、精英、首领拿
    const relic = this.relicChoices(1, 0, this.shopRelicTier)[0];
    if (roll < 0.3 && relic) items.push({ type: 'relic', id: relic, price: CONFIG.relicPrice[RELIC_MAP[relic].tier] });
    // 故事 / 经典：附魔和生命药剂搬到了常驻的灯火工坊，商店不再卖
    else if (roll < 0.44 && !this.newFlow) items.push({ type: 'mystery', id: 'mystery', price: ENCHANT_CFG.mysteryPrice });
    else if (roll < 0.8 || this.newFlow) items.push(this.itemItem());
    else items.push(this.potionItem());
    // 升华石：每章第一家商店必有一块，之后 25% 几率
    if (this.needStone) {
      const ch = this.isStory ? Math.floor(this.s.segment / SEGMENTS_PER_CHAPTER) : this.s.segment;
      if (this.s.stoneShopCh !== ch || this.rng.chance(STONE.shopChance)) {
        this.s.stoneShopCh = ch;
        items.push({ type: 'stone', id: 'stone', price: STONE.price });
      }
    }
    // 长期花钱的地方（每家商店都有，可以反复买，越买越贵）：修行（主角经验）
    const E = CONFIG.economy;
    items.push({ type: 'exp', id: 'exp_service', price: E.trainBase + E.trainPerLevel * this.s.level, repeat: true });
    // 秘宝精炼：不是每家都有（35%），每家只卖一次，只能精炼普通 / 稀有秘宝，整局越买越贵
    if (this.refinable.length && this.rng.chance(0.35)) items.push({ type: 'item', id: 'refine', price: E.refinePrice + E.refineStep * (this.s.refineBought ?? 0) });
    // 伙伴随旅程推进涨价（爬塔有自己的楼层涨价）
    if (!this.isTower) {
      const grow = 1 + Math.min(E.priceGrowthMax, this.s.segment * E.priceGrowth);
      for (const it of items) if (it.type === 'partner') it.price = Math.max(1, Math.round(it.price * grow));
    }
    if (this.isTower) for (const it of items) if (it.type !== 'partner') it.price = Math.round(it.price * this.towerInflation);
    return items;
  }

  /** 特殊商人：传说伙伴（只能在这里买）、史诗伙伴、稀有 / 传说秘宝、秘宝精炼、升华石 */
  genMerchant(): ShopItem[] {
    const M = CONFIG.merchant;
    const items: ShopItem[] = [];
    const races = new Set(this.s.races);
    const owned = new Set(this.allUnits().map((u) => u.defId));
    // 传说只卖碎片（3 片同名在灯火工坊合成）：1~2 片，偏向主角绑定种族
    const S = CONFIG.shard;
    const price = Math.round(S.price + S.perSeg * (this.isStory ? this.s.segment * 0.6 : this.s.segment));
    const picks = new Set<string>();
    for (let i = 0; i < S.merchantMax; i++) { const id = this.rollShard(); if (id) picks.add(id); }
    for (const id of picks) items.push({ type: 'shard', id, price, rare: true });
    const epicPool = this.pool.filter((p) => p.tier >= 2);
    if (epicPool.length) {
      const d = this.rng.pick(epicPool);
      items.push({ type: 'partner', id: d.id, star: 3, price: Math.round(starPrice(d, 3) * M.epicMul) });
    }
    const r2 = this.relicChoices(1, 2, 2)[0];
    if (r2) items.push({ type: 'relic', id: r2, price: Math.round(CONFIG.relicPrice[RELIC_MAP[r2].tier] * M.relicMul) });
    const r3 = RELICS.filter((r) => r.tier === 3 && r.id !== r2 && (!this.s.relics.includes(r.id) || this.relicLevel(r.id) < 3));
    if (r3.length) { const r = this.rng.pick(r3); items.push({ type: 'relic', id: r.id, price: Math.round(CONFIG.relicPrice[3] * M.relic3Mul), rare: true }); }
    const E = CONFIG.economy;
    if (this.refinable.length) items.push({ type: 'item', id: 'refine', price: E.refinePrice + E.refineStep * (this.s.refineBought ?? 0) });
    if (this.needStone) items.push({ type: 'stone', id: 'stone', price: STONE.price });
    if (this.newFlow && (this.s.lanterns ?? 0) < CONFIG.workshop.lanternMax) items.push({ type: 'lantern', id: 'lantern', price: CONFIG.workshop.lanternPrice });
    return items;
  }

  /** 附魔工坊：随机附魔（可以反复买，不满意再随机一次，越买越贵）+ 精良随机附魔（至少中档）+ 生命药剂 */
  genEnchanter(): ShopItem[] {
    const items: ShopItem[] = [];
    // 只有一种"附魔"：随机效果、随机品质，不满意可以再买一次重随（次数按难度限制）
    items.push({ type: 'mystery', id: 'mystery', price: ENCHANT_CFG.mysteryPrice, repeat: true });
    items.push(this.potionItem());
    return items;
  }

  rollEnchantLv(w: Record<EnchantLv, number>): EnchantLv {
    return this.rng.weighted([1, 2, 3] as EnchantLv[], (l) => w[l]);
  }

  private enchantItem(lv: EnchantLv, kind?: EnchantKind): ShopItem {
    return { type: 'enchant', id: kind ?? this.rng.pick(ENCHANT_KINDS), lv, price: ENCHANT_CFG.price[lv] };
  }

  private itemItem(): ShopItem {
    // 灯火对决没有路线：不出只能在路线上用的道具
    const pool = Object.values(ITEM_MAP).filter((x) => !(this.s.vs?.kind === 'arena' && x.where === 'map') && x.id !== 'refine' && ((x.id !== 'reforge' && x.id !== 'inherit') || this.isTower));
    const d = this.rng.pick(pool);
    return { type: 'item', id: d.id, price: d.price };
  }

  // ───────── 背包道具 ─────────
  /** 能不能在当前位置用（不能用时返回原因） */
  itemBlock(id: ItemId): string | null {
    const d = itemDef(id);
    const k = this.s.phase.kind;
    if (k === 'battle' || k === 'over' || k === 'story') return '现在不能用';
    if (isGmItem(id)) {
      const g = GM_ITEMS[id];
      if (!g) return '这件道具的数据丢失了';
      if (g.fx.refresh && k !== 'shop') return '只能在商店里使用';
      if (g.target === 'unit' && !this.allUnits().some((u) => partnerDef(u.defId).actions.length)) return '没有可以强化的伙伴';
      return null;
    }
    if (d.where === 'map' && k !== 'map') return '只能在路线上使用';
    if (d.where === 'shop' && k !== 'shop') return '只能在商店里使用';
    if (id === 'smoke' && this.s.skipNext) return '已经准备好一颗烟雾弹了';
    if (id === 'scout' && (this.s.step >= this.steps && !this.s.detour)) return '前方是擂台 / 首领，没有别的路可选';
    if (id === 'refine' && !this.refinable.length) return '没有可以精炼的秘宝（传说秘宝不能精炼）';
    if (id === 'whet' && !this.allUnits().some((u) => partnerDef(u.defId).actions.length)) return '没有可以强化的伙伴';
    return null;
  }

  /** 使用背包第 index 个道具；需要目标的道具传 target（伙伴 uid 或秘宝 id）。返回提示文字，失败返回 null */
  /** 道具卖价：商店价格的一半（向下取整，至少 1） */
  itemSellPrice(id: ItemId): number {
    return Math.max(1, Math.floor(itemDef(id).price / 2));
  }

  /** 出售背包里的道具（用不上的道具也能换点金币） */
  sellItem(index: number): number {
    const id = this.s.items?.[index];
    if (!id) return 0;
    const gold = this.itemSellPrice(id);
    this.s.items = this.s.items!.filter((_, i) => i !== index);
    this.s.gold += gold;
    return gold;
  }

  useItem(index: number, target?: number | string, target2?: number): string | null {
    const id = this.s.items?.[index];
    if (!id || this.itemBlock(id)) return null;
    let msg = '';
    if (isGmItem(id)) {
      const m = this.useGmItem(GM_ITEMS[id], target);
      if (m === null) return null;
      this.s.items!.splice(index, 1);
      return m;
    }
    switch (id) {
      case 'whet': {
        const f = typeof target === 'number' ? this.findUnit(target) : null;
        const a = f ? partnerDef(f.unit.defId).actions[0] : undefined;
        if (!f || !a) return null;
        const add = Math.max(3, Math.round(scaleAction(a, f.unit.star).value * 0.15)); // 当前品质数值的 15%（至少 +3）
        (f.unit.perm ??= {})[a.kind as Stat] = (f.unit.perm[a.kind as Stat] ?? 0) + add;
        msg = `${partnerDef(f.unit.defId).name}的主效果永久 +${add}`;
        break;
      }
      case 'armor_scroll':
        this.s.nextFx = { ...(this.s.nextFx ?? {}), startShield: (this.s.nextFx?.startShield ?? 0) + 60 };
        msg = '下一场战斗开局获得 60 点护甲';
        break;
      case 'smoke':
        this.s.skipNext = true;
        msg = '下一场野怪 / 精英战斗会被跳过';
        break;
      case 'recruit': {
        const ph = this.s.phase;
        if (ph.kind !== 'shop') return null;
        const cnt: Partial<Record<Race, number>> = {};
        for (const u of this.s.board) { const r = partnerDef(u.defId).race; cnt[r] = (cnt[r] ?? 0) + 1; }
        const race = (Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] ?? this.rng.pick(this.s.races)) as Race;
        const pool = this.pool.filter((p) => p.race === race);
        if (!pool.length) return null;
        ph.items = ph.items.map((it) => (it.type === 'partner' && !it.sold ? (() => { const d = this.rng.pick(pool); return { type: 'partner' as const, id: d.id, star: 1 as Star, price: starPrice(d, 1) }; })() : it));
        this.s.recruit = { race, left: 3 }; // 之后 3 次商店也只出这个种族
        msg = `接下来 4 次商店都是这个种族。商人拿出了一批${race === 'beast' ? '野兽' : race === 'dragon' ? '龙族' : race === 'mech' ? '机械' : race === 'plant' ? '植物' : race === 'spirit' ? '灵族' : ''}伙伴`;
        break;
      }
      case 'refine': {
        const rid = typeof target === 'string' ? target : '';
        if (!this.refinable.includes(rid)) return null;
        (this.s.relicLv ??= {})[rid] = this.relicLevel(rid) + 1;
        this.s.refineBought = (this.s.refineBought ?? 0) + 1;
        msg = `${RELIC_MAP[rid].name}升到 Lv${this.relicLevel(rid)}`;
        break;
      }
      case 'inherit': {
        const from = typeof target === 'number' ? this.findUnit(target) : null;
        const to = target2 !== undefined ? this.findUnit(target2) : null;
        if (!from || !to || from.unit.uid === to.unit.uid) return null;
        const a = from.unit, b = to.unit;
        if ((a.lv ?? 1) <= 1 && !(a.xp ?? 0) && !a.perm) return null;
        // 接收方取两者中较高的等级 / 经验，永久成长叠加
        if ((a.lv ?? 1) > (b.lv ?? 1) || ((a.lv ?? 1) === (b.lv ?? 1) && (a.xp ?? 0) > (b.xp ?? 0))) { b.lv = a.lv; b.xp = a.xp; }
        if (a.perm) for (const [k, v] of Object.entries(a.perm)) (b.perm ??= {})[k as Stat] = (b.perm?.[k as Stat] ?? 0) + (v as number);
        a.lv = 1; a.xp = 0; a.perm = undefined;
        msg = `${partnerDef(b.defId).name}继承了${partnerDef(a.defId).name}的培养（Lv${b.lv ?? 1}）`;
        break;
      }
      case 'reforge': {
        const f = typeof target === 'number' ? this.findUnit(target) : null;
        if (!f || !(f.unit.qual ?? 0) || !f.unit.affixes?.length) return null;
        const q = f.unit.qual as Quality;
        f.unit.affixes = f.unit.affixes.map((x) => ({ k: x.k, v: Math.round(rollAffixValue(this.rng, x.k, q) * (1 + 0.15 * (f.unit.star - 1))) }));
        msg = `${partnerDef(f.unit.defId).name}的词条数值重新随机了`;
        break;
      }
      case 'scout':
        this.genOptions();
        msg = '找到了另外几条路';
        break;
    }
    this.s.items!.splice(index, 1);
    return msg;
  }

  /** 灯灵定制道具：按效果逐条生效 */
  private useGmItem(d: GmItemDef | undefined, target?: number | string): string | null {
    if (!d) return null;
    const f = d.fx, out: string[] = [];
    if (f.boostPct) {
      const u = typeof target === 'number' ? this.findUnit(target)?.unit : undefined;
      const a = u ? partnerDef(u.defId).actions[0] : undefined;
      if (!u || !a) return null;
      const add = Math.max(2, Math.round(scaleAction(a, u.star).value * f.boostPct / 100));
      (u.perm ??= {})[a.kind as Stat] = (u.perm[a.kind as Stat] ?? 0) + add;
      out.push(`${partnerDef(u.defId).name}主效果永久 +${add}`);
    }
    if (f.gold) { this.s.gold += f.gold; out.push(`金币 +${f.gold}`); }
    if (f.maxHp) { this.s.bonusHp = (this.s.bonusHp ?? 0) + f.maxHp; out.push(`最大生命 +${f.maxHp}`); }
    if (f.shield || f.enemyBurn || f.enemyPoison) {
      const n = { ...(this.s.nextFx ?? {}) };
      if (f.shield) n.startShield = (n.startShield ?? 0) + f.shield;
      if (f.enemyBurn) n.startEnemyBurn = (n.startEnemyBurn ?? 0) + f.enemyBurn;
      if (f.enemyPoison) n.startEnemyPoison = (n.startEnemyPoison ?? 0) + f.enemyPoison;
      this.s.nextFx = n;
      out.push('下一场战斗：' + [f.shield && `开局护甲 ${f.shield}`, f.enemyBurn && `敌人燃烧 ${f.enemyBurn}`, f.enemyPoison && `敌人剧毒 ${f.enemyPoison}`].filter(Boolean).join('、'));
    }
    if (f.exp) { this.gainExp(f.exp); out.push(`经验 +${f.exp}`); }
    if (f.refresh) { this.s.freeRefresh = (this.s.freeRefresh ?? 0) + f.refresh; out.push(`免费刷新 ${f.refresh} 次`); }
    if (f.lives) { const before = this.s.confidence; this.s.confidence = Math.min(this.maxConf, this.s.confidence + f.lives); out.push(`信心 +${this.s.confidence - before}`); }
    return `${d.name}：${out.join('，') || '什么也没发生'}`;
  }

  private potionItem(): ShopItem {
    return { type: 'potion', id: 'potion', price: CONFIG.potionPrice + (this.s.potions ?? 0) * CONFIG.potionStep };
  }

  /** 把一个附魔放到"待施加"（点伙伴施加） */
  /** 获得一个待施加的附魔（附魔不再分大小：统一区间，强弱看随机品质） */
  grantEnchant(kind: EnchantKind, _lv?: EnchantLv) {
    this.s.pendingEnchant = kind;
    this.s.pendingEnchantLv = 2;
  }

  refreshCost(): number {
    const ph = this.s.phase;
    if (ph.kind !== 'shop' || (this.s.freeRefresh ?? 0) > 0) return 0;
    // 常驻商店每场战斗都换货，所以刷新没有免费的第一次
    return (ph.refreshes + (ph.variant === 'store' ? 1 : 0)) * CONFIG.refreshStep;
  }

  /** 商品实际价格（含主角技能折扣） */
  priceOf(it: ShopItem): number {
    const off = (this.s.shopDiscount ?? 0) + (this.s.blessDiscount ?? 0);
    return off ? Math.max(1, Math.round((it.price * (100 - off)) / 100)) : it.price;
  }

  // ───────── 主角技能 ─────────
  get skill() {
    return this.hero.skill;
  }

  /** 现在能不能用技能；不能时返回原因 */
  skillBlock(): string | null {
    const sk = this.skill;
    const ph = this.s.phase.kind;
    if (sk.where === 'battle') return '这是战斗技能：战斗中点主角旁边的技能按钮施放';
    if (this.s.skillCd > 0) return `冷却中，还要 ${this.s.skillCd} 步`;
    if (sk.where === 'shop' && ph !== 'shop') return '只能在商店里使用';
    if (ph !== 'map' && ph !== 'shop' && ph !== 'event' && ph !== 'training' && ph !== 'treasure' && ph !== 'reward') return '现在不能使用';
    if (sk.reroll && ph !== 'map' && ph !== 'shop') return '只能在路线上或商店里使用';
    if (sk.nextBattle && this.s.nextFx) return '下一场战斗的加成已经准备好了';
    return null;
  }

  /** 使用主角技能，返回提示文字 */
  useSkill(): string {
    const block = this.skillBlock();
    if (block) return block;
    const sk = this.skill;
    const lv5 = this.s.level >= 5;
    let msg = '';
    if (sk.nextBattle) {
      this.s.nextFx = { ...(lv5 && sk.nextBattleLv5 ? sk.nextBattleLv5 : sk.nextBattle) };
      msg = `${sk.name}：下一场战斗生效`;
    }
    if (sk.shopDiscount) {
      this.s.shopDiscount = lv5 && sk.shopDiscountLv5 ? sk.shopDiscountLv5 : sk.shopDiscount;
      if (sk.sellFull || (lv5 && sk.sellFullLv5)) this.s.sellFull = true;
      msg = `${sk.name}：本次商店 ${(100 - this.s.shopDiscount) / 10} 折`;
    }
    if (sk.reroll) {
      if (this.s.phase.kind === 'map') {
        if (this.s.step >= this.steps) return '擂台和首领无法跳过';
        this.genOptions();
        msg = `${sk.name}：路线选项已重新随机`;
      } else {
        this.s.freeRefresh = lv5 && sk.freeRefreshLv5 ? sk.freeRefreshLv5 : sk.freeRefresh ?? 3;
        msg = `${sk.name}：获得 ${this.s.freeRefresh} 次免费刷新`;
      }
    }
    this.s.skillCd = Math.max(2, sk.cd - (this.s.skillCdCut ?? 0));
    return msg;
  }

  refreshShop(): boolean {
    const ph = this.s.phase;
    if (ph.kind !== 'shop') return false;
    const cost = this.refreshCost();
    if (this.s.gold < cost) return false;
    if ((this.s.freeRefresh ?? 0) > 0) this.s.freeRefresh!--;
    this.s.gold -= cost;
    ph.refreshes++;
    ph.items = ph.variant === 'enchanter' ? this.genEnchanter() : this.genShop();
    return true;
  }

  /** 本次商店还能买几个附魔（按难度限购） */
  enchantBuysLeft(): number {
    const ph = this.s.phase;
    return ph.kind === 'shop' ? Math.max(0, this.diff.enchantBuys + (this.s.bonusEnchantBuys ?? 0) - (ph.enchBought ?? 0)) : 0;
  }

  /** 本局还能喝几瓶药剂 */
  potionsLeft(): number {
    return Math.max(0, this.diff.potions - (this.s.potions ?? 0));
  }

  buy(index: number): 'ok' | 'gold' | 'full' | 'relicFull' | 'bad' | 'limit' | 'pending' {
    const ph = this.s.phase;
    if (ph.kind !== 'shop') return 'bad';
    const it = ph.items[index];
    if (!it || it.sold) return 'bad';
    const price = this.priceOf(it);
    if (this.s.gold < price) return 'gold';
    if ((it.type === 'enchant' || it.type === 'mystery') && this.s.pendingEnchant) return 'pending';
    if ((it.type === 'enchant' || it.type === 'mystery') && this.enchantBuysLeft() <= 0) return 'limit';
    if (it.type === 'potion' && this.potionsLeft() <= 0) return 'limit';
    switch (it.type) {
      case 'partner':
        if (!this.acquire(it.id, it.star ?? 1, it.qual === undefined ? undefined : { qual: it.qual, affixes: it.affixes ?? [] })) return 'full';
        break;
      case 'relic': {
        const r = this.addRelic(it.id);
        if (r === 'full') {
          this.s.pendingRelic = it.id;
          return 'relicFull';
        }
        if (r === 'max') return 'bad';
        break;
      }
      case 'item':
        if ((this.s.items ?? []).length >= BAG_SIZE) return 'full';
        (this.s.items ??= []).push(it.id as ItemId);
        break;
      case 'enchant':
        this.grantEnchant(it.id as EnchantKind, it.lv ?? 3);
        ph.enchBought = (ph.enchBought ?? 0) + 1;
        break;
      case 'mystery':
        this.grantEnchant(this.rng.pick(ENCHANT_KINDS));
        ph.enchBought = (ph.enchBought ?? 0) + 1;
        break;
      case 'potion':
        this.s.bonusHp = (this.s.bonusHp ?? 0) + CONFIG.potionHp;
        this.s.potions = (this.s.potions ?? 0) + 1;
        break;
      case 'exp':
        this.gainExp(CONFIG.expItemAmount);
        break;
      case 'stone':
        this.gainStones(1);
        break;
      case 'shard':
        this.gainShard(it.id);
        break;
      case 'lantern':
        if ((this.s.lanterns ?? 0) >= CONFIG.workshop.lanternMax) return 'full';
        this.gainLanterns(1);
        break;
    }
    this.s.gold -= price;
    // 工坊的随机附魔可以反复买（每次 +2 金）
    if (it.repeat) it.price += it.id === 'exp_service' ? CONFIG.economy.trainStep : it.id === 'refine' ? CONFIG.economy.refineStep : 2;
    else it.sold = true;
    return 'ok';
  }

  // ───────── 伙伴管理 ─────────
  allUnits(): Placed[] {
    return [...this.s.board, ...this.s.bench];
  }

  findUnit(uid: number): { unit: Placed; where: Where } | null {
    const b = this.s.board.find((u) => u.uid === uid);
    if (b) return { unit: b, where: 'board' };
    const c = this.s.bench.find((u) => u.uid === uid);
    if (c) return { unit: c, where: 'bench' };
    return null;
  }

  gridOf(where: Where): Placed[] {
    return where === 'board' ? this.s.board : this.s.bench;
  }

  unlockedOf(where: Where): Set<number> {
    return where === 'board' ? this.unlocked : BENCH_CELLS;
  }

  /** 仓库从左上角开始按行找空位 */
  benchSpot(defId: string): [number, number] | null {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if (canPlace(this.s.bench, BENCH_CELLS, defId, r, c)) return [r, c];
    return null;
  }

  /** 仓库已占用格数 */
  benchUsed(): number {
    return this.s.bench.reduce((n, u) => n + cellsAt(partnerDef(u.defId), 0, 0).length, 0);
  }

  /** 获得一个 ★1 伙伴：自动合成，优先上阵，否则进仓库。都放不下返回 false */
  acquire(defId: string, star: Star = 1, extra?: { qual: Quality; affixes: Affix[] }): boolean {
    const u: Unit = { uid: this.s.nextUid++, defId, star, ...(extra ? { qual: extra.qual, affixes: extra.affixes.map((a) => ({ ...a })) } : this.isTower ? { qual: 0, affixes: [] } : {}) };
    if (this.isTower) {
      // 爬塔没有星级：带星的（奖励等）换算成品质；同名 + 同品质 2 个合成，品质升一档
      if (u.star > 1) {
        for (let i = 1; i < u.star; i++) this.qualUp(u);
        u.star = 1;
      }
      // 新伙伴按队伍水平入队：阵上平均等级 -3（换伙伴不用从 1 级练起）
      if (!u.lv || u.lv <= 1) {
        const b = this.s.board;
        const avg = b.length ? b.reduce((n, x) => n + (x.lv ?? 1), 0) / b.length : 1;
        const start = Math.max(1, Math.min(unitMaxLv(), Math.floor(avg) - CONFIG.tower.joinLvBehind));
        if (start > 1) { u.lv = start; u.xp = 0; }
      }
      const twin = this.towerTwin(u);
      if (twin) {
        this.mergeTower(u, twin);
        return true;
      }
    } else {
      // 普通模式：同名同星 2 个合成升一星
      const same = this.allUnits().filter((x) => x.defId === defId && x.star === star);
      if (star < 3 && same.length >= MERGE_NEED[star] - 1 && !(star === 2 && this.needStone)) {
        this.mergeInto(u, same);
        return true;
      }
    }
    const spot = findSpot(this.s.board, this.unlocked, defId);
    if (spot) {
      const p = { ...u, r: spot[0], c: spot[1] };
      this.s.board.push(p);
      this.runTriggers(p, 'buy');
      return true;
    }
    const bs = this.benchSpot(defId);
    if (bs) {
      const p = { ...u, r: bs[0], c: bs[1] };
      this.s.bench.push(p);
      this.runTriggers(p, 'buy');
      return true;
    }
    this.s.nextUid--;
    return false;
  }

  /**
   * 战斗外触发（买下 / 出售 / 升星 / 赢擂台）：效果为永久成长或金币。
   * 目标按伙伴当前所在位置（阵上 / 仓库）计算邻接。
   */
  runTriggers(u: Placed, on: TriggerOn) {
    const def = partnerDef(u.defId);
    // 磨刀成长：阵上的铁匠学徒每赢一场 +per（按星级封顶）
    if (on === 'battleWin' && def.forge && this.s.board.some((x) => x.uid === u.uid)) u.forge = Math.min(def.forge.cap[Math.min(2, Math.max(u.star - 1, u.qual ?? 0))] ?? def.forge.cap[0], (u.forge ?? 0) + def.forge.per);
    // 自制卡成长：每赢一场升 1 级
    if (on === 'battleWin' && def.levelUp && this.s.board.some((x) => x.uid === u.uid)) u.forge = Math.min(def.levelUp.max, (u.forge ?? 0) + 1);
    const where = this.s.board.some((x) => x.uid === u.uid) ? this.s.board : this.s.bench;
    for (const raw of def.triggers ?? []) {
      if (raw.on !== on) continue;
      const tr = scaleTrigger(raw, u.star);
      if (tr.gold) this.s.gold += tr.gold;
      if (!tr.buffs?.length) continue;
      const adj = buildAdjacency(where.some((x) => x.uid === u.uid) ? where : [...where, u]).get(u.uid);
      for (const b of tr.buffs) {
        let targets: Placed[] = [];
        if (b.target === 'self') targets = [u];
        else if (b.target === 'allAllies') targets = this.s.board.filter((x) => x.uid !== u.uid);
        else if (adj) {
          const ids = b.target === 'up-down' ? [...adj.up, ...adj.down] : b.target === 'left-right' ? [...adj.left, ...adj.right] : b.target === 'row' ? adj.row : b.target === 'col' ? adj.col : adj.adjacent;
          targets = where.filter((x) => ids.includes(x.uid));
        }
        if (b.raceFilter) targets = targets.filter((x) => partnerDef(x.defId).race === b.raceFilter);
        if (b.kindFilter) targets = targets.filter((x) => partnerDef(x.defId).actions.some((a) => a.kind === b.kindFilter));
        for (const t of targets) {
          t.perm ??= {};
          t.perm[b.stat] = Math.round(((t.perm[b.stat] ?? 0) + b.amount) * 10) / 10;
        }
      }
    }
  }

  /** 合并永久成长：被合成掉的伙伴的成长加到保留者身上 */
  private absorbPerm(keep: Unit, gone: Unit) {
    if (gone.tr) { keep.tr ??= {}; for (const [k, v] of Object.entries(gone.tr)) (keep.tr as Record<string, number>)[k] = Math.max((keep.tr as Record<string, number>)[k] ?? 0, v as number); }
    if (gone.forge) keep.forge = Math.max(keep.forge ?? 0, gone.forge);
    if (!gone.perm) return;
    keep.perm ??= {};
    for (const [k, v] of Object.entries(gone.perm)) keep.perm[k as Stat] = (keep.perm[k as Stat] ?? 0) + (v as number);
  }

  /** 附魔槽数：普通模式 = 星级，爬塔按品质 */
  slotsOf(u: Unit): Star {
    return this.isTower ? towerSlots(u) : u.star;
  }

  /** 爬塔：能和 u 合成的同名同品质伙伴 */
  towerTwin(u: Unit): Placed | undefined {
    return this.allUnits().find((x) => x.uid !== u.uid && x.defId === u.defId && (x.qual ?? 0) === (u.qual ?? 0));
  }

  /** 爬塔：品质 +1。原有词条按新品质重新取值，再加一条新词条（传说已满：改为 +2 级、词条 +10%） */
  private qualUp(u: Unit, keepAffixes?: Affix[]) {
    const q = (u.qual ?? 0) as Quality;
    const base = keepAffixes ?? u.affixes ?? [];
    if (q >= 3) {
      u.affixes = base.map((a) => ({ k: a.k, v: Math.round(a.v * 1.1) }));
      u.lv = Math.min(unitMaxLv(), (u.lv ?? 1) + 2);
      return;
    }
    const nq = (q + 1) as Quality;
    u.qual = nq;
    const kinds = base.map((x) => x.k);
    const fresh = this.rng.sample(AFFIX_KINDS.filter((k) => !kinds.includes(k)), Math.max(0, nq - kinds.length));
    u.affixes = [...kinds, ...fresh].slice(0, Math.max(nq, kinds.length)).map((k) => {
      const old = base.find((a) => a.k === k)?.v ?? 0;
      return { k, v: Math.max(old, rollAffixValue(this.rng, k, nq)) };
    });
  }

  /** 爬塔合成：两张同名同品质 → 品质升一档，保留更好的一组词条、较高的等级和两者的永久成长 */
  private mergeTower(newUnit: Unit, twin: Placed) {
    const q = (twin.qual ?? 0) as Quality;
    const best = affixScore(newUnit.affixes ?? [], q) > affixScore(twin.affixes ?? [], q) ? newUnit.affixes ?? [] : twin.affixes ?? [];
    const ench = [twin, newUnit].flatMap((x) => enchantsOf(x));
    this.absorbPerm(twin, newUnit);
    if ((newUnit.lv ?? 1) > (twin.lv ?? 1) || ((newUnit.lv ?? 1) === (twin.lv ?? 1) && (newUnit.xp ?? 0) > (twin.xp ?? 0))) { twin.lv = newUnit.lv; twin.xp = newUnit.xp; }
    this.qualUp(twin, best);
    setEnchants(twin, mergeEnchants(ench, enchantSlots(towerSlots(twin))));
    this.s.stats.merges++;
    this.lastMerge = { defId: twin.defId, star: 1, qual: twin.qual };
    this.runTriggers(twin, 'starUp');
    // 升品后可能继续合成
    const again = (twin.qual ?? 0) < 3 ? this.towerTwin(twin) : undefined;
    if (again) {
      this.removeUnit(twin.uid);
      this.mergeTower(twin, again);
    }
  }

  /** 精良 → 史诗是否要升华石（经典 / 故事 / 每日 / 每周；爬塔、对战不要） */
  get needStone() {
    return !this.isTower && !this.s.vs && !this.s.freeAscend && this.s.mode !== 'versus';
  }

  /** 可以升华的伙伴：有两个同名精良 */
  ascendable(): string[] {
    if (this.isTower) return [];
    const n = new Map<string, number>();
    for (const u of this.allUnits()) if (u.star === 2) n.set(u.defId, (n.get(u.defId) ?? 0) + 1);
    return [...n].filter(([, c]) => c >= 2).map(([id]) => id);
  }

  /** ★3 进化：找出刚升到史诗、还没选路线的伙伴（高塔和对战不用） */
  syncEvo() {
    if (this.isTower || this.s.vs) return;
    const want = this.allUnits().filter((u) => u.star === 3 && !u.evo && !partnerDef(u.defId).token).map((u) => u.uid);
    const cur = (this.s.pendingEvo ?? []).filter((x) => want.includes(x));
    for (const x of want) if (!cur.includes(x)) cur.push(x);
    this.s.pendingEvo = cur.length ? cur : undefined;
  }

  chooseEvo(uid: number, id: EvoId): boolean {
    const f = this.findUnit(uid);
    if (!f || f.unit.star !== 3 || f.unit.evo || !evoChoices(partnerDef(f.unit.defId)).includes(id)) return false;
    f.unit.evo = id;
    f.unit.affixes = [...(f.unit.affixes ?? []), ...EVOS[id].affixes.map((a) => ({ ...a }))];
    this.s.pendingEvo = (this.s.pendingEvo ?? []).filter((x) => x !== uid);
    if (!this.s.pendingEvo.length) this.s.pendingEvo = undefined;
    return true;
  }

  /** 用一块升华石把两个同名精良合成史诗 */
  ascend(defId: string): boolean {
    if ((this.s.stones ?? 0) <= 0 || !this.ascendable().includes(defId)) return false;
    const pair = this.allUnits().filter((u) => u.defId === defId && u.star === 2);
    const keep = pair.find((x) => this.s.board.some((b) => b.uid === x.uid)) ?? pair[0];
    const gone = pair.find((x) => x.uid !== keep.uid)!;
    this.s.stones = (this.s.stones ?? 0) - 1;
    this.removeUnit(gone.uid);
    this.mergeInto(gone, [keep]);
    return true;
  }

  /** 宝箱：拿升华石代替秘宝 */
  takeTreasureStone(): boolean {
    const ph = this.s.phase;
    if (ph.kind !== 'treasure' || !ph.stone || !ph.relics.length) return false;
    // v2.10：碎片（1/3 个传说）明显比 1 块升华石值钱，宝箱里的升华石改成 2 块 + 少量金币
    this.gainStones(CONFIG.treasureStones);
    this.s.gold += CONFIG.treasureStoneGold;
    ph.relics.length = 0;
    ph.stone = false;
    return true;
  }

  takeTreasureShard(): boolean {
    const ph = this.s.phase;
    if (ph.kind !== 'treasure' || !ph.shard || !ph.relics.length) return false;
    this.gainShard(ph.shard);
    ph.relics.length = 0;
    ph.shard = undefined;
    ph.stone = false;
    return true;
  }

  // ───────── 传说碎片 ─────────
  /** 这局能拿到碎片的传说：本局种族 + 中立（自己已经有的不再掉） */
  /** 阵上 + 仓库里的传说伙伴数（v2.10：每局最多 CONFIG.shard.maxLegends 个） */
  legendCount(): number {
    return this.allUnits().filter((u) => partnerDef(u.defId).legend).length;
  }
  legendPool(): PartnerDef[] {
    // 传说已经到上限：不再掉 / 卖碎片
    if (this.legendCount() >= CONFIG.shard.maxLegends) return [];
    const races = new Set(this.s.races);
    const owned = new Set(this.allUnits().map((u) => u.defId));
    return LEGENDS.filter((d) => (races.has(d.race) || d.race === 'neutral') && !owned.has(d.id));
  }
  /** 随机一片碎片：主角绑定种族 ×2，已经攒了的 ×1.5（更容易凑齐） */
  rollShard(): string | undefined {
    const pool = this.legendPool();
    if (!pool.length) return undefined;
    const hr = this.hero.race;
    return this.rng.weighted(pool, (d) => (hr && d.race === hr ? 2 : 1) * ((this.s.shards?.[d.id] ?? 0) > 0 ? 1.5 : 1)).id;
  }
  gainShard(id: string, n = 1) {
    const m = (this.s.shards ??= {});
    m[id] = Math.max(0, (m[id] ?? 0) + n);
    if (!m[id]) delete m[id];
  }
  /** 3 片同名合成传说（在灯火工坊） */
  craftLegend(id: string): string | null {
    const need = CONFIG.shard.need;
    if ((this.s.shards?.[id] ?? 0) < need) return `要 ${need} 片才能合成`;
    if (!LEGENDS.some((d) => d.id === id)) return '没有这个传说';
    if (this.allUnits().some((u) => u.defId === id)) return '已经有这个传说了';
    if (this.legendCount() >= CONFIG.shard.maxLegends) return `传说伙伴最多 ${CONFIG.shard.maxLegends} 个（卖掉一个再合成）`;
    if (!this.acquire(id, 3)) return '阵上和仓库都满了';
    this.gainShard(id, -need);
    return null;
  }
  /** 2 片别的碎片换 1 片指定的：从最多的那种开始扣 */
  tradeShard(target: string): string | null {
    const S = CONFIG.shard;
    if (!this.legendPool().some((d) => d.id === target)) return '这个传说现在换不了';
    const m = this.s.shards ?? {};
    const others = Object.entries(m).filter(([k, v]) => k !== target && v > 0);
    if (others.reduce((n, [, v]) => n + v, 0) < S.trade) return `要有 ${S.trade} 片别的碎片才能换`;
    let left = S.trade;
    for (const [k] of others.sort((a, b) => b[1] - a[1])) {
      while (left > 0 && (m[k] ?? 0) > 0) { this.gainShard(k, -1); left--; }
    }
    this.gainShard(target);
    return null;
  }

  gainStones(n = 1) {
    this.s.stones = (this.s.stones ?? 0) + n;
  }

  /** 普通模式合成：新单位 + 一个同名同星 → 升一星（保留在阵上的那个），升星后可能继续合成 */
  private mergeInto(newUnit: Unit, same: Placed[]) {
    const need = MERGE_NEED[newUnit.star] ?? 2;
    const keep = same.find((x) => this.s.board.some((b) => b.uid === x.uid)) ?? same[0];
    const others = same.filter((x) => x.uid !== keep.uid).slice(0, need - 2);
    const parts: Unit[] = [newUnit, ...others];
    const ench = [keep, ...parts].flatMap((x) => enchantsOf(x));
    for (const x of parts) this.absorbPerm(keep, x);
    for (const x of others) this.removeUnit(x.uid);
    keep.star = (keep.star + 1) as Star;
    setEnchants(keep, mergeEnchants(ench, enchantSlots(keep.star)));
    this.s.stats.merges++;
    this.lastMerge = { defId: keep.defId, star: keep.star };
    this.runTriggers(keep, 'starUp');
    if (keep.star === 3) this.syncEvo();
    // 升星后可能凑够继续合成
    if (keep.star < 3 && !(keep.star === 2 && this.needStone)) {
      const again = this.allUnits().filter((x) => x.defId === keep.defId && x.star === keep.star && x.uid !== keep.uid);
      if (again.length >= MERGE_NEED[keep.star] - 1) {
        const pool = [keep, ...again];
        const stay = pool.find((x) => this.s.board.some((b) => b.uid === x.uid)) ?? keep;
        const gone = pool.find((x) => x.uid !== stay.uid)!;
        this.removeUnit(gone.uid);
        this.mergeInto(gone, pool.filter((x) => x.uid !== gone.uid) as Placed[]);
      }
    }
  }

  removeUnit(uid: number) {
    const gone = this.findUnit(uid)?.unit;
    if (gone?.gear?.length) { (this.s.gearBag ??= []).push(...gone.gear); gone.gear = []; }
    this.s.board = this.s.board.filter((u) => u.uid !== uid);
    this.s.bench = this.s.bench.filter((u) => u.uid !== uid);
  }

  sell(uid: number): number {
    const f = this.findUnit(uid);
    if (!f) return 0;
    this.runTriggers(f.unit, 'sell');
    // 爬塔：卖掉的伙伴把 60% 的累计经验留进经验池，之后自动分给阵上等级最低的伙伴
    if (this.isTower && (f.unit.lv ?? 1) > 1) this.s.xpPool = (this.s.xpPool ?? 0) + Math.floor(unitTotalXp(f.unit) * CONFIG.tower.poolKeep);
    const price = this.s.sellFull ? Math.round(basePrice(partnerDef(f.unit.defId)) * STAR_COPIES[f.unit.star]) : sellPrice(f.unit);
    this.removeUnit(uid);
    this.s.gold += price;
    return price;
  }

  /** 收进仓库（自动找空位） */
  toBench(uid: number): boolean {
    const f = this.findUnit(uid);
    if (!f || f.where !== 'board') return false;
    const spot = this.benchSpot(f.unit.defId);
    if (!spot) return false;
    return this.moveUnit(uid, spot[0], spot[1], 'bench');
  }

  /** 自动上阵（找阵上空位） */
  autoPlace(uid: number): boolean {
    const f = this.findUnit(uid);
    if (!f || f.where !== 'bench') return false;
    const spot = findSpot(this.s.board, this.unlocked, f.unit.defId);
    if (!spot) return false;
    return this.moveUnit(uid, spot[0], spot[1], 'board');
  }

  /**
   * 把单位移动到 dst 网格的 (r,c)（阵上或仓库）。
   * 目标位置上的伙伴（可以是多个）会整体平移到本单位原来的位置；
   * 平移放不下时，就近找空位（来源网格放不下再试仓库）。全部放好才生效，否则不动。
   */
  moveUnit(uid: number, r: number, c: number, dst: Where = 'board'): boolean {
    const f = this.findUnit(uid);
    if (!f) return false;
    const me = f.unit;
    const src = f.where;
    if (src === dst && me.r === r && me.c === c) return true;
    const dstUnl = this.unlockedOf(dst);
    // 目标区域必须全部是可用格子
    for (const [rr, cc] of cellsAt(partnerDef(me.defId), r, c)) {
      if (rr < 0 || cc < 0 || rr >= 3 || cc >= 5 || !dstUnl.has(cellKey(rr, cc))) return false;
    }
    const occ = occupancy(this.gridOf(dst), [uid]);
    const hitIds = new Set<number>();
    for (const [rr, cc] of cellsAt(partnerDef(me.defId), r, c)) {
      const o = occ.get(cellKey(rr, cc));
      if (o !== undefined) hitIds.add(o);
    }
    // 在副本上试摆，成功再写回
    const board = this.s.board.map((u) => ({ ...u }));
    const bench = this.s.bench.map((u) => ({ ...u }));
    const grid = (w: Where) => (w === 'board' ? board : bench);
    const take = (w: Where, id: number) => {
      const g = grid(w);
      const i = g.findIndex((u) => u.uid === id);
      return g.splice(i, 1)[0];
    };
    const mover = take(src, uid);
    const displaced = [...hitIds].map((id) => take(dst, id));
    mover.r = r;
    mover.c = c;
    grid(dst).push(mover);
    const dr = me.r - r, dc = me.c - c;
    for (const u of displaced) {
      const tr = u.r + dr, tc = u.c + dc;
      if (canPlace(grid(src), this.unlockedOf(src), u.defId, tr, tc)) {
        u.r = tr; u.c = tc;
        grid(src).push(u);
        continue;
      }
      const spot = src === 'bench' ? this.spotIn(bench, BENCH_CELLS, u.defId) : findSpot(board, this.unlocked, u.defId);
      if (spot) {
        u.r = spot[0]; u.c = spot[1];
        grid(src).push(u);
        continue;
      }
      const bs = this.spotIn(bench, BENCH_CELLS, u.defId);
      if (!bs) return false;
      u.r = bs[0]; u.c = bs[1];
      bench.push(u);
    }
    // 写回（保持原对象引用不重要，存档只看数据）
    this.s.board = board;
    this.s.bench = bench;
    return true;
  }

  private spotIn(grid: Placed[], unl: Set<number>, defId: string): [number, number] | null {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if (canPlace(grid, unl, defId, r, c)) return [r, c];
    return null;
  }

  private relocate(u: Placed, from: Where, to: Where, r: number, c: number) {
    if (from !== to) {
      if (from === 'board') this.s.board = this.s.board.filter((x) => x.uid !== u.uid);
      else this.s.bench = this.s.bench.filter((x) => x.uid !== u.uid);
      if (to === 'board') this.s.board.push(u);
      else this.s.bench.push(u);
    }
    u.r = r;
    u.c = c;
  }

  /**
   * 施加待用的附魔。同种附魔取高档；有空槽直接加；槽满时返回 'full'，
   * 传入 replace（要替换的附魔下标）后再调用一次。
   */
  applyEnchant(uid: number, replace?: number): 'ok' | 'bad' | 'full' {
    const f = this.findUnit(uid);
    if (!f || !this.s.pendingEnchant) return 'bad';
    const def = partnerDef(f.unit.defId);
    const hasActive = def.actions.length > 0 || def.triggers?.some((t) => t.actions?.length);
    if (!hasActive) return 'bad';
    // 施加时随机品质；同种附魔也可以叠加（各占一个槽）
    const add = { k: this.s.pendingEnchant, lv: (this.s.pendingEnchantLv ?? 3) as EnchantLv, q: rollQuality(() => this.rng.next()) };
    // 每个伙伴只有一个附魔：新的直接覆盖旧的（不满意就再随机一次）
    void replace;
    setEnchants(f.unit, [add]);
    this.s.pendingEnchant = undefined;
    this.s.pendingEnchantLv = undefined;
    return 'ok';
  }

  // ───────── 训练场 ─────────
  trainUpgrade(uid: number): boolean {
    const ph = this.s.phase;
    if (ph.kind !== 'training' || ph.done) return false;
    const f = this.findUnit(uid);
    if (!f) return false;
    if (this.isTower) {
      // 爬塔：专项训练 = 品质 +1，最多到史诗（和工坊一样，传说只能靠两张同名史诗合成）
      if ((f.unit.qual ?? 0) >= 2) return false;
      this.qualUp(f.unit);
      ph.done = true;
      const twin = (f.unit.qual ?? 0) < 3 ? this.towerTwin(f.unit) : undefined;
      if (twin) { this.removeUnit(f.unit.uid); this.mergeTower(f.unit, twin); }
      return true;
    }
    if (f.unit.star !== 1) return false;
    f.unit.star = 2;
    ph.done = true;
    this.runTriggers(f.unit, 'starUp');
    // 升星后若已有另一个 ★2 则继续合成（爬塔没有星级，不合成）
    const same = this.isTower || this.needStone ? [] : this.allUnits().filter((x) => x.defId === f.unit.defId && x.star === 2 && x.uid !== uid);
    if (same.length >= MERGE_NEED[2] - 1) {
      this.removeUnit(uid);
      this.mergeInto(f.unit, same);
    }
    return true;
  }

  trainExp() {
    const ph = this.s.phase;
    if (ph.kind !== 'training' || ph.done) return;
    this.gainExp(5);
    ph.done = true;
  }

  // ───────── 奇遇 ─────────
  /** 旅人的三件特价货（比商店便宜约三到四成，但只能买一件） */
  travelerDeals(): TravelerDeal[] {
    const pool = this.pool;
    const of = (t: number) => pool.filter((p) => p.tier === t);
    const deals: TravelerDeal[] = [];
    const rare = this.rng.pick(of(2).length ? of(2) : pool);
    const w2 = starPrice(rare, 2);
    deals.push({ type: 'partner', id: rare.id, star: 2, price: Math.round(w2 * TRAVELER_DISCOUNT), was: w2 });
    // 等级 4 起有顶级（T3）伙伴，之前换成另一个精良稀有伙伴
    const top = this.s.level >= 4 && of(3).length ? this.rng.pick(of(3)) : this.rng.pick(of(2).filter((p) => p.id !== rare.id).length ? of(2).filter((p) => p.id !== rare.id) : pool);
    const tstar: Star = top.tier >= 3 ? 1 : 2;
    const w3 = starPrice(top, tstar);
    deals.push({ type: 'partner', id: top.id, star: tstar, price: Math.round(w3 * TRAVELER_DISCOUNT), was: w3 });
    // 秘宝：比宝箱高一档的几率
    const relic = this.relicChoices(1, 1, this.shopRelicTier)[0];
    if (relic) {
      const wr = CONFIG.relicPrice[RELIC_MAP[relic].tier];
      deals.push({ type: 'relic', id: relic, price: Math.round(wr * TRAVELER_DISCOUNT), was: wr });
    }
    return deals;
  }

  /** 奇遇奖励 / 损失随旅程推进变大：开头 ×1，终点 ×2.5（高塔按层数） */
  get evScale(): number {
    if (this.isTower) return 1 + Math.min(2, this.s.segment / 20);
    const total = this.isStory ? this.chapters.length * SEGMENTS_PER_CHAPTER : TROPHIES_TO_WIN;
    return 1 + 1.5 * Math.min(1, this.s.segment / Math.max(1, total - 1));
  }
  /** 奇遇数值：{g5} 金币、{x4} 经验、{h15} 生命 都按进度放大 */
  ev(n: number): number {
    return Math.round(n * this.evScale);
  }
  eventHint(text: string): string {
    return text.replace(/\{[gxh](\d+)\}/g, (_, n) => String(this.ev(Number(n))));
  }
  /** 旅程进度 0~1（奇遇收留的伙伴随它变强） */
  private get evProgress(): number {
    return (this.evScale - 1) / 1.5;
  }

  resolveEvent(optionId: string): string {
    const ph = this.s.phase;
    if (ph.kind !== 'event' || ph.result) return '';
    const pool = this.pool;
    const rare = () => this.rng.pick(pool.filter((p) => p.tier === 2).length ? pool.filter((p) => p.tier === 2) : pool).id;
    const common = () => this.rng.pick(pool.filter((p) => p.tier === 1).length ? pool.filter((p) => p.tier === 1) : pool).id;
    let msg = '';
    // 事件链
    const chain = EVENT_MAP[ph.eventId]?.chain;
    if (chain) {
      const step = Number(ph.eventId.split('_')[1]);
      const flag = this.s.chain?.flag;
      const next = (f?: string) => { this.s.chain = { id: chain, step: step + 1, seg: this.s.segment, flag: f ?? flag }; };
      const end = () => { this.s.chain = undefined; this.s.chainsDone = [...(this.s.chainsDone ?? []), chain]; };
      const relic = (maxTier: number, minTier = 1) => {
        const id = this.relicChoices(6, 1, maxTier).find((r) => RELIC_MAP[r].tier >= minTier) ?? this.relicChoices(1, 0, maxTier)[0];
        if (!id) { this.s.gold += 8; return '秘宝都满级了，换成 8 金。'; }
        const r = this.addRelic(id);
        if (r === 'full' || r === 'max') { this.s.gold += 8; return '秘宝栏满了，换成 8 金。'; }
        return r === 'up' ? `${RELIC_MAP[id].name} 升到了 Lv${this.relicLevel(id)}！` : `获得了秘宝 ${RELIC_MAP[id].name}！`;
      };
      switch (ph.eventId + ':' + optionId) {
        case 'lamp_1:help':
          if (this.s.gold < 4) { msg = '你没有足够的金币，只能帮他把灯捂在怀里挡挡风。他还是谢了你。'; next(); break; }
          this.s.gold -= 4; next(); msg = '灯补好了，火苗稳了下来。老灯匠记下了你的样子。'; break;
        case 'lamp_2:oil': { const n = this.ev(6); this.gainExp(n); next(); msg = `获得 ${n} 经验。灯匠说他的作坊就在前面。`; break; }
        case 'lamp_2:join': next('join'); msg = '灯匠提着灯跟在后面，一路给你讲荒原的故事。'; break;
        case 'lamp_3:relic': msg = relic(flag === 'join' ? 2 : 3, flag === 'join' ? 2 : 1); end(); break;
        case 'lamp_3:leave': { const n = this.ev(flag === 'join' ? 16 : 10); this.s.gold += n; msg = `获得 ${n} 金。`; end(); break; }
        case 'egg_1:take': next(); msg = '你把蛋裹进披风，塞进了背包。'; break;
        case 'egg_2:warm':
          if (this.s.gold < 5) { msg = '金币不够，只能抱着它睡了一夜。'; next('cold'); break; }
          this.s.gold -= 5; next('warm'); msg = '火堆烧了一整夜，蛋壳上的金纹越来越亮。'; break;
        case 'egg_2:leave': next('cold'); msg = '蛋安静了下来。'; break;
        case 'egg_3:leave': {
          const dragons = this.pool.filter((p) => p.race === 'dragon' && p.tier <= 2);
          const id = dragons.length ? this.rng.pick(dragons).id : common();
          const star = Math.min(3, (flag === 'warm' ? 2 : 1) + (this.evProgress >= 0.5 ? 1 : 0));
          msg = this.acquire(id, star as Star) ? `${partnerDef(id).name}${star > 1 ? `（${['', '普通', '精良', '史诗'][star]}）` : ''}加入了队伍！` : '仓库满了，小龙恋恋不舍地飞走了，留下 6 金的鳞片。';
          if (msg.includes('飞走')) this.s.gold += 6;
          end();
          break;
        }
        case 'cart_1:help': next(); msg = '你们一起把车推了上来，野兽的叫声也远了。'; break;
        case 'cart_2:token': next(); msg = '你收下了一枚刻着商队徽记的铜牌。'; break;
        case 'cart_2:leave': { const n = this.ev(8); this.s.gold += n; msg = `获得 ${n} 金。`; end(); break; }
        case 'cart_3:partner': { const id = rare(); msg = this.acquire(id, 2) ? `${partnerDef(id).name}（精良）加入了队伍！` : '仓库满了，掌柜给了你 10 金。'; if (msg.includes('掌柜')) this.s.gold += 10; end(); break; }
        case 'cart_3:leave': msg = relic(2); end(); break;
        default:
          // 第一段选了「离开」等结束选项
          if (optionId === 'leave' && ph.eventId === 'egg_1') { const n = this.ev(3); this.s.gold += n; msg = `获得 ${n} 金。`; }
          else if (optionId === 'leave' && ph.eventId === 'cart_1') { const n = this.ev(6); this.s.gold += n; msg = `获得 ${n} 金。`; }
          else msg = '你继续赶路。';
          end();
      }
      ph.result = msg;
      return msg;
    }
    switch (ph.eventId + ':' + optionId) {
      case 'traveler:buy0': case 'traveler:buy1': case 'traveler:buy2':
        if (ph.deals?.length) {
          const d = ph.deals[Number(optionId.slice(3))];
          if (!d) break;
          if (this.s.gold < d.price) { msg = '金币不够，旅人摇摇头走了。'; break; }
          if (d.type === 'relic') {
            const r = this.addRelic(d.id);
            if (r === 'full' || r === 'max') { msg = r === 'max' ? '这件秘宝已经满级了。' : '秘宝栏满了（或同档秘宝已带满），装不下。'; break; }
            this.s.gold -= d.price;
            msg = r === 'up' ? `${RELIC_MAP[d.id].name} 升到了 Lv${this.relicLevel(d.id)}！` : `获得了秘宝 ${RELIC_MAP[d.id].name}！`;
          } else if (this.acquire(d.id, d.star ?? 1)) { this.s.gold -= d.price; msg = `获得了 ${partnerDef(d.id).name}！`; }
          else msg = '仓库满了，装不下。';
          break;
        }
      // falls through（旧存档：两个稀有伙伴）
      case 'traveler:buy':
        if (this.s.gold < TRAVELER_PRICE) { msg = '金币不够，旅人摇摇头走了。'; break; }
        { const pick = ph.offer?.[optionId === 'buy1' ? 1 : 0]; const id = pick ?? rare(); if (this.acquire(id)) { this.s.gold -= TRAVELER_PRICE; msg = `获得了 ${partnerDef(id).name}！`; } else msg = '仓库满了，装不下。'; }
        break;
      case 'fountain:wish':
        if (this.s.gold < 2) { msg = '你摸了摸口袋，一枚硬币都没有。'; break; }
        this.s.gold -= 2;
        this.grantEnchant(this.rng.pick(ENCHANT_KINDS), this.rollEnchantLv({ 1: 60, 2: 40, 3: 0 }));
        msg = `泉水赐予你 ${enchantName(this.s.pendingEnchant!, this.s.pendingEnchantLv)}，点选一个伙伴附魔。`;
        break;
      case 'fountain:fish': { const n = this.ev(4); this.s.gold += n; msg = `获得 ${n} 金。`; break; }
      case 'camp:notes': { const n = this.ev(5); this.gainExp(n); msg = `获得 ${n} 经验。`; break; }
      case 'camp:loot': { const n = this.ev(6); this.s.gold += n; msg = `获得 ${n} 金。`; break; }
      case 'altar:enchant':
        this.grantEnchant(this.rng.pick(ENCHANT_KINDS), 2);
        msg = `符文化作 ${enchantName(this.s.pendingEnchant!, 2)}，点选一个伙伴附魔。`;
        break;
      case 'altar:pry': case 'altar:leave': { const n = this.ev(7); this.s.gold += n; msg = `符文石卖了 ${n} 金。`; break; }
      case 'gambler:bet': {
        const stake = this.ev(4), win = this.ev(12);
        if (this.s.gold < stake) { msg = '“没钱就别来凑热闹。”'; break; }
        this.s.gold -= stake;
        if (this.rng.chance(0.5)) { this.s.gold += win; msg = `赢了！拿回 ${win} 金。`; } else msg = `输了，${stake} 金打了水漂。`;
        break;
      }
      case 'cub:adopt': {
        // 前期普通伙伴，中期稀有，后期稀有精良
        const pr = this.evProgress;
        const id = pr >= 0.35 ? rare() : common();
        const star = (pr >= 0.7 ? 2 : 1) as Star;
        msg = this.acquire(id, star) ? `${partnerDef(id).name}${star > 1 ? '（精良）' : ''}加入了队伍！` : '仓库满了，只好放它走。';
        break;
      }
      case 'cub:feed': { const n = this.ev(4); this.gainExp(n); msg = `获得 ${n} 经验。`; break; }
      case 'spring:drink':
        if (this.s.confidence < this.maxConf) { this.s.confidence++; msg = '信心 +1。'; }
        else { const n = this.ev(15); this.s.bonusHp = (this.s.bonusHp ?? 0) + n; msg = `信心已经满了，泉水化作力量：最大生命永久 +${n}。`; }
        break;
      case 'spring:coins': { const n = this.ev(5); this.s.gold += n; msg = `获得 ${n} 金。`; break; }
      case 'shrine:bless': {
        const up = this.s.relics.filter((id) => this.relicLevel(id) < 3);
        if (up.length) { const id = this.rng.pick(up); this.addRelic(id); msg = `${RELIC_MAP[id].name} 在供台上发出光芒，升到了 Lv${this.relicLevel(id)}！`; break; }
        const r = this.relicChoices(1, 1, 1)[0];
        const res = r ? this.addRelic(r) : 'full';
        if (r && res !== 'full' && res !== 'max') msg = `供台上多了一件秘宝：${RELIC_MAP[r].name}。`;
        else { const n = this.ev(8); this.s.gold += n; msg = `秘宝都满级了，你拿走了 ${n} 金供奉。`; }
        break;
      }
      case 'shrine:coins': { const n = this.ev(8); this.s.gold += n; msg = `获得 ${n} 金。`; break; }
      case 'mentor:drill': {
        const max = this.isTower ? 3 : 3;
        const q = (u: Placed) => (this.isTower ? (u.qual ?? 0) : u.star);
        const cands = this.s.board.filter((u) => q(u) < max && !partnerDef(u.defId).legend);
        if (!cands.length) { const n = this.ev(8); this.gainExp(n); msg = `阵上的伙伴都已经练到顶了。老兵改讲故事：获得 ${n} 经验。`; break; }
        const w = (u: Placed) => partnerDef(u.defId).tier * 2 + q(u) * 3;
        const up = [...cands].sort((a, b) => w(b) - w(a))[0];
        if (this.isTower) { up.qual = Math.min(3, (up.qual ?? 0) + 1) as Quality; up.affixes = rollAffixes(this.rng, up.qual as Quality); msg = `${partnerDef(up.defId).name}练成了${['普通', '精良', '史诗', '传说'][up.qual ?? 0]}品质！`; }
        else { up.star = (up.star + 1) as Star; msg = `${partnerDef(up.defId).name}练成了${['', '普通', '精良', '史诗'][up.star]}品质！`; }
        break;
      }
      case 'mentor:talk': { const n = this.ev(8); this.gainExp(n); msg = `获得 ${n} 经验。`; break; }
      // ── 不利事件（不会失去伙伴，损失随旅程变大）──
      case 'bandits:pay': { const n = Math.min(this.ev(5), this.s.gold); this.s.gold -= n; msg = `交出 ${n} 金，山贼扬长而去。`; break; }
      case 'bandits:fight':
        if (this.rng.chance(0.6)) { const n = this.ev(8); this.s.gold += n; msg = `你冲了过去，还顺手抢到 ${n} 金！`; }
        else { this.s.evNext = { ...this.s.evNext, hpPct: 15 }; msg = '寡不敌众，被打伤了：下一场战斗主角生命 -15%。'; }
        break;
      case 'storm:shelter': { const n = Math.min(this.ev(3), this.s.gold); this.s.gold -= n; msg = `躲了一夜，失去 ${n} 金。`; break; }
      case 'storm:push': {
        const n = this.ev(4);
        this.gainExp(n);
        this.s.nextFx = { ...(this.s.nextFx ?? {}), cdPct: (this.s.nextFx?.cdPct ?? 0) - 10 };
        msg = `获得 ${n} 经验。队伍淋透了，下一场战斗所有伙伴冷却慢 10%。`;
        break;
      }
      case 'thief:chase':
        if (this.rng.chance(0.5)) { const n = this.ev(4); this.s.gold += n; msg = `追回了钱袋，还在树洞里多捡到 ${n} 金。`; }
        else { const n = Math.min(this.ev(5), this.s.gold); this.s.gold -= n; msg = `追丢了，失去 ${n} 金。`; }
        break;
      case 'thief:let': { const n = Math.min(this.ev(3), this.s.gold); this.s.gold -= n; msg = `失去 ${n} 金。`; break; }
      case 'miasma:cross': { const h = this.ev(15), n = this.ev(6); this.s.bonusHp = (this.s.bonusHp ?? 0) - h; this.s.gold += n; msg = `瘴气侵入肺腑，最大生命永久 -${h}。在沼泽里捡到 ${n} 金。`; break; }
      case 'miasma:detour': { const n = Math.min(this.ev(4), this.s.gold); this.s.gold -= n; msg = `绕了一大圈，失去 ${n} 金。`; break; }
      case 'cursed:offer': {
        const cost = this.ev(9);
        if (this.s.gold < cost) { this.s.evNext = { ...this.s.evNext, foeHpPct: 20 }; msg = '金币不够，石像发怒了：下一场战斗敌人生命 +20%。'; break; }
        const r = this.relicChoices(1, 1, 2)[0];
        const res = r ? this.addRelic(r) : 'full';
        if (!r || res === 'full' || res === 'max') { msg = '秘宝栏满了，石像收下了你的心意，没要钱。'; break; }
        this.s.gold -= cost;
        msg = res === 'up' ? `献上 ${cost} 金。${RELIC_MAP[r].name} 升到了 Lv${this.relicLevel(r)}！` : `献上 ${cost} 金，石像吐出了秘宝「${RELIC_MAP[r].name}」。`;
        break;
      }
      case 'cursed:refuse': this.s.evNext = { ...this.s.evNext, foeHpPct: 20 }; msg = '石像的眼睛暗了下去。诅咒：下一场战斗敌人生命 +20%。'; break;
      // ── 抉择 ──
      case 'blackmarket:trade': {
        const all = this.allUnits();
        if (!all.length) { msg = '你身边没有伙伴可以交易。'; break; }
        const q = (u: Placed) => (this.isTower ? (u.qual ?? 0) : u.star - 1); // 品质：0 普通 / 1 精良 / 2 史诗以上
        const best = [...all].sort((a, b) => q(b) * 10 + partnerDef(b.defId).tier - (q(a) * 10 + partnerDef(a.defId).tier))[0];
        const tier = q(best) >= 2 ? 3 : q(best) === 1 ? 2 : 1;
        const pool = RELICS.filter((r) => r.tier === tier && (!this.s.relics.includes(r.id) || this.relicLevel(r.id) < 3));
        const r = pool.length ? this.rng.pick(pool).id : this.relicChoices(1)[0];
        const name = partnerDef(best.defId).name;
        const pay = sellPrice(best);
        this.s.gold += pay;
        this.removeUnit(best.uid);
        if (r) { const res = this.addRelic(r); msg = `${name}被带走了，收到 ${pay} 金。你还得到了${['', '普通', '稀有', '传说'][RELIC_MAP[r].tier]}秘宝「${RELIC_MAP[r].name}」${res === 'full' ? '（秘宝栏满了，没拿到）' : ''}。`; }
        else msg = `${name}被带走了，商人却两手空空地溜了……`;
        break;
      }
      case 'pact:sign': this.s.pact = 3; msg = '契约生效：接下来 3 场战斗，敌人生命 +25%，金币翻倍。'; break;
      case 'fusion:fuse': {
        const all = this.allUnits();
        if (all.length < 2) { msg = '至少要有两个伙伴才能融合。'; break; }
        const w = (u: Placed) => partnerDef(u.defId).tier * 2 + u.star * 3;
        const weak = [...all].sort((a, b) => w(a) - w(b))[0];
        const cands = all.filter((u) => u.uid !== weak.uid && (this.isTower ? (u.qual ?? 0) < 2 : u.star < 3));
        if (!cands.length) { msg = '其他伙伴都已经是最高品质了，祭坛没有反应。'; break; }
        const up = [...cands].sort((a, b) => w(b) - w(a))[0];
        if (this.isTower) {
          // 爬塔：品质 +1，重新随机词条
          up.qual = Math.min(3, (up.qual ?? 0) + 1) as Quality;
          up.affixes = rollAffixes(this.rng, up.qual as Quality);
          const wn0 = partnerDef(weak.defId).name;
          this.removeUnit(weak.uid);
          msg = `${wn0}化作光点，融进了${partnerDef(up.defId).name}——它升到了${['普通', '精良', '史诗', '传说'][up.qual ?? 0]}品质！`;
          break;
        }
        up.star = (up.star + 1) as Star;
        up.enchants = [...(up.enchants ?? []), ...(weak.enchants ?? [])].slice(0, up.star);
        const wn = partnerDef(weak.defId).name;
        this.removeUnit(weak.uid);
        msg = `${wn}化作光点，融进了${partnerDef(up.defId).name}——它升到了${['', '普通', '精良', '史诗'][up.star]}品质${(weak.enchants ?? []).length ? '，还带上了附魔' : ''}！`;
        break;
      }
      case 'towercamp:rest': this.s.confidence = this.maxConf; msg = '篝火噼啪作响。你睡了个好觉，信心回满了。'; break;
      case 'towercamp:forge': {
        const eq = this.allUnits().flatMap((u) => u.gear ?? []);
        const picks = [eq.length ? this.rng.pick(eq) : undefined, (this.s.gearBag ?? []).length ? this.rng.pick(this.s.gearBag!) : undefined].filter((x): x is Gear => !!x && x.lv < 5);
        for (const x of picks) x.lv++;
        msg = picks.length ? `铁砧叮当响了一阵：${picks.map((x) => GEAR_NAME(x)).join('、')} 升了 1 级。` : '你还没有器物可以锻造。';
        break;
      }
      case 'towercamp:supply': this.s.gold += 25; this.s.items = [...(this.s.items ?? []), 'reforge' as ItemId].slice(0, BAG_SIZE); msg = '补给箱里有 25 枚金币和一块洗练石。'; break;
      case 'towerfork:elite': this.s.floorElite = true; msg = '你踏进了精英层：这一层的敌人更强，金币 ×1.6。'; break;
      case 'towerfork:rest': {
        this.s.confidence = Math.min(this.maxConf, this.s.confidence + 1);
        const bag = this.s.items ?? [];
        if (bag.length < BAG_SIZE) this.s.items = [...bag, 'reforge'];
        msg = `你在休整层歇了口气：信心 +1${bag.length < BAG_SIZE ? '，还捡到一块洗练石' : ''}。`;
        break;
      }
      default: msg = '你离开了。';
    }
    if (this.s.confidence <= 0) this.s.confidence = 1; // 奇遇不会直接结束冒险
    ph.result = msg;
    return msg;
  }

  // ───────── 伙伴等级（爬塔） ─────────
  /** 阵上伙伴获得经验，返回升级提示 */
  grantUnitXp(n: number): string[] {
    const ups: string[] = [];
    // 经验池：每场战斗把一部分分给阵上等级最低的伙伴（新换上来的伙伴很快追上）
    const pool = this.s.xpPool ?? 0;
    const extra = new Map<number, number>();
    if (pool > 0 && this.s.board.length) {
      let left = Math.min(pool, CONFIG.tower.poolPerFight);
      const order = [...this.s.board].sort((a, b) => (a.lv ?? 1) - (b.lv ?? 1));
      const lowest = order.filter((u) => (u.lv ?? 1) === (order[0].lv ?? 1) && (u.lv ?? 1) < unitMaxLv());
      for (const u of lowest) {
        const give = Math.ceil(left / lowest.length);
        extra.set(u.uid, give);
      }
      const used = [...extra.values()].reduce((a, b) => a + b, 0);
      this.s.xpPool = Math.max(0, pool - Math.min(used, left));
      left = 0;
    }
    for (const u of this.s.board) {
      u.lv ??= 1;
      u.xp = (u.xp ?? 0) + n + (extra.get(u.uid) ?? 0);
      let up = false;
      while (u.lv < unitMaxLv() && u.xp >= unitXpNeed(u.lv)) { u.xp -= unitXpNeed(u.lv); u.lv++; up = true; }
      if (u.lv >= unitMaxLv()) u.xp = 0;
      if (up) ups.push(`${partnerDef(u.defId).name} 升到 Lv${u.lv}`);
    }
    return ups;
  }

  /** 词条转移：两个伙伴互换品质和全部词条 */
  forgeMove(fromUid: number, toUid: number): string | null {
    const ph = this.s.phase;
    const a = this.findUnit(fromUid)?.unit, b = this.findUnit(toUid)?.unit;
    if (ph.kind !== 'forge' || !a || !b || a.uid === b.uid) return null;
    if (!(a.qual ?? 0)) return '普通品质没有词条可以转移';
    const cost = this.forgeCost('move', a);
    if (this.s.gold < cost) return '金币不足';
    this.s.gold -= cost;
    ph.uses++;
    const starMul = (s: number) => 1 + 0.15 * (s - 1);
    // 交换：目标拿到来源的品质和词条，来源换成目标原来的（白板就变白板）
    const conv = (list: Unit['affixes'], from: Unit, to: Unit) => (list ?? []).map((x) => ({ k: x.k, v: Math.round((x.v / starMul(from.star)) * starMul(to.star)) }));
    const [qa, qb] = [a.qual ?? 0, b.qual ?? 0];
    const [fa, fb] = [conv(a.affixes, a, b), conv(b.affixes, b, a)];
    b.qual = qa;
    b.affixes = fa;
    a.qual = qb;
    a.affixes = fb;
    const QN = ['普通', '精良', '史诗', '传说'];
    return `${partnerDef(b.defId).name}获得了${QN[qa]}品质和全部词条，${partnerDef(a.defId).name}换成了${QN[qb]}`;
  }

  // ───────── 词条工坊（爬塔） ─────────
  /** 工坊三种服务的价格（随楼层上涨，同一个工坊用得越多越贵） */
  forgeCost(kind: 'reroll' | 'reset' | 'upgrade' | 'move', u: Unit): number {
    const ph = this.s.phase;
    const uses = ph.kind === 'forge' ? ph.uses : 0;
    const q = u.qual ?? 0;
    const base = kind === 'reroll' ? 3 : kind === 'reset' ? 5 : kind === 'move' ? [0, 4, 7, 11][q] : [18, 40][q] ?? 999;
    return Math.round((base + uses * 2) * this.towerInflation);
  }

  /** 洗练：数值重随 / 重铸：种类和数值都重随 / 升品：品质 +1 并多一条词条 */
  forge(kind: 'reroll' | 'reset' | 'upgrade', uid: number): string | null {
    const ph = this.s.phase;
    const f = this.findUnit(uid);
    if (ph.kind !== 'forge' || !f) return null;
    const u = f.unit;
    const q = (u.qual ?? 0) as Quality;
    if (kind !== 'upgrade' && q === 0) return '普通品质没有词条，先提升品质';
    // 升品只能到史诗、每次工坊只能升一次；传说只能靠两张史诗合成
    if (kind === 'upgrade' && q >= 2) return '工坊最多升到史诗，传说要靠两张同名史诗合成';
    if (kind === 'upgrade' && ph.upgraded) return '这次工坊已经升过一次品质了';
    const cost = this.forgeCost(kind, u);
    if (this.s.gold < cost) return '金币不足';
    this.s.gold -= cost;
    ph.uses++;
    const starMul = 1 + 0.15 * (u.star - 1);
    const name = partnerDef(u.defId).name;
    if (kind === 'reroll') {
      u.affixes = (u.affixes ?? []).map((x) => ({ k: x.k, v: Math.round(rollAffixValue(this.rng, x.k, q) * starMul) }));
      return `${name}：词条数值已洗练`;
    }
    if (kind === 'reset') {
      u.affixes = rollAffixes(this.rng, q).map((x) => ({ k: x.k, v: Math.round(x.v * starMul) }));
      return `${name}：词条已重铸`;
    }
    const nq = (q + 1) as Quality;
    ph.upgraded = true;
    this.qualUp(u);
    // 品质变了，可能和另一张同名同品质的合成
    const twin = nq < 3 ? this.towerTwin(u) : undefined;
    if (twin) {
      this.removeUnit(u.uid);
      this.mergeTower(u, twin);
      return `${name}提升到${['普通', '精良', '史诗', '传说'][nq]}，并和另一张合成，再升一档！`;
    }
    return `${name}提升到${['普通', '精良', '史诗', '传说'][nq]}`;
  }

  /** 当前野怪 / 精英战的金币奖励（战斗画面把它分 5 份挂在敌人血条上） */
  battleLoot(): number {
    const ph = this.s.phase;
    if (ph.kind !== 'battle' || (ph.node !== 'wild' && ph.node !== 'elite')) return 0;
    const R = CONFIG.reward;
    let gold = (ph.node === 'elite' ? R.eliteGold : R.wildGold) + Math.floor(this.s.segment * R.goldPerSegment);
    if (this.isTower) gold = Math.round(gold * (1 + CONFIG.tower.goldPerFloor * this.s.segment) * this.floorAlert.gold);
    return Math.round(gold * this.diff.gold * this.storyGoldMul);
  }

  /** 第二形态的伙伴编号错开，免得和第一形态混在一起 */
  /**
   * 首领第二形态（真身）。v2.10：原来真身生命只有本体的 60~70%、伙伴也没明显变强，打起来像“残血小怪”。
   * 现在真身的伙伴至少精良（爬塔：额外 +20% 强度词条），并在名字上标出“真身强化”；车轮战的第二支冠军不动（empower=false）。
   */
  private asPhase2(lo: Loadout, empower = true): Loadout {
    return {
      ...lo,
      board: lo.board.map((u) => {
        const x = { ...u, uid: u.uid + 500 };
        if (empower) {
          if (x.qual !== undefined) x.affixes = [...(x.affixes ?? []), { k: 'power', v: 20 }];
          else if (!partnerDef(x.defId).legend) x.star = Math.min(3, Math.max(x.star, 2)) as Star;
        }
        return x;
      }),
    };
  }

  /** 输了也有金币：金币分成 5 份放在敌人 20% / 40% / 60% / 80% / 100% 生命处，打到哪就拿到哪 */
  private partialGold(full: number): { gold: number; pct: number } {
    const ph = this.s.phase;
    if (ph.kind !== 'battle') return { gold: 0, pct: 0 };
    const b = new Battle(this.playerLoadout(), ph.enemy, ph.seed);
    b.runToEnd();
    const h = b.heroes[1];
    const pct = Math.max(0, Math.min(1, 1 - Math.max(0, h.hp) / h.maxHp));
    return { gold: Math.round((full * Math.floor(pct * 5)) / 5), pct: Math.round(pct * 100) };
  }

  /** 通关阵容快照 */
  championSnapshot(): Champion {
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return {
      id: `${this.s.heroId}-${Date.now().toString(36)}`,
      name: `${this.hero.name}的冠军阵容`,
      heroId: this.s.heroId, level: this.s.level,
      board: this.s.board.map((u) => ({ ...u })), relics: [...this.s.relics], cells: [...this.s.cells],
      bonusHp: this.s.bonusHp, mode: this.s.mode === 'story' ? 'story' : 'classic', difficulty: this.s.difficulty, date,
    };
  }

  ghostSnapshot(): Ghost {
    return { arena: this.s.arenas, heroId: this.s.heroId, level: this.s.level, board: this.s.board.map((p) => ({ ...p })), relics: [...this.s.relics] };
  }
}
