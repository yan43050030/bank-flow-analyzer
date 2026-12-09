import type { Ghost, RunState } from '../core/run';
import { validChampion, type Champion } from '../core/champion';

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

/** 存档按模式分开：经典 / 故事 / 爬塔 / 对战 / AI 挑战 / AI 故事 各一份 */
export type RunSlot = 'classic' | 'story' | 'story2' | 'tower' | 'versus' | 'ai' | 'aistory' | 'weekly' | 'aiweekly' | 'daily';
export const RUN_SLOTS: RunSlot[] = ['classic', 'story', 'story2', 'tower', 'versus', 'ai', 'aistory', 'weekly', 'aiweekly', 'daily'];
export const RUN_SLOT_NAME: Record<RunSlot, string> = { classic: '经典模式', story: '故事模式第一部', story2: '故事模式第二部', tower: '高塔远征', versus: '对战模式', ai: 'AI 挑战', aistory: 'AI 故事', weekly: '每周挑战', aiweekly: 'AI 本周挑战', daily: '每日挑战' };
export function slotOf(s: RunState): RunSlot {
  if (s.vs) return 'versus';
  if (s.weekly && s.mode === 'classic') return s.weekly.endsWith('-ai') ? 'aiweekly' : 'weekly';
  if (s.daily) return 'daily';
  if (s.custom) return 'ai';
  if (s.mode === 'story') return s.story?.length ? 'aistory' : (s.book ?? 1) > 1 ? 'story2' : 'story';
  if (s.mode === 'tower') return 'tower';
  return 'classic';
}
const slotKey = (slot: RunSlot) => `${RUN_KEY}:${slot}`;
/** 旧版只有一份存档：第一次读取时搬到对应模式的位置 */
function migrateRun() {
  const old = read<RunState>(RUN_KEY);
  if (!old) return;
  if (!read(slotKey(slotOf(old)))) write(slotKey(slotOf(old)), old);
  write(RUN_KEY, null);
}
export function loadRun(slot: RunSlot): RunState | null {
  migrateRun();
  // 旧版第二部的存档和第一部共用 story 槽：读到时搬到 story2，两部可以同时存
  if (slot === 'story' || slot === 'story2') {
    const old = read<RunState>(slotKey('story'));
    if (old && old.mode === 'story' && !old.story?.length && (old.book ?? 1) > 1) {
      if (!read<RunState>(slotKey('story2'))) write(slotKey('story2'), old);
      write(slotKey('story'), null);
    }
  }
  // 旧版每周 / 每日挑战存在经典模式的位置：搬到自己的位置，经典模式不再被它们覆盖
  const cls = read<RunState>(slotKey('classic'));
  if (cls && slotOf(cls) !== 'classic') {
    if (!read(slotKey(slotOf(cls)))) write(slotKey(slotOf(cls)), cls);
    write(slotKey('classic'), null);
  }
  return read<RunState>(slotKey(slot));
}
export const saveRun = (slot: RunSlot, s: RunState | null) => write(slotKey(slot), s);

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
  /** 剧情 / 战斗语音 */
  voice?: boolean;
  /** 伙伴语音：上阵 / 点开卡牌时说一句（默认开） */
  cardVoice?: boolean;
  /** 史诗伙伴首次出手的大立绘演出（默认开） */
  cutIn?: boolean;
  /** 战斗技能自动施放（默认手动） */
  autoSkill?: boolean;
  /** 收集阵容（默认开） */
  uploadLineups?: boolean;
  /** 屏幕常亮（默认开） */
  awake?: boolean;
  /** DeepSeek API Key（只存在本机） */
  deepseekKey?: string;
  lastCheck?: number;
  /** 上次开局选择 */
  setup?: { mode: 'classic' | 'story' | 'versus' | 'tower'; vsKind?: 'arena' | 'race' | 'rival'; vsAi?: 0 | 1 | 2 | 3; difficulty: 'easy' | 'normal' | 'hard' | 'nightmare' | 'hell'; races: string[]; raceMode?: 'all' | 'rand3' | 'rand4' | 'custom'; blessing?: string };
  /** 图鉴：拥有过的伙伴 */
  seen?: string[];
  /** 看过的新手提示 */
  tips?: string[];
  tipsOff?: boolean;
  /** 关闭灯灵的战前提醒 */
  nudgeOff?: boolean;
  storyWins?: number;
  /** 故事模式选的第几部 */
  storyBook?: number;
  /** 开局是否加入自制卡牌（默认加入） */
  useCustom?: boolean;
  /** 每一部的通关次数 */
  bookWins?: Record<string, number>;
  /** 爬塔最高层 */
  towerBest?: number;
  /** 高塔远征：星砂、天赋、塔中仓库、熟练度、营地 */
  tower?: import('./towerHub').TowerMeta;
  /** 已解锁成就 id */
  ach?: string[];
  /** 每日挑战记录 */
  daily?: { date: string; trophies: number; won: boolean; tries: number };
  /** 每日灯谜 */
  puzzle?: { date: string; solved: boolean; tries: number; streak: number; last?: string; total?: number; hints?: number };
  puzzleShop?: { date: string; solved: boolean; tries: number; streak: number; last?: string; total?: number; hints?: number };
  /** 每周挑战记录 */
  weekly?: { week: string; trophies: number; won: boolean; tries: number };
  /** AI 本周挑战（DeepSeek 生成，只在本机） */
  aiWeekly?: import('./aiWeekly').AiWeekly;
  /** 本周擂主战绩 */
  rival?: { week: string; id: string; tries: number; beat: boolean };
  /** 灯油（天赋货币）和已学天赋等级 */
  lampOil?: number;
  /** 灯油补给：存下的一次性开局加成（下一局用掉） */
  boons?: Record<string, number>;
  talents?: Record<string, number>;
  /** 是否启用天赋加成（默认启用） */
  useTalents?: boolean;
  championFight?: boolean;
  /** 故事模式二周目章节规则（默认开） */
  storyRemix?: boolean;
  /** 背景音乐选曲：'shuffle' 或曲目 id */
  musicPrefs?: { calm: string; battle: string };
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

