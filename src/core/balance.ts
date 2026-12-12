// 平衡工具：伙伴强度评估 + 机器人整局模拟（数值调整工具和命令行共用）
import type { Loadout, Placed, Race, Star } from './types';
import { Battle } from './battle';
import { PARTNERS, partnerDef } from '../data/partners';
import { cellsAt, findSpot, unlockedSet } from './grid';
import { CONFIG, type Difficulty } from './config';
import { Game, basePrice, type GameMode } from './run';
import { BUILTIN_CHAMPIONS } from '../data/champions';
import { botStep } from './bot';

const SECONDS = 29.5; // 疲劳之前

/** 标准对照：我方 3 个普通攻击伙伴，敌方 3 个普通攻击伙伴，双方血量很高、只比 30 秒内的输出 */
const REF_ALLIES = ['mantis', 'iron_wolf'];
const REF_FOES = ['mantis', 'fire_fox', 'iron_wolf'];

function team(ids: string[], uid0: number, extra?: { id: string; star: Star }): Placed[] {
  const unl = unlockedSet(15);
  const board: Placed[] = [];
  let uid = uid0;
  // 被测伙伴放在中间，保证和对照伙伴相邻
  if (extra) {
    const spot = findSpot(board, unl, extra.id)!;
    board.push({ uid: uid++, defId: extra.id, star: extra.star, r: spot[0], c: spot[1] });
  }
  for (const id of ids) {
    const spot = findSpot(board, unl, id);
    if (spot) board.push({ uid: uid++, defId: id, star: 1, r: spot[0], c: spot[1] });
  }
  return board;
}

function lo(board: Placed[]): Loadout {
  return { name: '测试', icon: '', maxHp: 100000, board, effects: [], relicIds: [] };
}

function measure(mine: Placed[], seed: number) {
  const b = new Battle(lo(mine), lo(team(REF_FOES, 500)), seed);
  while (!b.over && b.t < SECONDS) b.step();
  return { dealt: 100000 - b.heroes[1].hp, taken: 100000 - b.heroes[0].hp };
}

export interface PartnerScore {
  id: string;
  name: string;
  race: Race;
  tier: number;
  star: Star;
  cells: number;
  price: number;
  /** 30 秒内多打出的伤害 + 少承受的伤害 */
  value: number;
  perCell: number;
  perGold: number;
}

/** 伙伴强度：加入标准阵容后，30 秒内"多打出的伤害 + 少承受的伤害" */
export function partnerScore(id: string, star: Star = 1, seeds = 4): PartnerScore {
  const def = partnerDef(id);
  let value = 0;
  for (let s = 1; s <= seeds; s++) {
    const base = measure(team(REF_ALLIES, 1), s);
    const withIt = measure(team(REF_ALLIES, 1, { id, star }), s);
    value += withIt.dealt - base.dealt + (base.taken - withIt.taken);
  }
  value = Math.round(value / seeds);
  const cells = cellsAt(def, 0, 0).length;
  const price = basePrice(def) * (star === 1 ? 1 : star === 2 ? 2 : 4);
  return { id, name: def.name, race: def.race, tier: def.tier, star, cells, price, value, perCell: Math.round(value / cells), perGold: Math.round(value / price) };
}

export function allPartnerScores(star: Star = 1): PartnerScore[] {
  return PARTNERS.filter((p) => !p.token).map((p) => partnerScore(p.id, star)).sort((a, b) => b.perCell - a.perCell);
}

// ───────── 机器人整局模拟 ─────────
export interface SimResult {
  runs: number;
  wins: number;
  avgTrophies: number;
  avgLevel: number;
  avgGoldLeft: number;
  avgGoldEarned: number;
  avgSegment: number;
  trophyHist: number[];
  lossBy: Record<string, number>;
}

