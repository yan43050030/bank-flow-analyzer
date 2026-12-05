// 智能布阵：按"位置联动"给阵型打分，然后反复挪位 / 互换，找分数更高的摆法。
// 用于电脑敌人（原来是按顺序塞进第一个空位，联动类伙伴经常白摆）和熟练机器人。
import { partnerDef } from '../data/partners';
import { buildAdjacency, canPlace, COLS, ROWS } from './grid';
import type { ActionKind, Dir, PartnerDef, Placed } from './types';
import type { Rng } from './rng';

const hasKind = (d: PartnerDef, k?: ActionKind) => !k || d.actions.some((a) => a.kind === k);
const isActive = (d: PartnerDef) => d.cd !== undefined && d.actions.length > 0;
const isDamage = (d: PartnerDef) => d.cd !== undefined && d.actions.some((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn' || a.kind === 'rend');

function dirsOf(t: string): Dir[] {
  if (t === 'up-down') return ['up', 'down'];
  if (t === 'left-right') return ['left', 'right'];
  if (t === 'adjacent' || t === 'row' || t === 'col' || t === 'left' || t === 'right' || t === 'up' || t === 'down') return [t as Dir];
  return [];
}

/** 阵型的联动分：受益的邻居越多、越强，分越高 */
export function arrangeScore(board: Placed[]): number {
  const adj = buildAdjacency(board);
  const by = new Map(board.map((p) => [p.uid, p]));
  let s = 0;
  for (const p of board) {
    const d = partnerDef(p.defId);
    const nb = adj.get(p.uid)!;
    const around = (dir: Dir) => nb[dir].map((u) => by.get(u)!).filter(Boolean);
    const w = 1 + (p.star - 1) * 0.4;
    for (const tr of d.triggers ?? []) {
      // 被动光环：开战时给某个方位的队友加成
      for (const bf of tr.buffs ?? []) {
        if (bf.permanent) continue;
        for (const dir of dirsOf(bf.target)) for (const q of around(dir)) {
          const qd = partnerDef(q.defId);
          if (!isActive(qd) || !hasKind(qd, bf.kindFilter) || (bf.raceFilter && qd.race !== bf.raceFilter)) continue;
          s += 2 * w * (1 + (q.star - 1) * 0.3);
        }
        if (bf.perLine) s += 0.8 * w * nb[bf.perLine].length;
      }
      // 联动触发：某个方位的队友出手时跟着出手
      if (tr.on === 'allyActivate' && tr.from && tr.from !== 'other') {
        for (const q of around(tr.from)) {
          const qd = partnerDef(q.defId);
          if (qd.cd === undefined) continue;
          if (tr.fromKind && !hasKind(qd, tr.fromKind)) continue;
          if (tr.fromRace && qd.race !== tr.fromRace) continue;
          if (tr.fromGroup === 'damage' && !isDamage(qd)) continue;
          if (tr.fromGroup === 'support' && isDamage(qd)) continue;
          s += 2.5 * w;
        }
      }
    }
    // 自身出手时作用于某个方位（加速、护甲等）
    for (const a of d.actions) {
      if (!a.sel || a.sel === 'random' || a.sel === 'all' || a.sel === 'self' || a.sel === 'slowest') continue;
      if (a.kind === 'slow' || a.kind === 'freeze') continue; // 作用于敌人
      for (const q of around(a.sel as Dir)) if (isActive(partnerDef(q.defId))) s += 1.2 * w;
    }
  }
  return s;
}

/** 在已解锁的格子里重新摆，只改位置不改伙伴；返回新的阵型（不修改原数组） */
export function smartArrange(board: Placed[], unlocked: Set<number>, rng: Rng, iters = 160): Placed[] {
  let cur = board.map((p) => ({ ...p }));
  let best = arrangeScore(cur);
  if (cur.length < 2) return cur;
  for (let i = 0; i < iters; i++) {
    const next = cur.map((p) => ({ ...p }));
    const a = rng.pick(next);
    if (rng.chance(0.5)) {
      // 挪到一个随机空位
      const spots: [number, number][] = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (canPlace(next, unlocked, a.defId, r, c, [a.uid])) spots.push([r, c]);
      if (!spots.length) continue;
      [a.r, a.c] = rng.pick(spots);
    } else {
      // 和另一个伙伴互换位置（放不下就跳过）
      const b = rng.pick(next);
      if (a === b) continue;
      const [ar, ac, br, bc] = [a.r, a.c, b.r, b.c];
      a.r = br; a.c = bc; b.r = ar; b.c = ac;
      const others = next.filter((p) => p !== a && p !== b);
      if (!canPlace(others, unlocked, a.defId, a.r, a.c) || !canPlace([...others, a], unlocked, b.defId, b.r, b.c)) continue;
    }
    const sc = arrangeScore(next);
    if (sc >= best) { cur = next; best = sc; }
  }
  return cur;
}