export function deleteReplay(id: number | 'all') {
  write(REPLAY_KEY, id === 'all' ? null : loadReplays().filter((x) => x.id !== id));
}

/** 可以单独清除的数据类别 */
export type DataKind = 'replays' | 'champions' | 'run' | 'progress' | 'mods' | 'tune' | 'ai' | 'all';
export const DATA_KINDS: { k: DataKind; name: string; desc: string }[] = [
  { k: 'replays', name: '战斗回放', desc: '最近 10 场战斗的回放' },
  { k: 'champions', name: '冠军阵容', desc: '自己保存 / 导入的冠军阵容（内置的不受影响）' },
  { k: 'run', name: '冒险存档', desc: '各模式没打完的存档（每个模式一份），以及擂台对手记录' },
  { k: 'progress', name: '成就与图鉴', desc: '成就、图鉴、胜场统计、每日挑战记录（设置保留）' },
  { k: 'mods', name: '内容编辑器模组', desc: '自己新增 / 修改的伙伴和秘宝' },
  { k: 'tune', name: '数值调整', desc: '数值调整工具里改过的数值' },
  { k: 'ai', name: 'AI 记忆与对话', desc: 'DeepSeek 的长期记忆、工坊对话记录、生成过的挑战和故事（API Key 保留）' },
  { k: 'all', name: '全部数据', desc: '恢复成刚安装的样子（包括设置）' },
];
/** 清除一类数据 */
export function clearData(kind: DataKind) {
  const rm = (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* 忽略 */
    }
  };
  if (kind === 'replays') rm(REPLAY_KEY);
  else if (kind === 'champions') rm(CHAMP_KEY);
  else if (kind === 'run') {
    rm(RUN_KEY);
    for (const sl of RUN_SLOTS) rm(slotKey(sl));
    rm(GHOST_KEY);
  } else if (kind === 'progress') {
    const m = loadMeta();
    saveMeta({ runs: 0, wins: 0, bestTrophies: 0, speed: m.speed, music: m.music, sfx: m.sfx, voice: m.voice, musicPrefs: m.musicPrefs, setup: m.setup, championFight: m.championFight });
  } else if (kind === 'mods') rm('hdqx-mod-v1');
  else if (kind === 'tune') rm('hdqx-tune-v1');
  else if (kind === 'ai') ['hdqx-ai-memory-v1', 'hdqx-ai-memo-v1', 'hdqx-ai-chat-v1', 'hdqx-ai-challenge-v1', 'hdqx-ai-story-v1'].forEach(rm);
  else {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)!.startsWith('hdqx-')) keys.push(localStorage.key(i)!);
    keys.forEach(rm);
  }
}

// ───────── 冠军阵容（本机保存，最多 30 个） ─────────
const CHAMP_KEY = 'hdqx-champions-v1';
export const loadChampions = (): Champion[] => (read<Champion[]>(CHAMP_KEY) ?? []).filter((c) => validChampion(c));
export function saveChampion(c: Champion) {
  const list = (read<Champion[]>(CHAMP_KEY) ?? []).filter((x) => x.id !== c.id);
  list.unshift(c);
  write(CHAMP_KEY, list.slice(0, 30));
}
export function deleteChampion(id: string) {
  write(CHAMP_KEY, (read<Champion[]>(CHAMP_KEY) ?? []).filter((x) => x.id !== id));
}

// ───────── 存档导出 / 导入（换手机、重装 App 时搬家用） ─────────
const SAVE_PREFIX = 'HDQXSAVE1:';
/** 把所有 hdqx- 开头的本地数据打包成一段文字 */
export function exportSave(): string {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('hdqx-')) data[k] = localStorage.getItem(k)!;
  }
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return SAVE_PREFIX + btoa(bin);
}
/** 导入存档文字，成功返回导入的条目数，格式不对返回 0 */
export function importSave(code: string): number {
  try {
    const raw = code.trim().replace(/\s+/g, '');
    const i = raw.indexOf(SAVE_PREFIX);
    if (i < 0) return 0;
    const bin = atob(raw.slice(i + SAVE_PREFIX.length));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Record<string, string>;
    const keys = Object.keys(data).filter((k) => k.startsWith('hdqx-'));
    if (!keys.length) return 0;
    for (const k of keys) localStorage.setItem(k, data[k]);
    return keys.length;
  } catch {
    return 0;
  }
}
