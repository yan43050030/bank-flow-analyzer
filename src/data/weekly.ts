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
