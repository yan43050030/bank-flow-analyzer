// 数值调整页：每个可调数值的中文名、分组和一句话说明（v2.8，原来很多选项只有英文键名、看不懂）

type Info = [label: string, help: string];

const TIER = ['', '普通', '稀有', '史诗'];
const SIZE: Record<string, string> = { s: '小型', m: '中型', l: '大型' };
const ELV = ['', '小', '中', '大'];

/** 固定路径 → [名字, 说明] */
const FIXED: Record<string, Info> = {
  startGold: ['开局金币', '每局开始时手上的金币'],
  raceStartGold: ['噩梦/地狱补偿金币', '高难度不送本族伙伴，改为多给这么多开局金币'],
  hpScale: ['主角生命倍率', '双方主角生命 ×N；越大战斗打得越久'],
  hpPerLevel: ['主角每级生命', '主角每升一级加多少生命（再乘上面的倍率）'],
  hitCapPct: ['单下伤害上限 %', '一下直接伤害最多打掉主角最大生命的百分之几，防止前期被秒'],
  cushionPivot: ['护体起点', '主角生命低于这个数时，开战额外给一些生命（双方都有）'],
  cushionK: ['护体系数', '额外生命 =（护体起点 − 当前生命）× 这个系数'],
  buffGrow: ['辅助加成随成长放大', '「攻击 +N」这类加成跟着加成者升星放大的比例：1 = 同步放大，0 = 不放大'],
  shopPartners: ['商店伙伴数', '商店每次刷新出几个伙伴'],
  shopOwnedChance: ['出已有伙伴的几率', '商店每个位置出你已经有的伙伴的几率（0.25 = 25%），方便凑升星'],
  shopPity: ['商店保底增量', '某伙伴一次刷新没出现，下次出现权重 + 这个倍率'],
  shopPityMax: ['商店保底上限', '保底权重最多加到几倍'],
  potionPrice: ['生命药剂起价', '第一瓶药剂的价格'],
  potionStep: ['药剂每瓶涨价', '每买一瓶，下一瓶贵多少'],
  potionHp: ['药剂加生命', '每瓶永久提高多少最大生命'],
  expPrice: ['修行手册价格', '买一本修行手册（主角经验）要多少金币'],
  expItemAmount: ['修行手册经验', '一本手册给主角多少经验'],
  refreshStep: ['刷新每次涨价', '商店第一次刷新免费，之后每次多花这么多'],
  sellRate: ['卖价比例', '卖掉伙伴拿回买价的几成（0.6 = 六成）'],
  'reward.wildGold': ['野怪金币', '打赢野怪给多少金币'],
  'reward.eliteGold': ['精英金币', '打赢精英给多少金币'],
  'reward.arenaWinGold': ['擂台赢金币', '赢下擂台给多少金币'],
  'reward.arenaLoseGold': ['擂台输金币', '输掉擂台也给的安慰金币'],
  'reward.goldPerSegment': ['每段额外金币', '每往后一段旅程，每场战斗多给这么多金币'],
  'reward.wildExp': ['野怪经验', '打赢野怪主角得多少经验'],
  'reward.eliteExp': ['精英经验', '打赢精英主角得多少经验'],
  'reward.arenaWinExp': ['擂台赢经验', '赢下擂台主角得多少经验'],
  'reward.arenaLoseExp': ['擂台输经验', '输掉擂台主角也得的经验'],
  'shop.star2FromSegment': ['商店出精良从第几段', '从第几段旅程起商店可能直接卖 ★2 伙伴'],
  'shop.star2Chance': ['出精良的几率', '商店每个位置是 ★2 的几率'],
  'shop.star3FromSegment': ['商店出史诗从第几段', '从第几段旅程起商店可能直接卖 ★3 伙伴'],
  'shop.star3Chance': ['出史诗的几率', '商店每个位置是 ★3 的几率'],
  'shop.starDiscount': ['★2 折扣', '★2 售价 = 2 张 ★1 的价钱 × 这个折扣'],
  'shop.star3Discount': ['★3 折扣', '★3 售价 = 对应张数 ★1 的价钱 × 这个折扣'],
  'economy.trainBase': ['修行基础价', '商店里「修行」（主角升级）的起价'],
  'economy.trainPerLevel': ['修行每级加价', '主角每高一级，修行贵多少'],
  'economy.trainStep': ['修行每次涨价', '每修行一次，下次贵多少'],
  'economy.refinePrice': ['秘宝精炼价格', '精炼（升级）一个秘宝的起价'],
  'economy.refineStep': ['精炼每次涨价', '每精炼一次，下次贵多少'],
  'economy.priceGrowth': ['伙伴每段涨价', '每往后一段，伙伴价格涨百分之几（0.015 = 1.5%）'],
  'economy.priceGrowthMax': ['伙伴涨价上限', '伙伴最多涨到原价的 1 + N 倍'],
  'economy.storyGoldMul': ['故事模式金币倍率', '故事模式里所有金币收入 ×N'],
  'flow.classicExtras': ['经典每段可去地点数', '经典模式每段旅程能去几个非战斗地点（商店、宝箱等）'],
  'flow.storyExtras': ['故事每段可去地点数', '故事模式每段旅程能去几个非战斗地点'],
  'flow.eliteEveryFrom': ['经典偶数段精英起点', '经典模式从第几段起偶数段也有精英（99 = 不出）'],
  'flow.classicPower': ['经典敌人强度基准', '经典模式敌人整体强度'],
  'flow.storyPower': ['故事敌人强度基准', '故事模式敌人整体强度'],
  'flow.classicRamp': ['经典强度爬升', '经典模式敌人随段数变强的速度'],
  'flow.storyRamp': ['故事强度爬升', '故事模式敌人随章节变强的速度'],
  'flow.storyEaseRamp': ['故事难度加成·加满段数', '故事模式的难度加成（各难度的「故事模式减压」）从开头逐步生效，到第几段加满；越小前期越难'],
  'flow.rematchEase': ['再战削弱', '输给同一场野怪 / 精英两次起，每再输一次它的生命和效果 -N%'],
  'flow.rematchMax': ['再战削弱·最多几档', '同一场敌人最多削弱几档'],
  'flow.storyHpK': ['故事敌人血量系数', '故事模式敌人主角血量 ×N'],
  'curve.classicBase': ['经典曲线·起点', '敌人强度 = 起点 + 斜率 × 段数 − 弯曲 × 段数²'],
  'curve.classicSlope': ['经典曲线·斜率', '每段敌人变强多少'],
  'curve.classicBend': ['经典曲线·弯曲', '越大后期涨得越慢'],
  'curve.storyBase': ['故事曲线·起点', '同上，故事模式'],
  'curve.storySlope': ['故事曲线·斜率', '每章敌人变强多少'],
  'curve.storyBend': ['故事曲线·弯曲', '越大后期涨得越慢'],
  'curve.wildOff': ['野怪强度偏移', '野怪比本段基准弱多少（负数 = 更弱）'],
  'curve.eliteOff': ['精英强度偏移', '精英比本段基准弱多少'],
  'curve.bossOff': ['首领强度偏移', '首领比段末基准强多少；和野怪差得越多，打完首领后越显得轻松'],
  'poison.decayFrom': ['剧毒衰减·起始层数', '剧毒超过几层后，每次发作会衰减'],
  'poison.decayPct': ['剧毒衰减·比例 %', '每次发作衰减百分之几（越大越难滚雪球）'],
  'saturate.at': ['饱和·起点', '敌人强度超过它（等级、格子、秘宝都到顶）才开始换算'],
  'saturate.power': ['饱和·效果加成', '每 1 点溢出强度换成全体效果 +%'],
  'saturate.hp': ['饱和·生命', '每 1 点溢出强度换成生命 ×(1+此值)'],
  'calibrate.k': ['敌人校准·候选数', '每场生成几个候选敌人互相比强弱（1 = 不校准，完全随机）'],
  'calibrate.seeds': ['敌人校准·每对场数', '候选之间每对打几场'],
  'calibrate.keySeeds': ['敌人校准·关键战每对场数', '首领、擂台、塔主的候选之间每对打几场（越多排得越准，越慢）'],
  'enemyTheme.min': ['敌人卡组·主题下限', '主题卡占格比例低于它时加重主题权重，避免抽成散沙'],
  'enemyTheme.max': ['敌人卡组·主题上限', '主题卡占格比例到它后不再偏向主题，避免协同拉满'],
  'calibrate.tplPick': ['敌人校准·首领模板取哪档', '首领 / 擂台 / 塔主用固定阵容模板，候选里取哪档（0.5 = 中间）'],
  'calibrate.tplTower': ['敌人校准·高塔模板强度修正', '高塔塔主用固定阵容时额外加减的强度（负数 = 更容易）'],
  'calibrate.vetoT': ['敌人校准·克制离群阈值', '关键战对手对某一流派明显专克或白给（难度分偏离平均超过这个值）就换相邻候选；0 = 关闭'],
  'calibrate.elitePick': ['敌人校准·精英取哪档', '经典 / 故事的精英在候选里取哪档（0.5 = 中间，越大越难）'],
  'calibrate.pick': ['敌人校准·取哪档', '0 取最弱的候选、1 取最强的；0.75 = 偏难但去掉最极端的'],

  'skills.activePrice': ['主动技能价格', '技能商店里主动技能卡的价格'],
  'skills.passivePrice': ['被动技能价格', '技能商店里被动技能卡的价格'],
  'skills.perSeg': ['技能每段涨价', '每往后一段，技能贵多少'],
  'skills.towerMul': ['高塔技能价格倍率', '高塔里技能价格 ×N'],
  'lamp.max': ['随身灯器上限', '高塔里最多带几盏灯器'],
  'lamp.offer': ['灯器选项数', '每次给几盏灯器挑'],
  'lamp.xpWild': ['灯器经验·野怪', '打野怪灯器得多少经验'],
  'lamp.xpElite': ['灯器经验·精英', '打精英灯器得多少经验'],
  'lamp.xpBoss': ['灯器经验·塔主', '打塔主灯器得多少经验'],
  'lamp.upGold': ['添灯油价格', '花金币给灯器加经验的价格'],
  'lamp.offerEvery': ['送灯器间隔', '每几层塔主送一次灯器'],
  'lamp.startLanterns': ['开局引魂灯', '高塔开局送几盏引魂灯'],
  'lamp.summonMul': ['引魂召唤价格倍率', '用引魂灯召唤伙伴时要付的买价 ×N'],
  'workshop.upMul': ['工坊升星价格倍率', '灯火工坊付费升星 = 买价 × N'],
  'workshop.enchEvery': ['工坊附魔间隔', '每几段旅程工坊能附魔一次'],
  'workshop.lanternMax': ['引魂灯上限', '最多攒几盏引魂灯'],
  'workshop.lanternStartEasy': ['简单开局引魂灯', '简单 / 普通开局送几盏'],
  'workshop.eliteLantern': ['精英掉引魂灯几率', '打赢精英掉一盏引魂灯的几率'],
  'workshop.lanternPrice': ['引魂灯价格', '在工坊买一盏引魂灯的价格'],
  'workshop.summonT3Level': ['召唤出史诗的等级', '主角达到几级后召唤可能出史诗伙伴'],
  'workshop.summonOffers': ['召唤选项数', '召唤时给几个伙伴挑'],
  'shard.need': ['传说碎片合成数', '几片同名碎片合成一个传说伙伴'],
  'shard.eliteChance': ['精英掉碎片几率', '打赢精英掉一片碎片的几率'],
  'shard.hardEliteMul': ['困难起精英掉率倍率', '困难及以上，上面的掉率 ×N'],
  'shard.price': ['商人碎片价格', '特殊商人卖一片碎片的价格'],
  'shard.perSeg': ['碎片每段涨价', '每往后一段，碎片贵多少'],
  'shard.merchantMax': ['商人碎片数', '特殊商人一次最多卖几片'],
  'shard.trade': ['碎片换取数', '几片任意碎片换一片指定的'],
  'merchant.epicMul': ['商人史诗价格倍率', '特殊商人卖史诗伙伴的价格 ×N'],
  'merchant.relicMul': ['商人秘宝价格倍率', '特殊商人卖秘宝的价格 ×N'],
  'merchant.relic3Mul': ['商人史诗秘宝倍率', '特殊商人卖史诗秘宝的价格 ×N'],
  'merchant.stay': ['商人停留场数', '特殊商人出现后停留几场'],
  'merchant.fromSegment': ['商人出现起始段', '从第几段起特殊商人可能出现'],
  'merchant.eliteMul': ['精英后商人几率倍率', '打赢精英后商人出现几率 ×N'],
  'merchant.bossMul': ['首领后商人几率倍率', '打赢首领 / 擂台后商人出现几率 ×N'],
  'enchant.perfectChance': ['附魔完美几率', '附魔数值直接取区间最高的几率'],
  'enchant.worstChance': ['附魔最差几率', '附魔数值取区间最低的几率'],
  'enchant.mysteryPrice': ['神秘附魔价格', '随机效果、随机档次的神秘附魔价格'],
};

