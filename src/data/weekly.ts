// 每周挑战：按周固定种子、主角和一条特殊规则（经典模式），所有人同一局
import type { Game } from '../core/run';
import { HEROES, RELICS } from './relics';
import { ALL_RACES } from '../core/run';
import type { Race } from '../core/types';

export interface WeeklyMod {
  id: string;
  name: string;
  desc: string;
  /** 开局时套用 */
  apply: (g: Game) => void;
  /** 只出这些种族（不填 = 全部） */
  races?: (seed: number) => Race[];
}

export const WEEKLY_MODS: WeeklyMod[] = [
  { id: 'rich', name: '富贵险中求', desc: '所有金币 ×1.5，敌人生命 +30%', apply: (g) => { g.s.goldMul = 1.5; g.setAdjust(30, 0, '每周挑战'); } },
  { id: 'glass', name: '玻璃大炮', desc: '主角最大生命 -35%，敌人攻击 -20%', apply: (g) => { g.s.bonusHp = (g.s.bonusHp ?? 0) - Math.round(g.hero.hp * 0.35); g.setAdjust(0, -20, '每周挑战'); } },
  { id: 'mono', name: '纯血', desc: '整局只出一种种族的伙伴（主角的种族）', apply: () => {}, races: () => [] },
  { id: 'hoard', name: '秘宝狂潮', desc: '开局获得 2 个随机秘宝，敌人生命 +20%', apply: (g) => { for (const r of g.rng.sample(RELICS.filter((x) => x.tier <= 2), 2)) g.s.relics.push(r.id); g.setAdjust(20, 0, '每周挑战'); } },
  { id: 'veteran', name: '老兵出征', desc: '开局 Lv3、多 6 金，但只有 2 点信心', apply: (g) => { g.gainExp(9); g.s.gold += 6; g.s.confidence = 2; } },
  { id: 'twin', name: '双生', desc: '只出随机两种种族的伙伴，金币 ×1.2', apply: (g) => (g.s.goldMul = 1.2), races: (seed) => { const r = [...ALL_RACES]; const a = r.splice(seed % r.length, 1)[0]; return [a, r[(seed >>> 5) % r.length]]; } },
];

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
  const mod = WEEKLY_MODS[h % WEEKLY_MODS.length];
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
