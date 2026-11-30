// 冠军阵容：通关时保存的阵容，可分享 / 导入 / 内置，用作之后的挑战目标
import type { Loadout, Placed } from './types';
import { HERO_MAP, RELIC_MAP } from '../data/relics';
import { PARTNER_MAP } from '../data/partners';
import { CONFIG, type DiffSpec } from './config';
import { Battle } from './battle';
import { genEnemy } from './enemy';
import { Rng } from './rng';
import { SHOP_PARTNERS } from '../data/partners';
import { BUILTIN_SCORES } from '../data/championScores';

export interface Champion {
  id: string;
  /** 显示名，例如"守灯人的冠军阵容" */
  name: string;
  heroId: string;
  level: number;
  board: Placed[];
  relics: string[];
  cells: number[];
  bonusHp?: number;
  mode: 'classic' | 'story';
  difficulty: string;
  date: string; // YYYY-MM-DD
  builtin?: boolean;
}

const PREFIX = 'HDQX1:';

/** 阵容码：JSON → UTF-8 → base64，前缀标明版本 */
export function encodeChampion(c: Champion): string {
  const slim = { ...c, builtin: undefined, board: c.board.map((u) => ({ ...u, perm: u.perm && Object.keys(u.perm).length ? u.perm : undefined })) };
  const bytes = new TextEncoder().encode(JSON.stringify(slim));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return PREFIX + btoa(bin);
}

export function decodeChampion(code: string): Champion | null {
  try {
    const raw = code.trim().replace(/\s+/g, '');
    const i = raw.indexOf(PREFIX);
    if (i < 0) return null;
    const bin = atob(raw.slice(i + PREFIX.length));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const c = JSON.parse(new TextDecoder().decode(bytes)) as Champion;
    return validChampion(c) ? c : null;
  } catch {
    return null;
  }
}

/** 校验：主角、伙伴、秘宝都必须存在于当前版本 */
export function validChampion(c: Champion | null | undefined): c is Champion {
  if (!c || !HERO_MAP[c.heroId] || !Array.isArray(c.board) || !c.board.length) return false;
  if (!c.board.every((u) => PARTNER_MAP[u.defId] && [1, 2, 3].includes(u.star))) return false;
  return (c.relics ?? []).every((id) => RELIC_MAP[id]);
}

/** 冠军阵容 → 战斗用的敌方配置（血量按难度缩放） */
export function championLoadout(c: Champion, diff?: DiffSpec): Loadout {
  const h = HERO_MAP[c.heroId];
  return {
    name: c.name,
    icon: h.icon,
    art: h.art,
    img: 'hero_' + h.id,
    maxHp: Math.round(((h.hp + CONFIG.hpPerLevel * (c.level - 1)) * CONFIG.hpScale + (c.bonusHp ?? 0)) * (diff?.hp ?? 1)),
    board: c.board.map((u, i) => ({ ...u, uid: 3000 + i })),
    effects: [h.effect, ...(c.level >= 5 ? [h.lv5Effect] : []), ...c.relics.map((id) => RELIC_MAP[id].effect)],
    relicIds: [...c.relics],
    cells: [...c.cells],
  };
}

/** 一个阵容的粗略强度（星级 × 梯队 × 格数），用于挑选匹配的冠军 */
export function championPower(c: Champion): number {
  return c.board.reduce((n, u) => n + PARTNER_MAP[u.defId].tier * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9), 0) + c.level * 2 + c.relics.length * 3;
}

/** 冠军阵容实力：和一组由弱到强的参考对手（强度 5~13）各打 2 场，赢的越多越强（0~10）。内置阵容用预先算好的分数，玩家自己的阵容第一次用到时现算并缓存 */
const scoreCache = new Map<string, number>(Object.entries(BUILTIN_SCORES));
let ladder: Loadout[] | null = null;
export const LADDER_POWERS = [5, 7, 9, 11, 13];
export function championScore(c: Champion): number {
  const hit = scoreCache.get(c.id);
  if (hit !== undefined) return hit;
  ladder ??= LADDER_POWERS.map((p, i) => genEnemy(new Rng(20251130 + i), p, 'arena', CONFIG.difficulty.hard, SHOP_PARTNERS).loadout);
  const me = championLoadout(c);
  let w = 0;
  for (const foe of ladder) for (let i = 1; i <= 2; i++) if (new Battle(me, foe, i * 7919).runToEnd() === 0) w++;
  scoreCache.set(c.id, w);
  return w;
}
