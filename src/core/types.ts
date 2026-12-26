// 核心类型定义：伙伴、秘宝、主角、编队、战斗事件

export type Size = 's' | 'm' | 'l';
export type Orient = 'h' | 'v';
export type Tier = 1 | 2 | 3;
export type Star = 1 | 2 | 3;

/** 行动类型：前三种打敌方主角，中间三种作用于我方主角，后三种作用于伙伴 */
export type ActionKind =
  | 'attack' // 直接伤害（护甲可抵挡，可暴击）
  | 'poison' // 剧毒层数：每 1 秒造成层数伤害，层数不减；无视护甲；被治疗一次层数减半
  | 'burn' // 燃烧层数：每 0.5 秒造成层数伤害后减 1 层；护甲可抵挡
  | 'heal' // 治疗我方主角（会使我方剧毒层数减半）
  | 'shield' // 我方主角护甲
  | 'regen' // 恢复层数：每 1 秒恢复层数生命后减 1 层
  | 'haste' // 我方伙伴加速 N 秒（直接推进冷却进度）
  | 'slow' // 敌方伙伴减速 N 秒（冷却进度倒退）
  | 'freeze' // 冻结敌方伙伴 N 秒（冷却暂停）
  | 'detonate' // 引爆：消耗敌方全部燃烧层数，造成 层数 × value 的燃烧伤害
  | 'shieldBash' // 盾击：造成我方当前护甲 value% 的直接伤害（可暴击）
  | 'maxhp' // 我方主角最大生命 +value（同时回复同样多的生命）
  | 'rend'; // 撕裂（v2.5）：造成敌方主角最大生命 value‰ 的直接伤害（千分比；护甲可挡、可暴击）——前期打不疼、后期打得动

export const DAMAGE_KINDS: ActionKind[] = ['attack', 'poison', 'burn', 'rend'];

/** 加速 / 减速 / 冰冻 的目标选择 */
export type UnitSel = 'adjacent' | 'random' | 'all' | 'left' | 'right' | 'up' | 'down' | 'self' | 'row' | 'col' | 'slowest';

export interface Action {
  kind: ActionKind;
  value: number; // 伤害 / 层数 / 治疗量 / 秒数
  hits?: number; // 连击次数（默认 1）
  sel?: UnitSel; // 加速 / 减速 / 冰冻的目标
  count?: number; // 随机目标数量（默认 1）
}

/** 方位：相邻 / 某一侧 / 同一行 / 同一列 / 其他任意 */
export type Dir = 'adjacent' | 'left' | 'right' | 'up' | 'down' | 'row' | 'col' | 'other';

/** 可以在战斗中成长的属性（战斗结束即复原） */
/** pierce：对方有护甲时，每下直接攻击额外打碎 N 点护甲（固定数值，随加成者成长，v2.3）；atkPct：直接伤害 +N%（百分比，v2.3）；shred：直接攻击打在护甲上 +N%（v1.18） */
export type Stat = ActionKind | 'crit' | 'critDmg' | 'cdPct' | 'pierce' | 'shred' | 'atkPct';

export type BuffTarget = 'self' | 'adjacent' | 'up-down' | 'left-right' | 'row' | 'col' | 'allAllies' | 'kindAllies' | 'raceAllies';

/** 种族；neutral（中立）为后续扩展预留 */
export type Race = 'beast' | 'dragon' | 'mech' | 'plant' | 'spirit' | 'neutral';

/** 六大流派（伙伴可属于 1～2 个） */
export type Style = 'attack' | 'poison' | 'burn' | 'regen' | 'tempo' | 'mixed';

export interface Buff {
  stat: Stat;
  amount: number; // crit / critDmg / cdPct 为百分比
  target: BuffTarget;
  kindFilter?: ActionKind; // 只作用于拥有该行动类型的伙伴（任意 target 都可附加）
  raceFilter?: Race; // 只作用于该种族的伙伴（任意 target 都可附加）
  perRace?: Race; // 数值 × 我方其他该种族伙伴数量
  /** perRace 最多按几个算（默认 4，防止单一种族堆满后无限放大） */
  perRaceMax?: number;
  perLine?: 'row' | 'col'; // 数值 × 同一行 / 同一列的其他伙伴数量
  permanent?: boolean; // 局内永久成长（用于购买 / 出售 / 升星 / 赢擂台等战斗外触发）
}

