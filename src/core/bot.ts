import { zoneIndex } from '../data/towerZones';
import { smartArrange } from './arrange';
import { Rng } from './rng';
import { evoChoices } from './evolve';
// 电脑玩家：对战模式里的本地对手。skill 0 = 新手（随手买）、1 = 老手、2 = 大师（凑合成、凑种族、换掉弱卡）
import { Battle } from './battle';
import { SKILL_MAP } from '../data/skills';
import type { Game, ShopItem } from './run';
import { partnerDef } from '../data/partners';
import { BUILTIN_CHAMPIONS } from '../data/champions';
import { RELIC_MAP } from '../data/relics';
import { CONFIG } from './config';
import type { Placed } from './types';

export type BotSkill = 0 | 1 | 2;

/** 发展方向（大模型给的）：偏好的种族、想要的伙伴 */
export interface BotPrefer {
  races?: string[];
  ids?: string[];
}

/** 一个伙伴的粗略强度（品质 × 星级 × 体型） */
const unitPower = (u: Placed) => {
  const d = partnerDef(u.defId);
  return (1 + d.tier * 0.6) * (u.star === 1 ? 1 : u.star === 2 ? 1.9 : 4) * (d.size === 's' ? 1 : d.size === 'm' ? 1.7 : 2.6);
};

function majorityRace(g: Game): string | null {
  const n: Record<string, number> = {};
  for (const u of g.allUnits()) {
    const r = partnerDef(u.defId).race;
    if (r !== 'neutral') n[r] = (n[r] ?? 0) + 1;
  }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best[0] : null;
}

/** 商品对电脑的吸引力（越大越想买；<0 不买） */
function itemScore(g: Game, it: ShopItem, skill: BotSkill, prefer?: BotPrefer): number {
  if (it.sold) return -1;
  if (skill === 0) return g.rng.next() * 10;
  switch (it.type) {
    case 'partner': {
      const d = partnerDef(it.id);
      let s = 4 + d.tier * 2 + (it.star ?? 1) * 3 + (d.legend ? 12 : 0);
      const copies = g.allUnits().filter((u) => u.defId === it.id && u.star === 1).length;
      if (prefer?.races?.includes(d.race)) s += 4;
      if (prefer?.ids?.includes(d.id)) s += 6;
      if (skill === 2) {
        s += copies * 4; // 凑三连升星
        const maj = majorityRace(g);
        if (maj && d.race === maj) s += 3;
        if (d.cd === undefined && !d.triggers?.length) s -= 2;
      }
      return s;
    }
    case 'relic': return g.s.relics.includes(it.id) || (g.s.relics.length < g.relicSlots && !g.relicTierFull(RELIC_MAP[it.id]?.tier ?? 1)) ? 9 : -1;
    case 'enchant': return g.s.board.length ? 6 + (it.lv ?? 1) : -1;
    case 'mystery': return g.s.board.length ? 5 : -1;
    // 修行（商店常驻）：只用多出来的钱买，别挤掉买伙伴的钱
    case 'exp': return it.id === 'exp_service' ? -1 : g.s.level < 8 ? 5 : 1;
    case 'potion': return g.s.gold >= g.priceOf(it) + 6 ? 3 : -1;
    case 'item': return skill === 2 && it.id === 'whet' ? 6 : -1;
    case 'stone': return g.ascendable().length > (g.s.stones ?? 0) ? 10 : skill >= 1 ? 4 : -1;
    // 传说碎片：已经攒了的优先（越接近合成越值），否则有余钱才买
    case 'shard': { const n = g.s.shards?.[it.id] ?? 0; return skill < 1 ? -1 : n > 0 ? 9 + n * 3 : g.s.gold >= g.priceOf(it) + 8 ? 6 : 2; }
    case 'lantern': return skill >= 1 && g.s.gold >= g.priceOf(it) + 10 ? 2 : -1;
  }
  return -1;
}

/** 把手上的附魔用掉：给最强的伙伴 */
function useEnchant(g: Game) {
  if (!g.s.pendingEnchant) return;
  const best = [...g.s.board].sort((a, b) => unitPower(b) - unitPower(a));
  for (const u of best) if (g.applyEnchant(u.uid) === 'ok') break;
  g.s.pendingEnchant = undefined;
  g.s.pendingEnchantLv = undefined;
}

/** 背包里的强化石直接用在最强伙伴身上 */
function useItems(g: Game) {
  const items = g.s.items ?? [];
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i] === 'whet' && g.s.board.length) {
      const best = [...g.s.board].sort((a, b) => unitPower(b) - unitPower(a))[0];
      g.useItem(i, best.uid);
    } else if (items[i] === 'armor_scroll') g.useItem(i);
  }
}

