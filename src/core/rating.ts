// 强度分：1 点 = 每秒 1 点伤害（10 秒 10 点）。所有效果都换算成"等效每秒伤害"
// 主依据是模拟：把伙伴放进标准阵容打 20 秒，量出它让我方多打出的伤害 + 少承受的伤害，除以 20。
// 公式分（面板强度）只用来解释数值从哪来。详见 docs/balance-standard.md
import type { Loadout, PartnerDef, Placed, Star, Stat } from './types';
import { Battle } from './battle';
import { PARTNERS, partnerDef } from '../data/partners';
import { findSpot, unlockedSet } from './grid';
import { basePrice } from './run';
import { VALUE_MULT, TIME_MULT, CD_MULT } from './stats';

/** 标准战斗时长（秒） */
export const STD_SECONDS = 20;
/** 换算表（20 秒标准战斗） */
export const CONVERT = { poison: 10, burn: 2.5, shield: 0.7, heal: 0.8, regen: 0.8, controlSec: 2, hasteSec: 2 };
/** 每金目标强度（按品质） */
export const PER_GOLD_TARGET: Record<number, number> = { 1: 0.45, 2: 0.46, 3: 0.48 };
/** 允许偏差 */
export const BAND = 0.2;

export type RatingType = 'stable' | 'growth' | 'cross' | 'combo' | 'sustain' | 'trigger' | 'support' | 'econ';
export const TYPE_INFO: Record<RatingType, { name: string; icon: string; mul: number; note: string }> = {
  stable: { name: '稳定型', icon: '■', mul: 1, note: '数值固定' },
  growth: { name: '战斗内成长', icon: '↗', mul: 0.875, note: '越打越强，20 秒平均应略低于稳定型（约 85~90%），长战斗反超' },
  cross: { name: '跨战斗成长', icon: '⤴', mul: 0.7, note: '买下时偏弱（约 70%），成长满后不超过目标的 150%' },
  combo: { name: '联动型', icon: '∞', mul: 0.8, note: '要搭配（引爆、同族数量、升星成长等），标准阵容里发挥不全，单独看约 80%' },
  sustain: { name: '生存/克制型', icon: '♥', mul: 0.5, note: '吸血、加生命上限、抗控等，标准测试（主角血量很高、对手没有控制）里体现不全，以对抗和整局胜率为准' },
  trigger: { name: '触发型', icon: '⚡', mul: 1, note: '靠条件触发，强度看阵容，按标准阵容里的平均值算' },
  support: { name: '辅助型', icon: '✚', mul: 1, note: '加速 / 控制 / 增益，强度看身边的伙伴' },
  econ: { name: '经济型', icon: '¤', mul: 0.5, note: '主要价值是金币，战斗强度约为目标的一半' },
};