export type TriggerOn =
  | 'battleStart' // 开战时（光环类被动）
  | 'allyActivate' // 我方伙伴激活时
  | 'enemyFrozen' // 敌方伙伴被冻结时
  | 'selfHasted' // 自身被加速时
  | 'enemyHealed' // 敌方主角被治疗时
  | 'selfActivate' // 自身每次激活后
  | 'allyDestroyed' // 我方其他伙伴自毁 / 孵化时
  | 'allyHasted' // 我方任意伙伴被加速时
  | 'battleWin' // 每赢一场战斗（局外）
  // ── v2.5 状态计数触发 ──
  | 'allyCrit' // 我方伙伴（from 方位内，默认任意其他）暴击时
  | 'shieldGained' // 我方主角获得护甲时
  | 'enemyActivate' // 敌方伙伴出手时（配 nth：敌人每出手 N 次）
  // ── 战斗外触发：效果只能是永久成长（buffs.permanent）或金币 ──
  | 'buy' // 被买下 / 俘获时
  | 'sell' // 被出售时
  | 'starUp' // 升星时
  | 'arenaWin'; // 赢下一场奖杯擂台时

export interface Trigger {
  on: TriggerOn;
  from?: Dir; // allyActivate：来源方位
  fromGroup?: 'damage' | 'support'; // allyActivate：来源须为伤害类 / 辅助类
  fromKind?: ActionKind; // allyActivate：来源须拥有该行动
  fromRace?: Race; // allyActivate / allyDestroyed：来源种族
  actions?: Action[]; // 触发时执行行动（算作一次激活，可继续连锁）
  buffs?: Buff[]; // 触发时获得战斗内成长
  nth?: number; // 每第 N 次满足条件时才生效
  recast?: boolean; // 连发：再执行一遍自身的激活效果
  gold?: number; // 战斗外触发时获得金币
  /** 阵容条件（v2.5）：solo=我方只有自己一个伤害伙伴；large=我方有其他大型伙伴；pure=我方伙伴全是同族（中立不算）；low=我方主角生命低于一半 */
  cond?: TriggerCond;
}

export type TriggerCond = 'solo' | 'large' | 'pure' | 'low';

export interface PartnerDef {
  /** 暂时下架：不出现在商店 / 敌人 / 奖励里（旧存档和冠军阵容里的照常能用） */
  retired?: boolean;
  /** 传说伙伴：只有特殊商人卖，买来就是最高品质，不能合成 */
  legend?: boolean;
  id: string;
  name: string;
  icon: string; // 备用 emoji
  art: string; // game-icons 图标名
  race: Race;
  size: Size;
  orient: Orient;
  tier: Tier;
  cd?: number; // 冷却秒数；无则为触发型 / 被动型
  actions: Action[];
  triggers?: Trigger[];
  crit?: number; // 基础暴击率 %
  /** 升星倍率（不填按通用的 ★2 ×1.8 / ★3 ×3）：大器晚成的伙伴 ★1 弱、★3 很强 */
  starMult?: [number, number, number];
  /** 单独定价（不填则按 梯队价 + 体型加价） */
  price?: number;
  critDmg?: number; // 额外暴击伤害 %
  durability?: number; // 耐久：激活 N 次后自毁（机械）
  expire?: number; // 开战 N 秒后消失（如龙蛋孵化）
  deathActions?: Action[]; // 自毁时执行
  deathSpawn?: string; // 亡语：在原位置生成的伙伴
  token?: boolean; // 只能由亡语生成，不出现在商店和敌人中
  spawnCount?: number; // 亡语生成数量（第 2 个起放在最近的空格）
  styles?: Style[]; // 所属流派
  reflectPer10Shield?: number; // 我方每获得 10 点护甲，对敌方造成 N 点伤害
  lifesteal?: number; // 自身直接伤害的 N% 转为我方生命
  healLowHp?: number; // 我方主角生命低于一半时，治疗 +N%
  hitReduce?: number; // 光环：我方主角每次受到直接攻击伤害 -N（×星级，随它自己的等级 / 品质成长，最少剩 1 点；克制高频小伤害）
  hitReducePct?: number; // 光环：我方主角受到的直接攻击伤害再 -N%（×星级系数；总上限 45%，v2.3）
  shieldBreak?: boolean; // 此伙伴的直接攻击打在护甲上翻倍（克制叠护甲）
  cureBurn?: number; // 治疗时顺便扑灭我方 N 层燃烧（×星级）
  controlResist?: number; // 抗控：加到我方主角上，我方全体伙伴受到的冰冻 / 减速时间 -N%（可叠加，×星级系数，总上限 60%）
  poisonHaste?: number; // 极速：加到我方主角，我方施加的剧毒发作更快 +N%（×星级系数；总加成上限 43%，即最快 0.7 秒一次，慢于燃烧的 0.5 秒）
  resPoison?: number; // 抗毒：加到我方主角，受到的剧毒伤害 -N%（可叠加，×星级系数，总上限 60%）
  resBurn?: number; // 抗火：加到我方主角，受到的燃烧伤害 -N%（可叠加，×星级系数，总上限 60%）
  grievous?: number; // 重伤：暴击时让敌方主角受到的治疗 / 恢复 -N%（4 秒，取最高，上限 50%）
  overhealMax?: number; // 我方溢出治疗的 N% 变成最大生命上限
  enemyCdPer10Poison?: number; // 敌方每有 10 层剧毒，敌方伙伴冷却 +N%
  flavor?: string; // 背景介绍
  /** 磨刀成长（铁匠学徒）：每赢一场，攻击加成 +per，按星级封顶 */
  forge?: { per: number; cap: [number, number, number] };
  /** 自制卡成长：在阵上每打赢一场升 1 级（存在 Placed.forge），每级所有效果 +pct%，最多 max 级 */
  levelUp?: { max: number; pct: number };
  /** 自制卡边框样式 */
  frame?: string;
  /** 自制卡台词：点开 / 上场时朗读（没录音时用系统语音） */
  line?: string;
  look?: string; // 借用哪个伙伴的立绘（灯灵定制伙伴）
}

