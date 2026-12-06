// 每周挑战：按周固定种子、主角和一条特殊规则（经典模式），所有人同一局
import type { Game } from '../core/run';
import { HEROES, RELICS } from './relics';
import { ALL_RACES } from '../core/run';
import type { Race } from '../core/types';

/** 每周规则能用的效果（内置规则和 DeepSeek 生成的规则都只能从这里组合，保证游戏做得到） */
export interface WeeklyFx {
  /** 所有金币倍率 0.5 ~ 2 */
  goldMul?: number;
  /** 敌人生命 / 效果增减（%）-50 ~ +100 */
  enemyHp?: number;
  enemyAtk?: number;
  /** 主角最大生命增减（% 基础生命）-50 ~ +100 */
  heroHp?: number;
  /** 开局金币增减 -10 ~ +30 */
  startGold?: number;
  /** 开局经验 0 ~ 20 */
  startExp?: number;
  /** 信心（可以输几次）改成 1 ~ 8 */
  confidence?: number;
  /** 开局随机秘宝（普通 / 稀有）0 ~ 3 */
  relics?: number;
  /** 开局升华石 / 引魂灯 / 免费升级 / 额外解锁格子 0 ~ 3 */
  stones?: number;
  lanterns?: number;
  freeUps?: number;
  cells?: number;
  /** 种族限制：主角种族 / 随机两族 / 随机三族 */
  races?: 'hero' | 'two' | 'three';
}

export interface WeeklyMod {
  id: string;
  name: string;
  desc: string;
  fx: WeeklyFx;
  /** 小规则：可以叠加到别的规则上 */
  minor?: boolean;
}

const LIMITS: Record<Exclude<keyof WeeklyFx, 'races'>, [number, number]> = {
  goldMul: [0.5, 2], enemyHp: [-50, 100], enemyAtk: [-50, 100], heroHp: [-50, 100], startGold: [-10, 30], startExp: [0, 20],
  confidence: [1, 8], relics: [0, 3], stones: [0, 3], lanterns: [0, 3], freeUps: [0, 3], cells: [0, 3],
};
/** 把任意来源（DeepSeek）的效果限制在安全范围内 */
export function clampFx(raw: unknown): WeeklyFx {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const fx: WeeklyFx = {};
  for (const [k, [lo, hi]] of Object.entries(LIMITS) as [keyof typeof LIMITS, [number, number]][]) {
    const v = Number(o[k]);
    if (o[k] === undefined || !Number.isFinite(v)) continue;
    const c = Math.max(lo, Math.min(hi, k === 'goldMul' ? Math.round(v * 10) / 10 : Math.round(v)));
    if (k === 'goldMul' ? c !== 1 : c !== 0 || k === 'confidence') fx[k] = c;
  }
  if (o.races === 'hero' || o.races === 'two' || o.races === 'three') fx.races = o.races;
  return fx;
}

/** 效果的说明文字 */
export function fxText(fx: WeeklyFx): string {
  const t: string[] = [];
  const pct = (n: number) => `${n > 0 ? '+' : ''}${n}%`;
  if (fx.goldMul) t.push(`金币 ×${fx.goldMul}`);
  if (fx.heroHp) t.push(`主角生命 ${pct(fx.heroHp)}`);
  if (fx.enemyHp) t.push(`敌人生命 ${pct(fx.enemyHp)}`);
  if (fx.enemyAtk) t.push(`敌人效果 ${pct(fx.enemyAtk)}`);
  if (fx.startGold) t.push(`开局金币 ${fx.startGold > 0 ? '+' : ''}${fx.startGold}`);
  if (fx.startExp) t.push(`开局经验 +${fx.startExp}`);
  if (fx.confidence) t.push(`信心 ${fx.confidence} 点`);
  if (fx.relics) t.push(`开局 ${fx.relics} 个随机秘宝`);
  if (fx.stones) t.push(`升华石 +${fx.stones}`);
  if (fx.lanterns) t.push(`引魂灯 +${fx.lanterns}`);
  if (fx.freeUps) t.push(`免费升级 +${fx.freeUps}`);
  if (fx.cells) t.push(`多解锁 ${fx.cells} 格`);
  if (fx.races) t.push(fx.races === 'hero' ? '只出主角种族' : fx.races === 'two' ? '只出随机两种种族' : '只出随机三种种族');
  return t.join('，');
}

