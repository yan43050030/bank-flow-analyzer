import type { Dir, Orient, PartnerDef, Placed, Size } from './types';
import { partnerDef } from '../data/partners';

export const ROWS = 3;
export const COLS = 5;

// 先开中排 3 格，再补齐中间一列（第 5 格时可放竖排大型），然后向两侧扩展
export const UNLOCK_ORDER: [number, number][] = [
  [1, 1], [1, 2], [1, 3], [0, 2], [2, 2],
  [0, 1], [2, 1], [0, 3], [2, 3], [1, 0],
  [1, 4], [0, 0], [2, 0], [0, 4], [2, 4],
];

export const cellKey = (r: number, c: number) => r * COLS + c;

export function unlockedSet(count: number): Set<number> {
  const n = Math.max(0, Math.min(UNLOCK_ORDER.length, count));
  return new Set(UNLOCK_ORDER.slice(0, n).map(([r, c]) => cellKey(r, c)));
}

export function spanOf(size: Size, orient: Orient): { w: number; h: number } {
  const len = size === 's' ? 1 : size === 'm' ? 2 : 3;
  return orient === 'h' ? { w: len, h: 1 } : { w: 1, h: len };
}

export function defSpan(def: PartnerDef) {
  return spanOf(def.size, def.orient);
}

export function cellsAt(def: PartnerDef, r: number, c: number): [number, number][] {
  const { w, h } = defSpan(def);
  const out: [number, number][] = [];
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) out.push([r + i, c + j]);
  return out;
}

export function cellsOf(p: Placed) {
  return cellsAt(partnerDef(p.defId), p.r, p.c);
}

/** 检查能否放在 (r,c)；ignore 中的单位视为不存在 */
export function canPlace(board: Placed[], unlocked: Set<number>, defId: string, r: number, c: number, ignore: number[] = []): boolean {
  const def = partnerDef(defId);
  const occ = occupancy(board, ignore);
  for (const [rr, cc] of cellsAt(def, r, c)) {
    if (rr < 0 || cc < 0 || rr >= ROWS || cc >= COLS) return false;
    if (!unlocked.has(cellKey(rr, cc))) return false;
    if (occ.has(cellKey(rr, cc))) return false;
  }
  return true;
}

export function occupancy(board: Placed[], ignore: number[] = []): Map<number, number> {
  const m = new Map<number, number>();
  for (const p of board) {
    if (ignore.includes(p.uid)) continue;
    for (const [r, c] of cellsOf(p)) m.set(cellKey(r, c), p.uid);
  }
  return m;
}

/** 找第一个能放下的位置 */
export function findSpot(board: Placed[], unlocked: Set<number>, defId: string): [number, number] | null {
  for (const [r, c] of UNLOCK_ORDER) {
    if (canPlace(board, unlocked, defId, r, c)) return [r, c];
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (canPlace(board, unlocked, defId, r, c)) return [r, c];
  return null;
}

const DELTA: Record<'left' | 'right' | 'up' | 'down', [number, number]> = {
  left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0],
};

/**
 * 计算邻接关系：neighbors[uid][dir] = 位于该单位 dir 方向且紧贴的单位 uid 列表。
 * 多格伙伴只要任意一格紧贴即算相邻。
 */
export function buildAdjacency(board: Placed[]): Map<number, Record<Dir, number[]>> {
  const occ = occupancy(board);
  const res = new Map<number, Record<Dir, number[]>>();
  for (const p of board) {
    const rec: Record<Dir, number[]> = emptyAdj();
    const own = new Set(cellsOf(p).map(([r, c]) => cellKey(r, c)));
    for (const d of ['left', 'right', 'up', 'down'] as const) {
      const [dr, dc] = DELTA[d];
      for (const [r, c] of cellsOf(p)) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= ROWS || cc >= COLS) continue;
        const k = cellKey(rr, cc);
        if (own.has(k)) continue;
        const u = occ.get(k);
        if (u !== undefined && u !== p.uid && !rec[d].includes(u)) rec[d].push(u);
      }
    }
    rec.adjacent = [...new Set([...rec.left, ...rec.right, ...rec.up, ...rec.down])];
    rec.other = board.filter((q) => q.uid !== p.uid).map((q) => q.uid);
    // 同一行 / 同一列：只要占用的行（列）有交集就算
    const rows = new Set(cellsOf(p).map(([r]) => r));
    const cols = new Set(cellsOf(p).map(([, c]) => c));
    for (const q of board) {
      if (q.uid === p.uid) continue;
      const qc = cellsOf(q);
      if (qc.some(([r]) => rows.has(r))) rec.row.push(q.uid);
      if (qc.some(([, c]) => cols.has(c))) rec.col.push(q.uid);
    }
    res.set(p.uid, rec);
  }
  return res;
}

export function emptyAdj(): Record<Dir, number[]> {
  return { adjacent: [], left: [], right: [], up: [], down: [], row: [], col: [], other: [] };
}