export type EnchantKind = 'poison' | 'burn' | 'heal' | 'shield' | 'haste' | 'slow' | 'freeze';

/** 一个拥有的伙伴实例 */
export interface Unit {
  uid: number;
  defId: string;
  star: Star;
  /** 附魔：每颗星一个附魔槽（★1 一个、★2 两个、★3 三个） */
  enchants?: { k: EnchantKind; lv: 1 | 2 | 3; q?: number }[];
  /** 旧版单附魔（读档时转换成 enchants） */
  enchant?: EnchantKind;
  enchantLv?: 1 | 2 | 3;
  perm?: Partial<Record<Stat, number>>; // 局内永久成长
  /** 爬塔模式：品质（0 普通 / 1 精良 / 2 史诗 / 3 传说）和随机词条 */
  qual?: number;
  affixes?: { k: import('./affix').AffixKind; v: number }[];
  /** 高塔器物（装在伙伴身上） */
  gear?: import('./gear').Gear[];
  /** 器物带来的额外行动（只在战斗快照里用） */
  extraActions?: Action[];
  /** 爬塔：伙伴等级和经验（打赢战斗获得，每级所有效果 +6%） */
  lv?: number;
  xp?: number;
  /** ★3 进化分支（经典 / 故事） */
  evo?: import('./evolve').EvoId;
  /** 额外特性（灯灵加的）：暴击、暴伤、重伤、吸血、抗毒 / 抗火 / 抗控，叠加在伙伴原有数值上 */
  tr?: UnitTraits;
  /** 磨刀成长：开战加成额外 +N（见 PartnerDef.forge） */
  forge?: number;
}
export interface UnitTraits { crit?: number; critDmg?: number; grievous?: number; lifesteal?: number; resPoison?: number; resBurn?: number; controlResist?: number }
export const TRAIT_KEYS: (keyof UnitTraits)[] = ['crit', 'critDmg', 'grievous', 'lifesteal', 'resPoison', 'resBurn', 'controlResist'];
export const TRAIT_NAME: Record<keyof UnitTraits, string> = { crit: '暴击率', critDmg: '暴击伤害', grievous: '重伤', lifesteal: '吸血', resPoison: '抗毒', resBurn: '抗火', controlResist: '抗控' };

export interface Placed extends Unit {
  r: number; // 锚点（左上角）行
  c: number; // 锚点列
}