export function ratingType(def: PartnerDef): RatingType {
  const tr = def.triggers ?? [];
  if (tr.some((t) => (t.on === 'battleWin' || t.on === 'sell') && t.gold)) return 'econ';
  if (def.expire !== undefined || tr.some((t) => (t.on === 'battleWin' || t.on === 'arenaWin' || t.on === 'starUp') && t.buffs?.some((b) => b.permanent))) return 'cross';
  if (tr.some((t) => t.on === 'selfActivate' && t.buffs?.some((b) => b.target === 'self'))) return 'growth';
  if ((def.lifesteal && !(def.styles ?? []).includes('attack')) || def.overhealMax || def.controlResist || def.actions.some((a) => a.kind === 'maxhp' || a.kind === 'shieldBash')) return 'sustain';
  if (def.cd === undefined) return 'trigger';
  // 穿甲 / 碎甲只在对方有护甲时才有用，不按辅助算（标准战斗里没有护甲）
  if (tr.some((t) => t.on === 'battleStart' && t.buffs?.some((b) => b.target !== 'self' && b.stat !== 'pierce' && b.stat !== 'shred'))) return 'support';
  const combo = def.starMult || def.actions.some((a) => a.kind === 'detonate') || tr.some((t) => t.fromRace || t.buffs?.some((b) => b.perRace || b.perLine || b.raceFilter) || t.on === 'allyActivate' || t.on === 'enemyFrozen' || t.on === 'allyHasted' || t.on === 'allyDestroyed');
  if (combo) return 'combo';
  const main = def.actions.filter((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn' || a.kind === 'heal' || a.kind === 'shield' || a.kind === 'regen');
  if (!main.length) return 'support';
  return 'stable';
}

/** 面板强度：只按卡面数值和换算表算（不含联动、成长） */
export function formulaScore(def: PartnerDef, star: Star): number {
  if (def.cd === undefined) return 0;
  const cd = def.cd * CD_MULT[star];
  let per = 0;
  for (const a of def.actions) {
    const time = a.kind === 'haste' || a.kind === 'slow' || a.kind === 'freeze';
    const m = time ? TIME_MULT[star] : def.starMult ? def.starMult[star - 1] : VALUE_MULT[star];
    const v = a.value * m * (a.hits ?? 1);
    const n = a.count ?? 1;
    switch (a.kind) {
      case 'attack': per += v * (1 + (def.crit ?? 0) / 100); break;
      case 'poison': per += v * CONVERT.poison; break;
      case 'burn': per += v * CONVERT.burn; break;
      case 'shield': per += v * CONVERT.shield; break;
      case 'heal': per += v * CONVERT.heal; break;
      case 'regen': per += ((v * (v + 1)) / 2) * CONVERT.regen; break;
      case 'haste': per += v * CONVERT.hasteSec * (a.sel === 'adjacent' || a.sel === 'row' ? 2 : n); break;
      case 'slow': case 'freeze': per += v * CONVERT.controlSec * (a.sel === 'all' ? 3 : n); break;
      default: break;
    }
  }
  return Math.round((per / cd) * 100) / 100;
}

// ───────── 模拟强度 ─────────
/** 单卡测试的中性队友 */
const ALLIES = ['mantis', 'iron_wolf'];
/**
 * 流派协同系数：单卡在中性阵容里测不出同流派抱团的加成（燃烧叠层、互相加速、控制连锁），
 * 用"等评分队伍互相对抗"校准（scripts/team-duel.ts），让评分相同的队伍胜率接近 50%
 */
export const SYNERGY: Record<string, number> = { attack: 0.5, burn: 1.4, poison: 0.8, regen: 0.75, tempo: 1.05, mixed: 0.8 };
export const styleOf = (def: PartnerDef) => {
  const s = (def.styles ?? [])[0] ?? 'attack';
  return s in SYNERGY ? s : 'attack';
};
/** 标准对手：接近中期实战（5 个 ★2，有攻击、燃烧、剧毒），这样防御和控制的价值才能体现出来 */
const FOES = ['mantis', 'fire_fox', 'iron_wolf', 'toad', 'battle_mech'];
const FOE_STAR: Star = 2;
function team(ids: string[], uid0: number, extra?: Placed): Placed[] {
  const unl = unlockedSet(15);
  const out: Placed[] = [];
  let uid = uid0;
  if (extra) {
    const sp = findSpot(out, unl, extra.defId)!;
    out.push({ ...extra, uid: uid++, r: sp[0], c: sp[1] });
  }
  for (const id of ids) {
    const sp = findSpot(out, unl, id);
    if (sp) out.push({ uid: uid++, defId: id, star: uid0 >= 500 ? FOE_STAR : 1, r: sp[0], c: sp[1] });
  }
  return out;
}
// 治疗按中期主角生命（约 700）算倍率，不按测试用的超大血量
const lo = (b: Placed[]): Loadout => ({ name: '测试', icon: '', maxHp: 100000, healHp: 700, board: b, effects: [], relicIds: [] });
function run(mine: Placed[], secs: number, seed: number) {
  const b = new Battle(lo(mine), lo(team(FOES, 500)), seed);
  while (!b.over && b.t < secs) b.step();
  return { dealt: 100000 - b.heroes[1].hp, taken: 100000 - b.heroes[0].hp };
}
/** 加入标准阵容后，secs 秒内的平均"每秒价值" */
function simScore(p: Placed, secs: number, seeds = 3): number {
  let v = 0;
  const allies = ALLIES.filter((id) => id !== p.defId);
  for (let s = 1; s <= seeds; s++) {
    const base = run(team(allies, 1), secs, s);
    const w = run(team(allies, 1, p), secs, s);
    v += w.dealt - base.dealt + (base.taken - w.taken);
  }
  return Math.round((v / seeds / secs) * 100) / 100;
}

export interface Rating {
  id: string;
  name: string;
  tier: number;
  star: Star;
  type: RatingType;
  price: number;
  cells: number;
  /** 强度分：20 秒平均每秒伤害当量 × 流派协同系数 */
  score: number;
  /** 每秒伤害当量（未乘协同系数） */
  raw: number;
  /** 流派协同系数 */
  syn: number;
  /** 峰值：战斗内成长看 38 秒平均，跨战斗成长看成长 4 次后 */
  peak?: number;
  /** 面板强度（公式） */
  formula: number;
  perGold: number;
  /** 本类型的每金目标 */
  target: number;
  /** perGold / target */
  ratio: number;
  verdict: '偏弱' | '标准' | '偏强';
}

const cache = new Map<string, Rating>();

export function rate(id: string, star: Star = 1): Rating {
  const def = partnerDef(id);
  const key = id + star + JSON.stringify(SYNERGY) + JSON.stringify([def.cd, def.actions, def.triggers, def.price, def.starMult]);
  const hit = cache.get(key);
  if (hit) return hit;
  const type = ratingType(def);
  const p: Placed = { uid: 0, defId: id, star, r: 0, c: 0 };
  const syn = SYNERGY[styleOf(def)];
  const raw = simScore(p, STD_SECONDS);
  const score = Math.round(raw * syn * 100) / 100;
  let peak: number | undefined;
  if (type === 'growth') peak = Math.round(simScore(p, 38, 6) * syn * 100) / 100;
  if (type === 'cross') {
    // 预计再赢 4 场（擂台 2 场）后的强度
    const perm: Partial<Record<Stat, number>> = {};
    for (const t of def.triggers ?? []) if ((t.on === 'battleWin' || t.on === 'arenaWin') && t.buffs) for (const b of t.buffs) if (b.permanent && b.target === 'self') perm[b.stat] = (perm[b.stat] ?? 0) + b.amount * (t.on === 'arenaWin' ? 2 : 4);
    peak = Math.round((Object.keys(perm).length ? simScore({ ...p, perm }, STD_SECONDS) : simScore(p, 38)) * syn * 100) / 100;
  }
  const price = basePrice(def) * (star === 1 ? 1 : star === 2 ? 2 : 4);
  const perGold = Math.round((score / price) * 100) / 100;
  const target = Math.round(PER_GOLD_TARGET[def.tier] * TYPE_INFO[type].mul * 100) / 100;
  const ratio = Math.round((perGold / target) * 100) / 100;
  let verdict: Rating['verdict'] = ratio < 1 - BAND ? '偏弱' : ratio > 1 + BAND ? '偏强' : '标准';
  // 跨战斗成长：成长满后也不能太强
  if (type === 'cross' && peak !== undefined && peak / price > PER_GOLD_TARGET[def.tier] * 1.5) verdict = '偏强';
  const cells = def.size === 's' ? 1 : def.size === 'm' ? 2 : 3;
  const r: Rating = { id, name: def.name, tier: def.tier, star, type, price, cells, score, raw, syn, peak, formula: formulaScore(def, star), perGold, target, ratio, verdict };
  cache.set(key, r);
  return r;
}

export function rateAll(star: Star = 1): Rating[] {
  return PARTNERS.filter((p) => !p.token && !p.retired).map((p) => rate(p.id, star)).sort((a, b) => b.ratio - a.ratio);
}
