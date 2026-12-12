// 测量工具共用：试打胜率（随机种子）、难度分、快照读写
import { Battle } from '../../src/core/battle';
import { Game, type RunState } from '../../src/core/run';
import type { Loadout } from '../../src/core/types';
import { Rng } from '../../src/core/rng';
import fs from 'node:fs';
import path from 'node:path';

/** 用 me 打 enemy N 场，每场独立随机种子（由 seed 派生，不再共用固定种子族）。
 *  返回胜率和连续的「难度分」：我方赢按自己掉了多少血算 0~0.5，输了按敌人剩多少血算 0.5~1 */
export function trial(me: Loadout, enemy: Loadout, n: number, seed: number) {
  const rng = new Rng(seed);
  let win = 0, pain = 0;
  for (let t = 0; t < n; t++) {
    const b = new Battle(me, JSON.parse(JSON.stringify(enemy)), rng.int(2 ** 31));
    const [h0, h1] = b.heroes;
    if (b.runToEnd() === 0) { win++; pain += 0.5 * (1 - Math.max(0, h0.hp) / h0.maxHp); }
    else pain += 0.5 + 0.5 * Math.max(0, h1.hp) / h1.maxHp;
  }
  return { win: win / n, pain: pain / n };
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const sd = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - m) ** 2))); };
export const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);

/** 快照文件：机器人打到指定段 / 层时的存档（sim-snapshots/ 不进仓库） */
export type Snap = { mode: string; diff: string; at: number; hero: string; seed: number; state: RunState };
export const SNAP_DIR = path.resolve('sim-snapshots');
export function saveSnaps(file: string, snaps: Snap[]) {
  fs.mkdirSync(SNAP_DIR, { recursive: true });
  fs.writeFileSync(path.join(SNAP_DIR, file), JSON.stringify(snaps));
}
export function loadSnaps(file: string): Snap[] {
  const p = fs.existsSync(file) ? file : path.join(SNAP_DIR, file);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
export const gameOf = (s: Snap | RunState) => {
  const st = JSON.parse(JSON.stringify('state' in s ? s.state : s)) as RunState;
  // 旧快照没走高塔远征初始化（没有区首领 / 区规则 / 瘴气），补上最小的远征状态
  if (st.mode === 'tower' && !st.tower) st.tower = { talents: {}, mastery: {}, cycle: 0, startFloor: 1, trial: false, sand: 0, found: 0 } as RunState['tower'];
  return new Game(st);
};
/** 高塔模拟用的「空白远征」：没有天赋、器物，从第 1 层出发，不开试炼层 */
export const BARE_TOWER = { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false };

/** OVR="saturate.power=0;curve.wildOff=-0.5"：临时改配置（所有测量脚本通用） */
export function applyOverrides(cfg: any, spec = process.env.OVR ?? ''): void {
  for (const kv of spec.split(';').filter(Boolean)) {
    const [path, v] = kv.split('=');
    const ks = path.split('.');
    let o = cfg;
    for (const k of ks.slice(0, -1)) o = o[k];
    o[ks.at(-1)!] = Number(v);
  }
}