/** 两条规则合并（数值相加 / 倍率相乘，种族限制取先有的） */
export function mergeFx(a: WeeklyFx, b: WeeklyFx): WeeklyFx {
  const out: WeeklyFx = { ...a };
  for (const [k, v] of Object.entries(b) as [keyof WeeklyFx, never][]) {
    if (k === 'races') { out.races ??= v; continue; }
    if (k === 'goldMul') out.goldMul = Math.round((out.goldMul ?? 1) * (v as number) * 10) / 10;
    else if (k === 'confidence') out.confidence = Math.min(out.confidence ?? 99, v as number);
    else (out as Record<string, number>)[k] = ((out as Record<string, number>)[k] ?? 0) + (v as number);
  }
  return clampFx(out);
}

/** 开局套用效果 */
export function applyFx(g: Game, fx: WeeklyFx, note = '每周挑战') {
  if (fx.goldMul) g.s.goldMul = fx.goldMul;
  if (fx.heroHp) g.s.bonusHp = (g.s.bonusHp ?? 0) + Math.round(g.hero.hp * fx.heroHp / 100);
  if (fx.enemyHp || fx.enemyAtk) g.setAdjust(fx.enemyHp ?? 0, fx.enemyAtk ?? 0, note);
  if (fx.startGold) g.s.gold = Math.max(0, g.s.gold + fx.startGold);
  if (fx.startExp) g.gainExp(fx.startExp);
  if (fx.confidence) g.s.confidence = fx.confidence;
  if (fx.relics) for (const r of g.rng.sample(RELICS.filter((x) => x.tier <= 2 && !g.s.relics.includes(x.id)), fx.relics)) g.s.relics.push(r.id);
  if (fx.stones) g.s.stones = (g.s.stones ?? 0) + fx.stones;
  if (fx.lanterns) g.s.lanterns = (g.s.lanterns ?? 0) + fx.lanterns;
  if (fx.freeUps) g.s.freeUps = (g.s.freeUps ?? 0) + fx.freeUps;
  if (fx.cells) g.s.pendingUnlocks += fx.cells;
}

/** 按种族限制选出本局种族 */
export function fxRaces(fx: WeeklyFx, seed: number, heroRace?: Race): Race[] | undefined {
  if (!fx.races) return undefined;
  if (fx.races === 'hero') return [heroRace ?? ALL_RACES[seed % ALL_RACES.length]];
  const r = [...ALL_RACES];
  const out: Race[] = [];
  const n = fx.races === 'two' ? 2 : 3;
  let h = seed;
  if (heroRace) { out.push(heroRace); r.splice(r.indexOf(heroRace), 1); }
  while (out.length < n && r.length) { h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b) >>> 0; out.push(r.splice(h % r.length, 1)[0]); }
  return out;
}

export const WEEKLY_MODS: WeeklyMod[] = ([
  { id: 'rich', name: '富贵险中求', desc: '', fx: { goldMul: 1.5, enemyHp: 30 } },
  { id: 'glass', name: '玻璃大炮', desc: '', fx: { heroHp: -35, enemyAtk: -20 } },
  { id: 'mono', name: '纯血', desc: '', fx: { races: 'hero', goldMul: 1.1 } },
  { id: 'hoard', name: '秘宝狂潮', desc: '', fx: { relics: 2, enemyHp: 20 } },
  { id: 'veteran', name: '老兵出征', desc: '', fx: { startExp: 9, startGold: 6, confidence: 2 } },
  { id: 'twin', name: '双生', desc: '', fx: { races: 'two', goldMul: 1.2 } },
  { id: 'trio', name: '三族同盟', desc: '', fx: { races: 'three', freeUps: 1 } },
  { id: 'poor', name: '囊中羞涩', desc: '', fx: { goldMul: 0.8, enemyHp: -20, enemyAtk: -10 } },
  { id: 'giants', name: '巨人之地', desc: '', fx: { enemyHp: 60, enemyAtk: -15, heroHp: 20 } },
  { id: 'fury', name: '狂暴之周', desc: '', fx: { enemyAtk: 35, enemyHp: -20 } },
  { id: 'iron', name: '铁打的主角', desc: '', fx: { heroHp: 60, enemyAtk: 25 } },
  { id: 'onelife', name: '孤注一掷', desc: '', fx: { confidence: 1, goldMul: 1.3, relics: 1 } },
  { id: 'smith', name: '工匠周', desc: '', fx: { stones: 2, freeUps: 2, enemyHp: 25 } },
  { id: 'souls', name: '引魂夜', desc: '', fx: { lanterns: 3, enemyAtk: 15 } },
  { id: 'wide', name: '广阔阵地', desc: '', fx: { cells: 2, enemyHp: 25 } },
  { id: 'thrift', name: '精打细算', desc: '', fx: { goldMul: 1.3, enemyHp: 10, confidence: 3 } },
  { id: 'jackpot', name: '一夜暴富', desc: '', fx: { startGold: 25, goldMul: 0.7 } },
  { id: 'sprint', name: '速成班', desc: '', fx: { startExp: 15, enemyHp: 20, enemyAtk: 10 } },
  // 小规则：可以叠到上面的规则上
  { id: 'm_gold', name: '小有积蓄', desc: '', fx: { startGold: 8 }, minor: true },
  { id: 'm_relic', name: '旧物一件', desc: '', fx: { relics: 1 }, minor: true },
  { id: 'm_tough', name: '皮糙肉厚', desc: '', fx: { enemyHp: 15 }, minor: true },
  { id: 'm_sharp', name: '刀口锋利', desc: '', fx: { enemyAtk: 10 }, minor: true },
  { id: 'm_stone', name: '升华之礼', desc: '', fx: { stones: 1 }, minor: true },
  { id: 'm_lantern', name: '一盏灯', desc: '', fx: { lanterns: 1 }, minor: true },
  { id: 'm_cell', name: '多一格', desc: '', fx: { cells: 1 }, minor: true },
  { id: 'm_brave', name: '少一分退路', desc: '', fx: { confidence: 3 }, minor: true },
] as WeeklyMod[]).map((m) => ({ ...m, desc: fxText(m.fx) }));