/** 高塔：沿用原来的中文名，补一句说明 */
const TOWER: Record<string, Info> = {
  floorSlope: ['每层强度增长', '每往上一层，敌人强度 ×N'], wildPower: ['野怪强度偏移', '野怪比本层基准弱多少（负数更弱）'], elitePower: ['精英强度偏移', '精英比基准强多少'], bossPower: ['塔主强度偏移', '塔主比基准强多少'],
  alertPerFight: ['惊动·每场强度 +', '同一层每多打一场，怪物变强多少'], alertCap: ['惊动·强度上限', '惊动最多加多少'], goldDropPerFight: ['惊动·每场金币 −', '同一层每多打一场，金币少几成'], goldMin: ['惊动·金币最低', '金币最多降到几成'],
  goldPerFloor: ['每层金币 +', '每往上一层金币多百分之几'], pricePerFloor: ['每层价格 +', '每往上一层商品贵百分之几'],
  xpWild: ['伙伴经验·野怪', ''], xpElite: ['伙伴经验·精英', ''], xpBoss: ['伙伴经验·塔主', ''], xpLose: ['伙伴经验·输了', ''],
  levelPct: ['伙伴每级效果 +%', '伙伴每升一级，效果数值多百分之几'], poolKeep: ['卖出经验保留', '卖掉伙伴时它的经验有几成留进经验池'], poolPerFight: ['经验池每场分出', '每场从经验池分给等级最低伙伴多少经验'],
  joinLvBehind: ['新伙伴落后等级', '新伙伴入队等级 = 阵上平均等级 − N'], boardRaceWeight: ['同种族出现权重', '阵上已有 2 个以上的种族在商店出现的权重'], maxLevel: ['伙伴最高等级', ''],
  cyclePower: ['轮回强度 +', '每多一轮轮回，敌人强度加多少'], zonePress: ['每区效果 +%', '每往上一个区，敌人效果多百分之几'], zoneHp: ['每区血量 +', '每往上一个区，敌人血量多几成'],
  sandPerFloor: ['星砂·每层', ''], sandFloorMul: ['星砂·层数系数', '每层星砂额外 + 层数 × 这个系数'], sandZoneBoss: ['星砂·区首领', ''], sandTrial: ['星砂·试炼层', ''],
  zoneBossPower: ['区首领强度 +', '每 10 层的区首领比普通塔主多多少强度（负数 = 往回收）'], zoneBossEffect: ['区首领效果 ±%', '区首领额外效果百分比（负数 = 减弱）'], zoneBossP2Hp: ['区首领真身生命倍率', '区首领第二形态的生命 ×N'], p2Hp: ['困难塔主真身生命倍率', '困难难度塔主第二形态的生命 ×N'],
  gearWild: ['器物掉率·野怪', ''], gearElite: ['器物掉率·精英', ''], gearBoss: ['器物掉率·塔主', ''],
  pressFrom: ['威压起始层', '从第几层起敌人额外变强'], pressLinear: ['威压·线性', '效果加成 = 线性 × 超出层数 + 平方 × 超出层数²'], pressQuad: ['威压·平方', ''],
  hpGrowth: ['敌人血量每层倍率', ''], hpFrom: ['血量增长起始层', ''],
  goldQualBase: ['传说品质·基础率', ''], goldQualPer: ['传说品质·每层 +', ''], goldQualMax: ['传说品质·上限', ''],
  purpleQualBase: ['史诗品质·基础率', ''], purpleQualPer: ['史诗品质·每层 +', ''], purpleQualMax: ['史诗品质·上限', ''],
  blueQualBase: ['精良品质·基础率', ''], blueQualPer: ['精良品质·每层 +', ''], blueQualMax: ['精良品质·上限', ''],
};