/** 一个"会摆阵的普通玩家"机器人：优先打怪和逛商店，能买就买，自动上阵、自动解锁格子 */
export function simulateRun(seed: number, heroId: string, difficulty: Difficulty, races?: Race[], mode: GameMode = 'classic', champions = false) {
  const g = Game.newRun(heroId, seed, { difficulty, races, mode, championFight: champions });
  let guard = 0;
  let earned = 0;
  const lossBy: Record<string, number> = {};
  while (g.s.phase.kind !== 'over' && guard++ < 1500) {
    g.autoUnlock();
    const ph = g.s.phase;
    const goldBefore = g.s.gold;
    if (ph.kind === 'story') {
      g.continueStory();
    } else if (ph.kind === 'map') {
      const pref = ['boss', 'arena', 'shop', 'wild', 'elite', 'training', 'treasure', 'enchanter', 'event'];
      const opts = [...g.s.options].sort((a, b) => pref.indexOf(a) - pref.indexOf(b));
      g.chooseNode(g.s.level < 3 && opts.includes('wild') ? 'wild' : opts[0], [], BUILTIN_CHAMPIONS);
    } else if (ph.kind === 'battle') {
      const b = new Battle(g.playerLoadout(), ph.enemy, ph.seed);
      const won = b.runToEnd() === 0;
      if (!won) lossBy[ph.node] = (lossBy[ph.node] ?? 0) + 1;
      g.finishBattle(won);
      earned += Math.max(0, g.s.gold - goldBefore);
    } else if (ph.kind === 'reward') {
      if (ph.relics[0]) { g.takeRelic(ph.relics[0]); g.cancelRelic(); }
      if (ph.capture.length) g.takeCapture(ph.capture[0]);
      g.advance();
    } else if (ph.kind === 'shop') {
      for (let i = 0; i < ph.items.length; i++) {
        // 药剂只用闲钱买
        if (ph.items[i].type === 'potion' && g.s.gold < g.priceOf(ph.items[i]) + 8) continue;
        g.buy(i);
        g.cancelRelic();
        if (g.s.pendingEnchant) { if (g.s.board[0]) g.applyEnchant(g.s.board[0].uid); g.s.pendingEnchant = undefined; }
      }
      g.advance();
    } else if (ph.kind === 'event') {
      g.resolveEvent('notes');
      if (g.s.phase.kind === 'event' && !g.s.phase.result) g.resolveEvent('leave');
      g.s.pendingEnchant = undefined;
      g.advance();
    } else if (ph.kind === 'training') {
      const u = g.allUnits().find((x) => x.star === 1);
      if (u) g.trainUpgrade(u.uid); else g.trainExp();
      g.advance();
    } else if (ph.kind === 'treasure') {
      if (ph.relics[0]) g.takeRelic(ph.relics[0]);
      g.cancelRelic();
      g.advance();
    }
    // 仓库里的伙伴尽量上阵
    for (const u of [...g.s.bench]) g.autoPlace(u.uid);
  }
  const won = g.s.phase.kind === 'over' && g.s.phase.won;
  return { won, champion: won ? g.championSnapshot() : undefined, segment: g.s.segment, trophies: g.s.trophies, level: g.s.level, gold: g.s.gold, earned, lossBy };
}

export function simulate(runs: number, difficulty: Difficulty = 'normal', races?: Race[], seed0 = 1, mode: GameMode = 'classic'): SimResult {
  const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
  const r: SimResult = { runs, wins: 0, avgTrophies: 0, avgLevel: 0, avgGoldLeft: 0, avgGoldEarned: 0, avgSegment: 0, trophyHist: Array(8).fill(0), lossBy: {} };
  for (let i = 0; i < runs; i++) {
    const x = simulateRun((seed0 + i) * 7919, heroes[i % heroes.length], difficulty, races, mode);
    if (x.won) r.wins++;
    r.avgTrophies += x.trophies;
    r.avgLevel += x.level;
    r.avgGoldLeft += x.gold;
    r.avgGoldEarned += x.earned;
    r.trophyHist[Math.min(7, x.trophies)]++;
    r.avgSegment += x.segment;
    for (const [k, v] of Object.entries(x.lossBy)) r.lossBy[k] = (r.lossBy[k] ?? 0) + v;
  }
  r.avgTrophies = +(r.avgTrophies / runs).toFixed(2);
  r.avgLevel = +(r.avgLevel / runs).toFixed(1);
  r.avgSegment = +(r.avgSegment / runs).toFixed(1);
  r.avgGoldLeft = +(r.avgGoldLeft / runs).toFixed(1);
  r.avgGoldEarned = +(r.avgGoldEarned / runs).toFixed(1);
  return r;
}

// ───────── 统一预算 ─────────
export const BUDGET = {
  tier: { 1: 2.0, 2: 2.4, 3: 2.9 } as Record<number, number>,
  size: { s: 1, m: 1.15, l: 1.3 } as Record<string, number>,
  value: { attack: 1, shield: 0.8, heal: 0.8, poison: 8, burn: 2.5, regen: 2, haste: 2.2, slow: 1.5, freeze: 2.5, detonate: 10 } as Record<string, number>,
};

/** 一个伙伴主动效果的"每秒价值"与预算之比（只算冷却型的主动效果，触发 / 被动效果需要实战模拟评估） */
export function budgetCheck(id: string) {
  const def = partnerDef(id);
  const cells = cellsAt(def, 0, 0).length;
  const budget = BUDGET.tier[def.tier] * cells * BUDGET.size[def.size];
  if (!def.cd) return { id, name: def.name, budget: +budget.toFixed(2), perSec: null as number | null, ratio: null as number | null };
  const per = def.actions.reduce((n, a) => {
    const targets = a.kind === 'haste' || a.kind === 'slow' || a.kind === 'freeze' ? (a.sel === 'adjacent' || a.sel === 'row' || a.sel === 'col' ? 2 : a.count ?? 1) : 1;
    return n + a.value * (a.hits ?? 1) * targets * (BUDGET.value[a.kind] ?? 1);
  }, 0) / def.cd;
  return { id, name: def.name, budget: +budget.toFixed(2), perSec: +per.toFixed(2), ratio: +(per / budget).toFixed(2) };
}

/** 高塔模拟（数值调整工具用）：机器人带空白远征（无天赋 / 器物）爬塔，返回到达层数 */
export function simulateTowerRun(seed: number, heroId: string, difficulty: Difficulty): { floor: number; qual: number } {
  const g = Game.newRun(heroId, seed, { mode: 'tower', difficulty, tower: { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false } });
  for (let k = 0; k < 6000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
  const b = g.s.board;
  return { floor: g.floor, qual: b.length ? b.reduce((n, u) => n + (u.qual ?? 0), 0) / b.length : 0 };
}