/** 整理阵容：仓库里的伙伴尽量上阵；大师会把弱卡换成强卡 */
export function botArrange(g: Game, skill: BotSkill) {
  botAscend(g);
  g.autoUnlock();
  for (const u of [...g.s.bench]) g.autoPlace(u.uid);
  if (skill === 0) return;
  // 仓库里比阵上最弱的强很多：先把弱的放回仓库，强的放得下就换上，放不下就换回来
  for (let guard = 0; guard < 6 && g.s.bench.length; guard++) {
    const benchBest = [...g.s.bench].sort((a, b) => unitPower(b) - unitPower(a))[0];
    const boardWorst = [...g.s.board].sort((a, b) => unitPower(a) - unitPower(b))[0];
    if (!boardWorst || unitPower(benchBest) <= unitPower(boardWorst) * 1.25) break;
    if (!g.toBench(boardWorst.uid)) break;
    if (!g.autoPlace(benchBest.uid)) {
      g.autoPlace(boardWorst.uid);
      break;
    }
    for (const u of [...g.s.bench]) g.autoPlace(u.uid);
  }
  // 熟练机器人：按联动重新布阵（模拟会摆位置的玩家）
  if (skill >= 2 && g.s.board.length > 1) g.s.board = smartArrange(g.s.board, new Set(g.s.cells), new Rng(g.s.nextUid * 7919 + g.s.segment));
  // 仓库太满时卖掉最弱的
  while (g.s.bench.length > 6) {
    const worst = [...g.s.bench].sort((a, b) => unitPower(a) - unitPower(b))[0];
    g.sell(worst.uid);
  }
}