/** 高塔各类敌人的额外加成 */
const BOOST: Record<string, Info> = {
  wildEff: ['野怪额外效果 +%', '第 1 层没有，到第 10 层加满'], wildHp: ['野怪额外生命倍率', '第 1 层没有，到第 10 层加满'],
  eliteEff: ['精英额外效果 +%', '第 1 层没有，到第 10 层加满'], eliteHp: ['精英额外生命倍率', '第 1 层没有，到第 10 层加满'],
  bossEff: ['塔主额外效果 +%', '普通塔主，区首领不算；到第 10 层加满'], bossHp: ['塔主额外生命倍率', '普通塔主，区首领不算；到第 10 层加满'],
};

/** 难度：每个难度下的键 */
const DIFF: Record<string, Info> = {
  power: ['敌人强度倍率', '敌人等级 / 格子 / 星级的基准 ×N'], hp: ['敌人血量倍率', '敌人主角生命 ×N'], flowHp: ['后期血量加厚', '越往后敌人血量额外越厚，满进度时 ×(1 + N)'],
  flowStoryEase: ['故事模式减压·新流程', '同「故事模式减压」，只对新流程的存档生效（负数 = 敌人更强）'],
  storyEase: ['故事模式减压', '故事路程长，敌人强度相应减一点（负数 = 敌人更强）'], classicHarder: ['经典模式加压', '经典模式敌人额外加强'], bossEase: ['首领减压', '首领品质高，人数相应减少'],
  extraUnits: ['敌人额外格子', '敌人多几个伙伴位置（负数 = 更少）'], star: ['敌人升星加成', '敌人伙伴升星的几率加成'], relics: ['敌人额外秘宝', '敌人多带几个秘宝'], gold: ['金币倍率', '你的所有金币收入 ×N'],
  enchantBuys: ['每次最多买附魔', '逛一次商店 / 附魔工坊最多买几个附魔'], potions: ['一局最多喝药剂', '一局最多喝几瓶生命药剂'], relicChoices: ['秘宝选项数', '宝箱 / 精英 / 首领给几个秘宝挑'], lives: ['信心', '输一场扣 1 点，扣光结束'], merchant: ['特殊商人几率', '每赢一场后特殊商人出现的几率'],
};
const NODE: Record<string, string> = { wild: '野怪', elite: '精英', shop: '商店', enchanter: '附魔工坊', event: '奇遇', training: '训练场', treasure: '宝箱' };
const DIFF_NAME: Record<string, string> = { easy: '简单', normal: '普通', hard: '困难', nightmare: '噩梦', hell: '地狱' };

