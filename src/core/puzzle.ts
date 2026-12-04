// 每日灯谜：给定几个伙伴和一块小棋盘，摆对位置才能一场打赢对面。
// 同一天所有人拿到同一道题（按日期出题）；出题时用真实战斗引擎试摆很多种摆法，
// 保证「随便摆大多打不过、好好想能打赢」，并记下一个已知解法用来给提示。
import { PARTNERS } from '../data/partners';
import { Battle } from './battle';
import { canPlace, cellKey, COLS, findSpot, ROWS, unlockedSet } from './grid';
import { Rng } from './rng';
import type { Loadout, PartnerDef, Placed, Star } from './types';

export interface PuzzlePiece { uid: number; defId: string; star: Star }
export interface Puzzle {
  date: string;
  seed: number;
  /** 我方能用的格子 */
  cells: number[];
  pieces: PuzzlePiece[];
  hp: number;
  enemy: Loadout;
  /** 出题时随机摆法的胜率（越低越难） */
  winRate: number;
  /** 一个已知能赢的摆法（给提示用） */
  solution: Placed[];
  theme: string;
}

const THEMES: Record<string, string> = { attack: '刀光', burn: '烈焰', poison: '剧毒', regen: '坚守', tempo: '疾风' };

function hashStr(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

const usable = (p: PartnerDef) => !p.token && !p.retired && p.cd !== undefined && !p.id.startsWith('gm_') && p.actions.length > 0;

export function puzzleLoadout(p: Puzzle, board: Placed[]): Loadout {
  return { name: '你', icon: '🏮', maxHp: p.hp, board: board.map((b) => ({ ...b })), effects: [], relicIds: [] };
}

/** 按这个摆法打一场（固定种子：同一个摆法结果永远一样） */
export function puzzleFight(p: Puzzle, board: Placed[]): boolean {
  return new Battle(puzzleLoadout(p, board), p.enemy, p.seed).runToEnd() === 0;
}

/** 随机摆一种（放不下的跳过） */
export function randomArrangement(rng: Rng, p: Puzzle): Placed[] {
  const unl = new Set(p.cells);
  const board: Placed[] = [];
  for (const pc of rng.shuffle([...p.pieces])) {
    const spots: [number, number][] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (canPlace(board, unl, pc.defId, r, c)) spots.push([r, c]);
    if (!spots.length) continue;
    const [r, c] = rng.pick(spots);
    board.push({ uid: pc.uid, defId: pc.defId, star: pc.star, r, c });
  }
  return board;
}

function sizeOf(d: PartnerDef) { return d.size === 's' ? 1 : d.size === 'm' ? 2 : 3; }

/** 按日期出题；同一天结果固定 */
export function makePuzzle(date: string, tries = 70): Puzzle {
  const seed = hashStr('hdqx-puzzle-' + date);
  const rng = new Rng(seed);
  const pool = PARTNERS.filter(usable);
  for (let attempt = 0; attempt < 12; attempt++) {
    const style = rng.pick(Object.keys(THEMES));
    const own = pool.filter((p) => p.styles?.includes(style as never));
    const others = pool.filter((p) => !p.styles?.includes(style as never));
    // 5 个伙伴：3 个主题流派 + 2 个别的，总格子数不超过棋盘
    const nCells = 8 + rng.int(3); // 8~10 格
    const cells = [...unlockedSet(nCells)];
    const picks: PartnerDef[] = [];
    let used = 0;
    for (const src of [own, own, own, others, others]) {
      const cand = src.filter((p) => !picks.includes(p) && used + sizeOf(p) <= nCells - 1);
      if (!cand.length) continue;
      const d = rng.pick(cand);
      picks.push(d);
      used += sizeOf(d);
    }
    if (picks.length < 4) continue;
    const pieces: PuzzlePiece[] = picks.map((d, i) => ({ uid: 1 + i, defId: d.id, star: 2 as Star }));
    // 敌人：6 个精良伙伴，随便摆
    const eUnl = unlockedSet(13);
    const eBoard: Placed[] = [];
    for (const d of rng.sample(pool, 6)) {
      const sp = findSpot(eBoard, eUnl, d.id);
      if (sp) eBoard.push({ uid: 500 + eBoard.length, defId: d.id, star: 2, r: sp[0], c: sp[1] });
    }
    const hp = 600;
    const p: Puzzle = {
      date, seed, cells, pieces, hp, theme: THEMES[style] ?? '灯谜',
      enemy: { name: '灯谜守卫', icon: '🧩', maxHp: 600, board: eBoard, effects: [], relicIds: [] },
      winRate: 0, solution: [],
    };
    // 调敌人血量，让随机摆法胜率落在 10%~45%
    const trial = new Rng(seed ^ 0x5bd1e995);
    for (let step = 0; step < 10; step++) {
      let wins = 0, sol: Placed[] | null = null;
      for (let i = 0; i < tries; i++) {
        const b = randomArrangement(trial, p);
        if (b.length < pieces.length) continue; // 必须全部摆下
        if (puzzleFight(p, b)) { wins++; sol ??= b; }
      }
      p.winRate = wins / tries;
      p.solution = sol ?? [];
      if (sol && p.winRate >= 0.1 && p.winRate <= 0.45) return p;
      if (step === 9) break; // 保持解和血量一致：最后一轮不再改血量
      if (p.winRate > 0.45) p.enemy.maxHp = Math.round(p.enemy.maxHp * 1.18);
      else p.enemy.maxHp = Math.round(p.enemy.maxHp * 0.86);
    }
    if (p.solution.length && p.winRate > 0) return p;
  }
  throw new Error('出题失败');
}

/** 提示：已知解法里第 n 个伙伴的位置 */
export function puzzleHint(p: Puzzle, n: number): Placed | undefined {
  return p.solution[n % Math.max(1, p.solution.length)];
}

export const puzzleCellKey = cellKey;
