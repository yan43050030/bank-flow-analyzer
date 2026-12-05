import { CONFIG } from './config';
import { QUALITY_POWER, unitLevelPct } from './affix';
// 伙伴实际数值预览：按当前阵容 + 主角 + 秘宝算出开战时的真实数值，并拆分每个来源贡献了多少
import { Battle } from './battle';
import type { Loadout, Placed, RelicEffect } from './types';
import { KIND_NAME_ZH } from './kindNames';
import { buildAdjacency } from './grid';
import { scaleTrigger } from './stats';
import { partnerDef } from '../data/partners';

export interface PreviewLine {
  label: string; // 例如"伤害"
  base: number; // ★N 本身的数值
  now: number; // 实际数值
  hits: number;
  sources: { from: string; delta: number }[];
}

export interface UnitPreview {
  cd?: { base: number; now: number; sources: { from: string; delta: number }[] };
  lines: PreviewLine[];
  crit: { now: number; sources: { from: string; delta: number }[] };
}

interface Snap {
  vals: number[];
  hits: number[];
  kinds: string[];
  cd?: number;
  crit: number;
}

const EMPTY: Loadout = { name: '木桩', icon: '', maxHp: 1e9, board: [], effects: [], relicIds: [] };

function snap(lo: Loadout, uid: number): Snap | null {
  const b = new Battle(lo, EMPTY, 1); // 构造时已结算"开战时"的加成
  const u = b.units[0].find((x) => x.uid === uid);
  if (!u) return null;
  const fx = b.heroes[0].fx;
  return {
    vals: u.actions.map((a) => b.valueOf(u, a)),
    hits: u.actions.map((a) => a.hits ?? 1),
    kinds: u.actions.map((a) => a.kind),
    cd: u.baseCd === undefined ? undefined : b.cdOf(u),
    crit: (u.bonus.crit ?? 0) + (fx.critPlus ?? 0),
  };
}

/**
 * sources：每个加成来源的名字和效果（主角被动、Lv5、每个秘宝、技能），按顺序逐个叠加计算差值。
 */
export function previewUnit(lo: Loadout, uid: number, sources: { name: string; fx: RelicEffect }[]): UnitPreview | null {
  const me = lo.board.find((p) => p.uid === uid);
  if (!me) return null;
  const strip = (p: Placed): Placed => ({ uid: p.uid, defId: p.defId, star: p.star, r: p.r, c: p.c });
  // 一步步加上去：① 单独、无加成 ② 加上同阵其他伙伴（开战加成）③ 加上永久成长 ④ 逐个加主角 / 秘宝
  const steps: { name: string; lo: Loadout }[] = [];
  const alone: Loadout = { ...lo, board: [strip(me)], effects: [] };
  steps.push({ name: '同阵伙伴的开战加成', lo: { ...lo, board: lo.board.map((p) => (p.uid === uid ? strip(p) : p)), effects: [] } });
  steps.push({ name: '永久成长', lo: { ...lo, effects: [] } });
  const acc: RelicEffect[] = [];
  for (const s of sources) {
    acc.push(s.fx);
    steps.push({ name: s.name, lo: { ...lo, effects: [...acc] } });
  }
  let prev = snap(alone, uid);
  if (!prev) return null;
  const base = prev;
  const lineSrc: { from: string; delta: number }[][] = base.vals.map(() => []);
  const cdSrc: { from: string; delta: number }[] = [];
  const critSrc: { from: string; delta: number }[] = [];
  for (const st of steps) {
    const cur = snap(st.lo, uid);
    if (!cur) continue;
    cur.vals.forEach((v, i) => {
      // 器物会在后面的步骤多出额外行动（例如燃火护符的燃烧），基准里没有就从 0 算
      const d = Math.round((v - (prev!.vals[i] ?? 0)) * 10) / 10;
      if (d) (lineSrc[i] ??= []).push({ from: st.name, delta: d });
    });
    if (cur.cd !== undefined && prev.cd !== undefined) {
      const d = Math.round((cur.cd - prev.cd) * 10) / 10;
      if (d) cdSrc.push({ from: st.name, delta: d });
    }
    const dc = cur.crit - prev.crit;
    if (dc) critSrc.push({ from: st.name, delta: dc });
    prev = cur;
  }
  const fin = prev;
  return {
    cd: base.cd === undefined ? undefined : { base: base.cd, now: fin.cd ?? base.cd, sources: cdSrc },
    lines: fin.vals.map((v, i) => ({ label: KIND_NAME_ZH[fin.kinds[i] ?? base.kinds[i]] ?? fin.kinds[i], base: base.vals[i] ?? 0, now: v, hits: fin.hits[i] ?? base.hits[i] ?? 1, sources: lineSrc[i] ?? [] })),
    crit: { now: fin.crit, sources: critSrc },
  };
}

