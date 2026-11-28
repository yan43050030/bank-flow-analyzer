import type { Ghost, RunState } from '../core/run';

const RUN_KEY = 'hdqx-run-v1';
const GHOST_KEY = 'hdqx-ghosts-v1';
const META_KEY = 'hdqx-meta-v1';

function read<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 存储不可用时忽略 */
  }
}

export const loadRun = () => read<RunState>(RUN_KEY);
export const saveRun = (s: RunState | null) => write(RUN_KEY, s);

export const loadGhosts = () => read<Ghost[]>(GHOST_KEY) ?? [];
export function addGhost(g: Ghost) {
  const list = loadGhosts();
  list.push(g);
  write(GHOST_KEY, list.slice(-40));
}

export interface Meta {
  runs: number;
  wins: number;
  bestTrophies: number;
  speed: number;
  music: boolean;
  sfx: boolean;
  lastCheck?: number;
  /** 上次开局选择 */
  setup?: { mode: 'classic' | 'story'; difficulty: 'easy' | 'normal' | 'hard' | 'nightmare'; races: string[] };
  storyWins?: number;
}
export const loadMeta = (): Meta => ({ runs: 0, wins: 0, bestTrophies: 0, speed: 1, music: true, sfx: true, ...(read<Meta>(META_KEY) ?? {}) });
export const saveMeta = (m: Meta) => write(META_KEY, m);

// ───────── 战斗回放（只存双方阵容和随机种子，战斗是确定性的，可原样重放） ─────────
import type { Loadout } from '../core/types';

export interface ReplayRecord {
  id: number;
  time: number;
  title: string;
  player: Loadout;
  enemy: Loadout;
  playerCells: number[];
  enemyLevel: number;
  playerLevel: number;
  seed: number;
  won?: boolean;
}

const REPLAY_KEY = 'hdqx-replays-v1';
export const loadReplays = () => read<ReplayRecord[]>(REPLAY_KEY) ?? [];
export function saveReplay(r: ReplayRecord) {
  const list = loadReplays().filter((x) => x.id !== r.id);
  list.unshift(r);
  write(REPLAY_KEY, list.slice(0, 10));
}
