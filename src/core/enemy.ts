import type { Loadout, Placed, Star } from './types';
import { SHOP_PARTNERS as PARTNERS, partnerDef } from '../data/partners';
import { RELICS } from '../data/relics';
import { findSpot, unlockedSet } from './grid';
import { Rng } from './rng';

const ENEMY_NAMES = ['流浪剑客', '沙丘商队', '林地猎人', '雾沼巫婆', '铁炉矮人', '雪山游侠', '夜行盗团', '古堡管家', '潮汐渔夫', '荒原牧者'];
const ENEMY_ICONS = ['🧔', '🐪', '🏹', '🧙‍♀️', '⚒️', '🎿', '🥷', '🤵', '🎣', '🐑'];
const ENEMY_ART = ['swordman', 'camel-head', 'archer', 'witch-face', 'dwarf-face', 'woman-elf-face', 'ninja-head', 'vampire-dracula', 'lucky-fisherman', 'shepherds-crook'];
const WILD_ART = ['troll', 'ogre', 'imp', 'goblin-head', 'spectre', 'minotaur', 'cyclops', 'gargoyle'];

export interface EnemySpec {
  loadout: Loadout;
  level: number;
}

/**
 * 按强度 power 生成敌方阵容。
 * power 约等于"玩家此时应有的等级"，精英 / 擂台会在此基础上加成。
 */
export function genEnemy(rng: Rng, power: number, kind: 'wild' | 'elite' | 'arena'): EnemySpec {
  const level = Math.max(1, Math.min(13, Math.round(power)));
  const cells = Math.min(15, (kind === 'wild' ? 1 : 2) + level);
  const unlocked = unlockedSet(cells);
  const board: Placed[] = [];
  const maxTier = power < 3 ? 1 : power < 6 ? 2 : 3;
  const pool = PARTNERS.filter((p) => p.tier <= maxTier);
  const starChance = Math.min(0.6, Math.max(0, (power - 3) * 0.07)) + (kind === 'elite' ? 0.1 : 0);
  const star3Chance = Math.max(0, (power - 8) * 0.05);
  let uid = 1000;
  let attempts = 0;
  let used = 0;
  // 第一个伙伴保证是伤害类
  const damagePool = pool.filter((p) => p.cd !== undefined && p.actions.some((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn'));
  while (attempts < 40 && used < cells) {
    attempts++;
    const def = board.length === 0 ? rng.pick(damagePool) : rng.weighted(pool, (p) => (p.tier === 3 ? 0.5 : p.tier === 2 ? 1 : 1.4));
    const spot = findSpot(board, unlocked, def.id);
    if (!spot) continue;
    let star: Star = 1;
    if (rng.chance(starChance)) star = rng.chance(star3Chance) ? 3 : 2;
    board.push({ uid: uid++, defId: def.id, star, r: spot[0], c: spot[1] });
    used += def.size === 's' ? 1 : def.size === 'm' ? 2 : 3;
  }
  const relicCount = Math.min(6, Math.floor(power / 2.5) + (kind === 'elite' ? 1 : 0) + (kind === 'arena' ? 1 : 0));
  const relics = rng.sample(RELICS.filter((r) => r.tier <= maxTier), relicCount);
  const idx = rng.int(ENEMY_NAMES.length);
  const baseHp = kind === 'wild' ? 150 : kind === 'elite' ? 200 : 220;
  return {
    level,
    loadout: {
      name: kind === 'wild' ? '野外魔物' : ENEMY_NAMES[idx],
      icon: kind === 'wild' ? '👹' : ENEMY_ICONS[idx],
      art: kind === 'wild' ? rng.pick(WILD_ART) : ENEMY_ART[idx],
      maxHp: baseHp + 20 * (level - 1),
      board,
      effects: relics.map((r) => r.effect),
      relicIds: relics.map((r) => r.id),
    },
  };
}

/** 可被俘获的伙伴：取敌方阵容中的伙伴（降为 ★1） */
export function captureOptions(rng: Rng, enemy: Loadout, n = 3): string[] {
  const ids = [...new Set(enemy.board.map((p) => p.defId))];
  const picked = rng.sample(ids, n);
  while (picked.length < n) {
    const extra = rng.pick(PARTNERS.filter((p) => p.tier === 1)).id;
    if (!picked.includes(extra)) picked.push(extra);
  }
  return picked.filter((id) => partnerDef(id));
}
