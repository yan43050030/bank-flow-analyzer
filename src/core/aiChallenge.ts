// AI 挑战：由 DeepSeek 设计的一局经典模式（7 座擂台的对手阵容 + 开局规则）
import { PARTNER_MAP } from '../data/partners';
import { RELIC_MAP, HERO_MAP } from '../data/relics';
import { findSpot, unlockedSet } from './grid';
import { CONFIG } from './config';
import { isTrait } from '../data/bossTraits';
import type { Loadout, Placed, Race, Star } from './types';

export interface AiArena {
  name: string;
  /** 对手头像（图片 id，例如 enemy_troll），可选 */
  img?: string;
  hp: number;
  relics: string[];
  units: { id: string; star: Star }[];
  /** 首领技能（见 data/bossTraits） */
  traits?: string[];
}

export interface AiChallenge {
  title: string;
  story: string;
  heroId: string;
  rules: { startGold?: number; lives?: number; races?: Race[]; goldMul?: number };
  arenas: AiArena[];
  /** 设计思路（给玩家看） */
  notes?: string;
}

const RACES: Race[] = ['beast', 'dragon', 'mech', 'plant', 'spirit'];
const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d;
};

/** 检查并修正 AI 给的挑战（未知伙伴 / 秘宝丢掉，数值限制在合理范围） */
export function sanitizeChallenge(raw: unknown): AiChallenge | null {
  const c = raw as Partial<AiChallenge> | null;
  if (!c || typeof c !== 'object' || !Array.isArray(c.arenas)) return null;
  const arenas: AiArena[] = [];
  for (const a of c.arenas.slice(0, 7)) {
    const units = (Array.isArray(a?.units) ? a.units : [])
      .map((u) => ({ id: String((u as { id?: unknown }).id ?? ''), star: clamp((u as { star?: unknown }).star, 1, 3, 1) as Star }))
      .filter((u) => PARTNER_MAP[u.id] && !PARTNER_MAP[u.id].token)
      .slice(0, 10);
    if (!units.length) continue;
    arenas.push({
      name: String(a.name ?? '擂台对手').slice(0, 16),
      img: typeof a.img === 'string' && /^[a-z0-9_]+$/.test(a.img) ? a.img : undefined,
      hp: clamp(a.hp, 120, 3000, 300),
      relics: (Array.isArray(a.relics) ? a.relics : []).map(String).filter((r) => RELIC_MAP[r]).slice(0, 6),
      units,
      traits: (Array.isArray(a.traits) ? a.traits : []).filter(isTrait).filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 3),
    });
  }
  if (arenas.length < 3) return null;
  // 不够 7 座就用最后一座补齐（逐座加强）
  while (arenas.length < 7) {
    const last = arenas[arenas.length - 1];
    arenas.push({ ...last, name: last.name + '·再临', hp: Math.round(last.hp * 1.15) });
  }
  const r = (c.rules ?? {}) as AiChallenge['rules'];
  const races = (Array.isArray(r.races) ? r.races : []).filter((x) => RACES.includes(x as Race)) as Race[];
  return {
    title: String(c.title ?? 'AI 挑战').slice(0, 20),
    story: String(c.story ?? '').slice(0, 200),
    heroId: HERO_MAP[String(c.heroId)] ? String(c.heroId) : 'keeper',
    rules: {
      startGold: r.startGold === undefined ? undefined : clamp(r.startGold, 4, 40, CONFIG.startGold),
      lives: r.lives === undefined ? undefined : clamp(r.lives, 1, 8, 5),
      races: races.length >= 2 ? races : undefined,
      goldMul: r.goldMul === undefined ? undefined : Math.max(0.5, Math.min(2, Number(r.goldMul) || 1)),
    },
    arenas,
    notes: c.notes ? String(c.notes).slice(0, 300) : undefined,
  };
}

/** 把设计好的擂台对手变成战斗阵容（自动摆位） */
export function arenaLoadout(a: AiArena, idx: number): { loadout: Loadout; level: number } {
  const unl = unlockedSet(15);
  const board: Placed[] = [];
  let uid = 3000;
  for (const u of a.units) {
    const spot = findSpot(board, unl, u.id);
    if (spot) board.push({ uid: uid++, defId: u.id, star: u.star, r: spot[0], c: spot[1] });
  }
  return {
    loadout: {
      name: a.name,
      icon: '👤',
      img: a.img,
      maxHp: Math.round(a.hp * CONFIG.hpScale),
      board,
      effects: a.relics.map((id) => RELIC_MAP[id].effect),
      relicIds: a.relics,
      traits: a.traits?.length ? [...a.traits] : undefined,
    },
    level: Math.min(13, 2 + idx * 2),
  };
}