export interface RelicEffect {
  attackPlus?: number; // 所有直接伤害 +N
  pierce?: number; // 穿甲 N：对方有护甲时，我方每下直接攻击额外打碎 N 点护甲（v2.3）
  shred?: number; // 我方直接攻击打在护甲上 +N%（更快打碎护甲，v2.3）
  cdPct?: number; // 所有伙伴冷却 -N%
  startShield?: number;
  lifesteal?: number; // 直接伤害的 N% 转为生命
  triggerPct?: number; // 触发型伙伴数值 +N%
  vertCd?: number; // 竖排伙伴冷却 -N 秒
  poisonPlus?: number;
  burnPlus?: number;
  healPct?: number;
  shieldPct?: number;
  startRegen?: number;
  freezePlus?: number;
  hastePlus?: number;
  slowPlus?: number;
  hpPlus?: number;
  critPlus?: number;
  resPoison?: number; // 抗毒 +N
  attackPct?: number; // 直接伤害 +N%
  ctrlDamage?: number; // 每冰冻 / 减速一个敌方伙伴，对敌方主角造成 N 点伤害
  poisonCap?: number; // 剧毒开始衰减的层数 +N（默认 CONFIG.poison.decayFrom）
  resBurn?: number; // 抗火 +N
  resCtrl?: number; // 抗控 +N
  grievous?: number; // 所有暴击附带 N% 重伤
  startEnemyPoison?: number;
  smallCdPct?: number;
  bigValuePct?: number;
  dragonPct?: number; // 龙族数值 +N%
  plantPct?: number; // 植物数值 +N%
  spiritPct?: number; // 灵族数值 +N%
  mechPct?: number; // 机械数值 +N%
  beastPct?: number; // 野兽数值 +N%
  beastCdPct?: number; // 野兽冷却 -N%
  mechDurability?: number; // 机械耐久 +N
  deathPct?: number; // 自毁效果 +N%
  tokenStar?: number; // 亡语生成的伙伴星级 +N
  // ── 主角专属 ──
  overhealShield?: number; // 溢出的治疗 / 恢复按 N% 转为护甲
  shieldReflect?: number; // 每获得 20 点护甲，对敌方造成 N 点伤害
  beastCrit?: number; // 野兽暴击率 +N%
  beastRecast?: number; // 野兽每第 N 次激活连发
  poisonHpPct?: number; // 敌方剧毒 ≥20 层时，每秒额外受到最大生命 N% 的伤害
  dragonDetonate?: number; // 龙族激活时引爆 N% 的敌方燃烧层数
  hastePct?: number; // 加速效果 +N%
  startFreezeAll?: number; // 开战冻结敌方全部伙伴 N 秒
  burnPct?: number; // 燃烧伤害 +N%
  burnKeep?: number; // 燃烧每跳有 N% 几率不减层
  burnPierce?: number; // 燃烧无视护甲（1 = 开）
  detonatePct?: number; // 引爆伤害 +N%
  poisonPct?: number; // 剧毒伤害 +N%
  attackPoison?: number; // 直接攻击有 N% 几率附带 1 层剧毒
  startEnemyBurn?: number; // 开战给敌方施加 N 层燃烧
  // ── 传说秘宝 ──
  hpPct?: number; // 最大生命 +N%
  revive?: number; // 第一次生命归零时，以最大生命 N% 复活（每场一次）
  burnToPoison?: number; // 施加燃烧时，同时施加 N% 层数的剧毒
  critEvery?: number; // 每个伙伴每第 N 次激活必定暴击
  startProg?: number; // 开战时所有伙伴的冷却进度 +N%
  allPct?: number; // 所有伙伴数值 +N%
  // ── 战斗技能（v1.17） ──
  skillPts?: number; // 战斗技能点上限 +N
  skillCharge?: number; // 第二个技能点提前 N 秒攒满
  penPoison?: number; // 降低敌方抗毒 N 点（可降到 -15：敌方受到的剧毒伤害更高）
  penBurn?: number; // 降低敌方抗火 N 点
  poisonHaste?: number; // 极速：剧毒发作间隔缩短（1 秒 ÷ (1 + N%)，最快 0.5 秒）
  startShieldPct?: number; // 开战获得最大生命 N% 的护甲
}