/** 在商店里花钱 */
export function botShop(g: Game, skill: BotSkill, prefer?: BotPrefer) {
  const ph = g.s.phase;
  if (ph.kind !== 'shop') return;
  if (skill >= 1 && g.skill.shopDiscount && !g.skillBlock()) g.useSkill();
  for (let round = 0; round < 3; round++) {
    const ph2 = g.s.phase;
    if (ph2.kind !== 'shop') return;
    const order = ph2.items.map((it, i) => ({ i, s: itemScore(g, it, skill, prefer) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s);
    let bought = false;
    for (const { i } of order) {
      const it = ph2.items[i];
      if (it.sold || g.s.gold < g.priceOf(it)) continue;
      const r = g.buy(i);
      if (r === 'ok') bought = true;
      g.cancelRelic();
      useEnchant(g);
    }
    botArrange(g, skill);
    // 老手 / 大师：钱多就刷新一次再买
    const cost = g.refreshCost();
    if (skill >= 1 && g.s.gold >= cost + 4 && round < 2) g.refreshShop();
    else if (!bought) break;
  }
  useItems(g);
  if (skill >= 1 && g.skill.nextBattle && !g.skillBlock()) g.useSkill();
  botArrange(g, skill);
}

/** 新流程：逛常驻商店 / 特殊商人，买完回地图 */
function botShopAndLeave(g: Game, skill: BotSkill, prefer?: BotPrefer) {
  botShop(g, skill, prefer);
  if (g.s.phase.kind === 'shop') g.leaveShop();
  botArrange(g, skill);
}

/** 灯火工坊：每打完一场进来一次——免费升级、钱多再付费升级、有引魂灯就召唤、附魔台买附魔和药剂 */
function botWorkshop(g: Game, skill: BotSkill, prefer?: BotPrefer) {
  if (!g.openWorkshop()) return;
  const best1 = () => g.upgradable().sort((a, b) => unitPower(b) - unitPower(a))[0];
  while ((g.s.freeUps ?? 0) > 0) {
    const u = best1();
    if (!u || g.wsUpgrade(u.uid, true)) break;
  }
  if (skill >= 2) {
    const u = g.upgradable().filter((x) => g.s.board.includes(x)).sort((a, b) => unitPower(b) - unitPower(a))[0];
    if (u && g.s.gold >= g.upgradePrice(u.defId) + 10) g.wsUpgrade(u.uid, false);
  }
  if (skill >= 1 && (g.s.lanterns ?? 0) > 0) {
    const cands = g.summonTags().flatMap((t) => g.summonOffers(t.id).map((id) => ({ tag: t.id, id })));
    const pick = cands.filter((c) => g.summonPrice(c.id) <= g.s.gold - 2).sort((a, b) => partnerDef(b.id).tier - partnerDef(a.id).tier || (prefer?.races?.includes(partnerDef(b.id).race) ? 1 : 0) - (prefer?.races?.includes(partnerDef(a.id).race) ? 1 : 0))[0];
    if (pick) g.summon(pick.tag, pick.id);
  }
  // 传说碎片：能合成就合成；差 1 片且有 2 片别的就换
  if (skill >= 1) {
    const S = CONFIG.shard;
    for (const [id, n] of Object.entries(g.s.shards ?? {})) if (n >= S.need) g.craftLegend(id);
    const m = g.s.shards ?? {};
    const tot = Object.values(m).reduce((a, b) => a + b, 0);
    const near = Object.entries(m).filter(([id, n]) => n === S.need - 1 && g.legendPool().some((d) => d.id === id))[0];
    if (near && tot - near[1] >= S.trade) { g.tradeShard(near[0]); g.craftLegend(near[0]); }
  }
  if (g.openWsEnchant()) {
    botShop(g, skill, prefer);
    if (g.s.phase.kind === 'shop') g.leaveShop();
  }
  g.leaveWorkshop();
  botArrange(g, skill);
}

/** 经典模式里走一步（选路线、打架、拿奖励、逛商店） */
/** 电脑用升华石：给最强的一对精良 */
export function botAscend(g: Game) {
  while ((g.s.stones ?? 0) > 0) {
    const ids = g.ascendable();
    if (!ids.length) return;
    const pw = (id: string) => Math.max(...g.allUnits().filter((u) => u.defId === id).map(unitPower));
    if (!g.ascend(ids.sort((a, b) => pw(b) - pw(a))[0])) return;
  }
}

/** 电脑装器物：从强到弱给阵上伙伴装满 */
export function botGear(g: Game) {
  const bag = g.s.gearBag;
  if (!bag?.length) return;
  const order = [...g.s.board].sort((a, b) => unitPower(b) - unitPower(a));
  for (const u of order) {
    while (bag.length && (u.gear?.length ?? 0) < g.gearSlots(u)) {
      const best = [...bag].sort((a, b) => b.q - a.q || b.lv - a.lv)[0];
      g.equipGear(u.uid, best.id);
    }
  }
}

/** 技能商店：按队伍打法挑一个，钱有富余就学（栏位满了不换） */
function botBuySkill(g: Game) {
  const s = g.s;
  const kinds = new Map<string, number>();
  for (const u of s.board) for (const a of partnerDef(u.defId).actions) kinds.set(a.kind, (kinds.get(a.kind) ?? 0) + 1);
  const poison = kinds.get('poison') ?? 0, burn = kinds.get('burn') ?? 0, atk = kinds.get('attack') ?? 0;
  const score = (id: string) => {
    switch (id) {
      case 'corrode': case 'swift': case 'plague': return poison >= 3 ? 10 + poison : 0;
      case 'scorch': return burn >= 3 ? 10 + burn : 0;
      case 'keen': return atk >= 3 ? 6 + atk / 2 : 1;
      case 'war': return 7;
      case 'guard': case 'mend': return 5;
      case 'frost': return 6;
      case 'focus': return 4;
      default: return 2;
    }
  };
  // 战后三选一：挑分最高、栏位还空的那个
  if (s.skillPick) {
    const free = s.skillPick.offers.filter((id) => { const d = SKILL_MAP[id]; return d && (d.kind === 'active' ? (s.learnA?.length ?? 0) < 1 : (s.learnP?.length ?? 0) < 2); }).sort((a, b) => score(b) - score(a));
    if (free[0] && score(free[0]) >= 3) g.pickSkill(free[0]);
    else g.skipSkillPick();
    return;
  }
  const bought = s.skillShop?.bought ?? [];
  const offers = g.skillOffers().filter((id) => !bought.includes(id)).sort((a, b) => score(b) - score(a));
  for (const id of offers) {
    const d = SKILL_MAP[id];
    const full = d.kind === 'active' ? (s.learnA?.length ?? 0) >= 1 : (s.learnP?.length ?? 0) >= 2;
    if (full || score(id) < 3 || s.gold < g.skillPrice(id) + 4) continue;
    if (!g.buySkill(id)) return;
  }
}

/** 高塔每个区更想点亮的灯器（区规则：熔岩→避火、毒沼→避毒、齿轮→破甲、书库→定神、塔顶→护心） */
const ZONE_LAMP = [['lt_edge'], ['lt_firewall', 'lt_edge'], ['lt_antidote'], ['lt_pierce'], ['lt_steady'], ['lt_heart', 'lt_edge']];
const LAMP_PREF = ['lt_edge', 'lt_pierce', 'lt_heart', 'lt_antidote', 'lt_steady', 'lt_firewall', 'lt_grievous'];

/** 高塔的灯火工坊：挑灯器、按区换灯、钱多添灯油、有引魂灯就召唤 */
function botTowerWorkshop(g: Game, skill: BotSkill, prefer?: BotPrefer) {
  if (!g.openWorkshop()) return;
  const s = g.s;
  const zl = ZONE_LAMP[zoneIndex(g.floor)] ?? [];
  if (s.lampOffer?.length) {
    const want = [...s.lampOffer].sort((a, b) => (zl.includes(b) ? 1 : 0) - (zl.includes(a) ? 1 : 0) || LAMP_PREF.indexOf(a) - LAMP_PREF.indexOf(b))[0];
    const l = s.lamps ?? [];
    if (l.length < CONFIG.lamp.max) g.pickLamp(want);
    else if (skill >= 1) {
      // 带满了：换掉等级最低的那盏（不是这一区要用的）
      const worst = l.map((t, i) => ({ t, i })).filter((x) => !zl.includes(x.t.id)).sort((a, b) => a.t.lv - b.t.lv)[0];
      if (worst && worst.t.lv <= 2) g.pickLamp(want, worst.i); else g.skipLampOffer();
    } else g.skipLampOffer();
  }
  const l = s.lamps ?? [];
  if (skill >= 1 && l.length) {
    const best = l.map((t, i) => ({ t, i })).sort((a, b) => (zl.includes(b.t.id) ? 10 : 0) + b.t.lv - (zl.includes(a.t.id) ? 10 : 0) - a.t.lv)[0];
    g.setLamp(best.i);
  }
  if (skill >= 2 && g.activeLamp && g.s.gold >= g.lampUpPrice() + 30) g.lampUp();
  if (skill >= 1 && (s.lanterns ?? 0) > 0) {
    const cands = g.summonTags().flatMap((t) => g.summonOffers(t.id).map((id) => ({ tag: t.id, id })));
    const pick = cands.filter((c) => g.summonPrice(c.id) <= g.s.gold - 8).sort((a, b) => partnerDef(b.id).tier - partnerDef(a.id).tier || (prefer?.races?.includes(partnerDef(b.id).race) ? 1 : 0) - (prefer?.races?.includes(partnerDef(a.id).race) ? 1 : 0))[0];
    if (pick) g.summon(pick.tag, pick.id);
  }
  g.leaveWorkshop();
}

export function botStep(g: Game, skill: BotSkill, prefer?: BotPrefer) {
  botAscend(g);
  // ★3 进化：电脑总选第一条（破军）
  g.syncEvo();
  for (const uid of [...(g.s.pendingEvo ?? [])]) {
    const f = g.findUnit(uid);
    if (f) g.chooseEvo(uid, evoChoices(partnerDef(f.unit.defId))[0]);
  }
  botGear(g);
  g.autoUnlock();
  const ph = g.s.phase;
  if (ph.kind === 'map' && g.isTower) {
    // 爬塔：先在本层打几场、逛商店，够强了再挑战塔主；输了多练两场
    if (g.s.wsVisit !== g.s.stats.battles) { g.s.wsVisit = g.s.stats.battles; botTowerWorkshop(g, skill, prefer); }
    const n = g.s.floorFights ?? 0;
    const want = 3 + 2 * Math.min(3, g.s.loseStreak ?? 0);
    const opts = g.s.options;
    const shops = g.s.floorShops ?? 0;
    const pick = shops < Math.floor((n + 1) / 2) && opts.includes('shop') ? 'shop' : n < want ? (n % 2 === 1 && skill >= 1 ? 'elite' : 'wild') : opts.includes('training') ? 'training' : 'arena';
    g.chooseNode(pick, [], BUILTIN_CHAMPIONS);
  } else if (ph.kind === 'map' && g.newFlow) {
    // 新流程：每次换货都逛一下商店；特殊商人来了就看看；先用掉去别处的次数，再打清单，最后挑战擂台 / 首领
    // 特殊商人有传说伙伴：钱够就买，不够先攒着（这一轮不逛商店）
    const m = g.s.merchant;
    const legend = skill >= 1 ? m?.items.find((it) => it.type === 'shard' && !it.sold) : undefined;
    if (m && skill >= 1 && (legend ? g.s.gold >= legend.price : !m.seen)) {
      g.openMerchant();
      return botShopAndLeave(g, skill, prefer);
    }
    if (skill >= 1 && g.hasSkillShop && g.s.segment >= 1) botBuySkill(g);
    if (g.s.wsVisit !== g.s.stats.battles) { g.s.wsVisit = g.s.stats.battles; botWorkshop(g, skill, prefer); }
    if (!g.s.store) {
      g.openStore();
      // 差一场战斗的钱就能买：这次先不逛
      if (legend && skill >= 2 && legend.price - g.s.gold <= 14) { g.leaveShop(); return; }
      return botShopAndLeave(g, skill, prefer);
    }
    const opts = g.s.options;
    const side = (['treasure', 'training', 'enchanter', 'event'] as const).find((t) => opts.includes(t));
    const fight = opts.find((t) => t === 'wild') ?? opts.find((t) => t === 'elite');
    const goal = opts.find((t) => t === 'arena' || t === 'boss');
    const pick = side && !(g.s.segment === 0 && g.s.step === 0) && (g.s.extras ?? 0) > 0 ? side : fight ?? goal ?? side ?? opts[0];
    g.chooseNode(pick, [], BUILTIN_CHAMPIONS);
  } else if (ph.kind === 'map') {
    const pref = skill === 0 ? g.rng.sample(g.s.options, g.s.options.length) : [...g.s.options].sort((a, b) => PREF.indexOf(a) - PREF.indexOf(b));
    const pick = skill >= 1 && g.s.level < 3 && pref.includes('wild') ? 'wild' : pref[0];
    g.chooseNode(pick, [], BUILTIN_CHAMPIONS);
  } else if (ph.kind === 'battle') {
    const b = new Battle(g.playerLoadout(), ph.enemy, ph.seed);
    g.finishBattle(b.runToEnd() === 0);
  } else if (ph.kind === 'reward') {
    if (g.s.skillPick) botBuySkill(g);
    botTakeRelic(g, ph.relics);
    if (ph.capture.length) {
      const best = [...ph.capture].sort((a, b) => partnerDef(b).tier - partnerDef(a).tier)[0];
      g.takeCapture(best);
    }
    g.advance();
  } else if (ph.kind === 'shop') {
    botShop(g, skill, prefer);
    g.advance();
  } else if (ph.kind === 'event') {
    g.resolveEvent('notes');
    if (g.s.phase.kind === 'event' && !g.s.phase.result) g.resolveEvent('leave');
    useEnchant(g);
    g.advance();
  } else if (ph.kind === 'training') {
    const u = [...g.allUnits()].filter((x) => x.star === 1).sort((a, b) => unitPower(b) - unitPower(a))[0];
    if (u) g.trainUpgrade(u.uid);
    else if (g.newFlow) return g.leaveTraining(false);
    else g.trainExp();
    g.advance();
  } else if (ph.kind === 'treasure') {
    if (ph.stone && g.ascendable().length > (g.s.stones ?? 0)) g.takeTreasureStone();
    botTakeRelic(g, ph.relics);
    g.advance();
  } else if (ph.kind === 'story') {
    g.continueStory();
  } else if (ph.kind === 'forge') {
    // 词条工坊：给最强的伙伴提升品质，钱够就再洗练一次
    const u = [...g.s.board].sort((a, b) => unitPower(b) - unitPower(a))[0];
    if (u && skill >= 1 && (u.qual ?? 0) < 3 && g.s.gold >= g.forgeCost('upgrade', u) + 4) g.forge('upgrade', u.uid);
    g.advance();
  } else if (ph.kind === 'vsResult') {
    g.advance();
  }
  botArrange(g, skill);
}

const PREF = ['boss', 'arena', 'shop', 'wild', 'elite', 'forge', 'training', 'treasure', 'enchanter', 'event'];

/** 电脑拿秘宝：优先等级高的；带满了就换掉最低级、等级最低的那件 */
function botTakeRelic(g: Game, list: string[]) {
  if (!list.length) return;
  const id = [...list].sort((a, b) => (RELIC_MAP[b]?.tier ?? 1) - (RELIC_MAP[a]?.tier ?? 1))[0];
  if (g.takeRelic(id) === 'full') {
    const cand = g.relicReplaceable(id).filter((i) => (RELIC_MAP[g.s.relics[i]]?.tier ?? 1) <= (RELIC_MAP[id]?.tier ?? 1));
    const worst = cand.sort((a, b) => (RELIC_MAP[g.s.relics[a]]?.tier ?? 1) - (RELIC_MAP[g.s.relics[b]]?.tier ?? 1) || g.relicLevel(g.s.relics[a]) - g.relicLevel(g.s.relics[b]))[0];
    if (worst !== undefined && (RELIC_MAP[g.s.relics[worst]]?.tier ?? 1) < (RELIC_MAP[id]?.tier ?? 1)) g.replaceRelic(worst);
  }
  g.cancelRelic();
}