/** 阵上每个伙伴开战时的实际冷却和数值（卡牌角标显示用） */
export function liveStatsOf(lo: Loadout): Map<number, { cd?: number; vals: number[] }> {
  const out = new Map<number, { cd?: number; vals: number[] }>();
  try {
    const b = new Battle(lo, EMPTY, 1);
    for (const u of b.units[0]) out.set(u.uid, { cd: u.baseCd === undefined ? undefined : b.cdOf(u), vals: u.actions.map((a) => b.valueOf(u, a)) });
  } catch {
    /* 出错时退回基础数值 */
  }
  return out;
}

/** 棋盘上的相邻加成标记：哪个伙伴给相邻伙伴加了多少（开战加成 + 磨刀成长），让加成看得见 */
export function adjacentBuffMarks(board: Placed[]): Map<number, { icon: string; name: string; text: string }[]> {
  const out = new Map<number, { icon: string; name: string; text: string }[]>();
  const adj = buildAdjacency(board);
  for (const p of board) {
    const def = partnerDef(p.defId);
    for (const raw of def.triggers ?? []) {
      if ((raw.on !== 'battleStart' && raw.on !== 'selfActivate') || !raw.buffs) continue;
      const per = raw.on === 'selfActivate' ? '/次' : '';
      // 和战斗里一样：固定数值的加成跟着加成者的等级 / 品质 / 强化词条放大
      const grow = (p.affixes ?? []).filter((x) => x.k === 'power').reduce((n, x) => n + x.v, 0) + unitLevelPct(p.lv) + QUALITY_POWER[p.qual ?? 0];
      const t = scaleTrigger(raw, p.star, grow);
      const fg = 1 + (grow * CONFIG.buffGrow) / 100;
      for (const b of t.buffs ?? []) {
        if (b.target !== 'adjacent' && b.target !== 'up-down' && b.target !== 'left-right') continue;
        const a = adj.get(p.uid);
        if (!a) continue;
        const ids = b.target === 'up-down' ? [...a.up, ...a.down] : b.target === 'left-right' ? [...a.left, ...a.right] : a.adjacent;
        const pctStat = ['atkPct', 'crit', 'critDmg', 'cdPct', 'shred'].includes(b.stat);
        const amount = Math.round((b.amount + (def.forge && b.stat === 'attack' ? (p.forge ?? 0) : 0)) * 10) / 10;
        if (!amount) continue;
        for (const id of ids) {
          const q = board.find((x) => x.uid === id);
          if (!q) continue;
          const qd = partnerDef(q.defId);
          if (b.kindFilter && !qd.actions.some((x) => x.kind === b.kindFilter) && !(qd.triggers ?? []).some((x) => x.actions?.some((y) => y.kind === b.kindFilter))) continue;
          if (b.raceFilter && qd.race !== b.raceFilter) continue;
          const list = out.get(id) ?? [];
          list.push({ icon: def.icon, name: def.name, text: `${amount > 0 ? '+' : ''}${amount}${pctStat ? '%' : ''}${per}` });
          out.set(id, list);
        }
      }
    }
  }
  return out;
}