/** 主角主动技能：在地图 / 商店使用，冷却按"步"计算 */
export interface HeroSkill {
  name: string;
  cd: number; // 冷却步数
  where: 'map' | 'shop' | 'any' | 'battle'; // 可以在哪里使用
  desc: string;
  lv5: string;
  nextBattle?: RelicEffect; // 下一场战斗生效
  nextBattleLv5?: RelicEffect;
  shopDiscount?: number; // 本次商店折扣 %
  shopDiscountLv5?: number;
  sellFull?: boolean; // 本次商店出售按原价全额返还
  sellFullLv5?: boolean; // Lv5 起本次商店出售全额返还
  reroll?: boolean; // 地图：重新随机路线选项；商店：免费刷新
  freeRefresh?: number;
  freeRefreshLv5?: number;
}

export interface RelicDef {
  id: string;
  name: string;
  icon: string;
  art: string;
  tier: Tier;
  desc: string;
  effect: RelicEffect;
}

export interface HeroDef {
  id: string;
  name: string;
  icon: string;
  art: string;
  hp: number;
  desc: string;
  lv5: string;
  effect: RelicEffect; // 被动按秘宝效果实现
  lv5Effect: RelicEffect;
  /** 绑定种族：每局必定出现，商店里更常见 */
  race?: Race;
  extraCellAt5?: boolean;
  skill: HeroSkill;
}

/** 一方进入战斗所需的全部信息 */
export interface Loadout {
  name: string;
  icon: string;
  art?: string;
  img?: string; // AI 美术图片 id
  maxHp: number;
  board: Placed[];
  effects: RelicEffect[]; // 主角被动 + 秘宝
  relicIds: string[];
  /** 秘宝等级（显示用） */
  relicLv?: Record<string, number>;
  cells?: number[]; // 已解锁的格子（召唤物找空位用）；缺省视为全部
  /** 首领第二形态：第一管血打空后满血复活，换上这套阵容 */
  phase2?: Loadout;
  /** 首领技能（见 data/bossTraits） */
  traits?: string[];
  /** 战斗技能：主动技能（主角招牌 + 学会的），lv = 主角等级 */
  skills?: { id: string; lv: number }[];
  /** 手动施放记录（秒），重算 / 回放时按原时间施放 */
  casts?: { t: number; id: string }[];
  /** 从第几秒起自动施放（undefined = 只按 casts 手动施放） */
  skillAuto?: number;
  /** 治疗按这个生命值计算倍率（强度评估用超大血量测伤害时，避免治疗被放大） */
  healHp?: number;
}

export type Side = 0 | 1; // 0 = 我方，1 = 敌方

export type BattleEvent =
  | { t: number; type: 'activate'; side: Side; uid: number; via?: 'chain' | 'recast'; /** 联动：是哪个伙伴引发的 */ src?: number }
  /** 给界面看的说明标签（例如"强化"） */
  | { t: number; type: 'note'; side: Side; uid: number; text: string }
  | { t: number; type: 'damage'; side: Side; from?: number; kind: 'attack' | 'poison' | 'burn' | 'fatigue' | 'reflect' | 'detonate'; amount: number; blocked: number; crit?: boolean }
  | { t: number; type: 'apply'; side: Side; from: number; kind: 'poison' | 'burn' | 'regen' | 'shield'; amount: number }
  | { t: number; type: 'heal'; side: Side; from?: number; amount: number; regen?: boolean }
  | { t: number; type: 'unitFx'; side: Side; from: number; target: number; kind: 'haste' | 'slow' | 'freeze'; secs: number }
  | { t: number; type: 'enchant'; side: Side; uid: number; kind: EnchantKind }
  | { t: number; type: 'destroy'; side: Side; uid: number; reason: 'durability' | 'expire' }
  | { t: number; type: 'spawn'; side: Side; uid: number; defId: string; star: Star; r: number; c: number }
  | { t: number; type: 'phase'; side: Side; name: string }
  /** 第二形态登场时我方的应对（迎击 / 固守，v2.14） */
  | { t: number; type: 'stance'; side: Side; id: 'stance_atk' | 'stance_def'; auto?: boolean }
  /** 首领技能发动（界面飘字） */
  | { t: number; type: 'trait'; side: Side; id: string }
  /** 战斗技能施放 / 获得技能点 */
  | { t: number; type: 'skill'; side: Side; id: string }
  | { t: number; type: 'skillPt'; side: Side; pts: number }
  | { t: number; type: 'end'; winner: Side; draw?: boolean };