export interface FieldInfo { group: string; label: string; help: string }

/** path 形如 config.reward.wildGold / config.difficulty.hard.nodes.elite / enchant.haste.2.0 */
export function describePath(path: string): FieldInfo {
  const [root, ...rest] = path.split('.');
  const key = rest.join('.');
  if (root === 'enchant') {
    const [k, lv, i] = rest;
    const lvName = ELV[Number(lv)] ?? lv;
    const lo = i === '0' ? '最低' : i === '1' ? '最高' : '';
    if (k === 'share') return { group: '附魔', label: `${lvName}附魔转化比例·${lo}`, help: '剧毒 / 燃烧 / 治疗 / 护甲附魔：把伙伴主效果的这个比例转成附魔效果' };
    if (k === 'hasteCount') return { group: '附魔', label: `${lvName}疾风附魔·加速几个`, help: '加速几个相邻伙伴' };
    if (k === 'haste' || k === 'slow' || k === 'freeze') {
      const n = { haste: '疾风（加速）', slow: '迟缓（减速）', freeze: '寒霜（冰冻）' }[k];
      return { group: '附魔', label: `${lvName}${n}·${lo}秒数`, help: '每次施加的秒数在最低～最高之间随机' };
    }
    if (k === 'price') return { group: '附魔', label: `${lvName}附魔价格`, help: '' };
    if (k === 'mysteryWeights') return { group: '附魔', label: `神秘附魔出${lvName}档权重`, help: '数字越大越容易出这个档次' };
    const f = FIXED[path];
    return { group: '附魔', label: f?.[0] ?? key, help: f?.[1] ?? '' };
  }
  if (rest[0] === 'difficulty') {
    const d = DIFF_NAME[rest[1]] ?? rest[1];
    if (rest[2] === 'nodes') return { group: `难度 · ${d}`, label: `路线上${NODE[rest[3]] ?? rest[3]}多少`, help: '这种地点出现的权重倍率（1 = 标准，越大越常见）' };
    const f = DIFF[rest[2]];
    return { group: `难度 · ${d}`, label: f?.[0] ?? rest[2], help: f?.[1] ?? '' };
  }
  if (rest[0] === 'tower') {
    const f = rest[1] === 'boost' ? BOOST[rest[2]] : TOWER[rest[1]];
    return { group: '高塔远征', label: f?.[0] ?? rest[1], help: f?.[1] ?? '' };
  }
  if (rest[0] === 'partnerPrice') return { group: '商店与价格', label: `${TIER[Number(rest[1])]}伙伴价格`, help: '伙伴买价 = 这个价格 + 体型加价' };
  if (rest[0] === 'sizePrice') return { group: '商店与价格', label: `${SIZE[rest[1]]}伙伴加价`, help: '体型越大越贵' };
  if (rest[0] === 'relicPrice') return { group: '商店与价格', label: `${TIER[Number(rest[1])]}秘宝价格`, help: '' };
  if (rest[0] === 'lamp' && rest[1] === 'xpNeed') return { group: '高塔远征', label: `灯器升到 ${Number(rest[2]) + 2} 级经验`, help: '灯器升到这一级需要的经验' };
  const f = FIXED[key];
  const group =
    rest[0] === 'reward' ? '战斗奖励'
    : ['shop', 'economy'].includes(rest[0]) || /^(shop|potion|exp|refresh|sell)/.test(rest[0]) ? '商店与价格'
    : ['flow', 'curve'].includes(rest[0]) ? '敌人强度曲线'
    : rest[0] === 'skills' ? '技能'
    : rest[0] === 'lamp' ? '高塔远征'
    : ['workshop', 'shard', 'merchant'].includes(rest[0]) ? '灯火工坊 / 传说碎片 / 特殊商人'
    : '基础';
  return { group, label: f?.[0] ?? key, help: f?.[1] ?? '' };
}

/** 伙伴数值字段的说明 */
export const PARTNER_HELP: Record<string, string> = {
  cd: '每隔几秒出手一次；越小越快',
  durability: '出手这么多次后自毁（机械常见）；空 = 不会自毁',
  crit: '每次出手打出暴击（效果翻倍）的几率',
};