/** 本周（ISO 周）的挑战：种子、主角、规则 */
export function weeklyInfo(now = new Date()) {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const week = `${d.getUTCFullYear()}-W${String(wk).padStart(2, '0')}`;
  let h = 2166136261;
  for (const ch of 'hdqx-weekly-' + week) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const majors = WEEKLY_MODS.filter((m) => !m.minor);
  const minors = WEEKLY_MODS.filter((m) => m.minor);
  const main = majors[h % majors.length];
  // 一半的周再叠一条小规则（避开会冲突的：信心只能一个来源）
  const h2 = Math.imul(h ^ 0x27d4eb2d, 0x165667b1) >>> 0;
  const extra = h2 % 2 === 0 ? minors.filter((m) => !(m.fx.confidence && main.fx.confidence))[(h2 >>> 4) % minors.length] : undefined;
  const fx = extra ? mergeFx(main.fx, extra.fx) : main.fx;
  const mod: WeeklyMod = extra ? { id: main.id + '+' + extra.id, name: `${main.name} · ${extra.name}`, desc: fxText(fx), fx } : main;
  const hero = HEROES[(h >>> 8) % HEROES.length];
  return { week, seed: h, heroId: hero.id, mod };
}

/** 本周擂主：每周从内置冠军阵容（含玩家上传的）里挑一支实力靠前的 */
export function weeklyRival<C extends { id: string }>(champions: C[], score: (c: C) => number, now = new Date()) {
  const { week, seed } = weeklyInfo(now);
  if (!champions.length) return undefined;
  const sorted = [...champions].sort((a, b) => score(b) - score(a));
  const top = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.6)));
  return { week, champion: top[(seed >>> 3) % top.length] };
}

/** 每周塔战（登顶后解锁）：同一周所有人同一座塔——固定种子、主角、全塔规则，打穿 30 层算通关 */
const TOWER_WEEKLY_RULES: { name: string; desc: string; rule?: string; miasma?: number }[] = [
  { name: '熔岩之塔', desc: '所有敌人「熔岩之躯」：燃烧伤害减半', rule: 'emberHide' },
  { name: '铁壁之塔', desc: '所有敌人「铁甲」：直接攻击伤害 -20%', rule: 'ironHide' },
  { name: '寒霜之塔', desc: '所有敌人「寒霜光环」：定时冰冻你的伙伴', rule: 'frostAura' },
  { name: '狂怒之塔', desc: '所有敌人半血后「狂怒」：效果 +40%', rule: 'enrage' },
  { name: '瘴气之塔', desc: '每场战斗开始你中 5 层剧毒', miasma: 5 },
  { name: '荆棘之塔', desc: '所有敌人「荆棘」：反弹直接攻击', rule: 'thorns' },
];

export function weeklyTower(now = new Date()) {
  const { week, seed } = weeklyInfo(now);
  const h = Math.imul(seed ^ 0x5bd1e995, 0x27d4eb2d) >>> 0;
  const r = TOWER_WEEKLY_RULES[h % TOWER_WEEKLY_RULES.length];
  const hero = HEROES[(h >>> 9) % HEROES.length];
  return { week, seed: h, heroId: hero.id, cap: 30, ...r };
}
