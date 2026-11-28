import type { Loadout, Placed, Star } from './types';
import { SHOP_PARTNERS as PARTNERS, partnerDef } from '../data/partners';
import { RELICS } from '../data/relics';
import { findSpot, unlockedSet } from './grid';
import { Rng } from './rng';

export interface EnemyLook {
  id: string;
  name: string;
  icon: string;
  art: string;
  desc: string; // 用于生成画图提示词
}

/** 擂台对手 */
export const ARENA_FOES: EnemyLook[] = [
  { id: 'swordsman', name: '流浪剑客', icon: '🧔', art: 'swordman', desc: '风尘仆仆的流浪剑客，背着一把缺口长剑，胡子拉碴' },
  { id: 'caravan', name: '沙丘商队', icon: '🐪', art: 'camel-head', desc: '骑着骆驼的沙漠商队首领，头戴缠头巾，满身金饰' },
  { id: 'hunter', name: '林地猎人', icon: '🏹', art: 'archer', desc: '披着树叶斗篷的林地猎人，手持长弓，眼神锐利' },
  { id: 'bog_witch', name: '雾沼巫婆', icon: '🧙‍♀️', art: 'witch-face', desc: '沼泽里的老巫婆，鹰钩鼻，提着冒泡的大锅勺' },
  { id: 'dwarf', name: '铁炉矮人', icon: '⚒️', art: 'dwarf-face', desc: '红胡子铁匠矮人，扛着巨大铁锤，围着皮围裙' },
  { id: 'ranger', name: '雪山游侠', icon: '🎿', art: 'woman-elf-face', desc: '雪山上的精灵女游侠，白色毛皮斗篷，冰蓝色眼睛' },
  { id: 'thieves', name: '夜行盗团', icon: '🥷', art: 'ninja-head', desc: '蒙面的夜行盗贼头目，腰间挂满偷来的钱袋' },
  { id: 'butler', name: '古堡管家', icon: '🤵', art: 'vampire-dracula', desc: '苍白的吸血鬼古堡管家，燕尾服，端着烛台' },
  { id: 'fisher', name: '潮汐渔夫', icon: '🎣', art: 'lucky-fisherman', desc: '满脸皱纹的老渔夫，雨衣斗笠，鱼竿上挂着发光的鱼' },
  { id: 'shepherd', name: '荒原牧者', icon: '🐑', art: 'shepherds-crook', desc: '荒原上的神秘牧羊人，拄着弯钩手杖，身边羊群眼睛发红' },
];

/** 野外魔物 */
export const WILD_FOES: EnemyLook[] = [
  { id: 'troll', name: '森林巨魔', icon: '🧌', art: 'troll', desc: '长满苔藓的森林巨魔，獠牙外露，拖着树干当棍棒' },
  { id: 'ogre', name: '食人魔', icon: '👹', art: 'ogre', desc: '肥胖的食人魔，系着骨头项链，咧嘴傻笑' },
  { id: 'imp', name: '小恶魔', icon: '😈', art: 'imp', desc: '红皮肤的小恶魔，蝙蝠翅膀，拿着三叉戟坏笑' },
  { id: 'goblin', name: '哥布林', icon: '👺', art: 'goblin-head', desc: '尖耳朵绿皮哥布林，戴着破头盔，举着生锈小刀' },
  { id: 'spectre', name: '游荡幽灵', icon: '👻', art: 'spectre', desc: '半透明的蓝色幽灵，拖着锁链，空洞的发光眼睛' },
  { id: 'minotaur', name: '牛头怪', icon: '🐂', art: 'minotaur', desc: '肌肉发达的牛头怪，鼻环，双手握着巨斧' },
  { id: 'cyclops', name: '独眼巨人', icon: '👁️', art: 'cyclops', desc: '笨拙的独眼巨人，一只大眼睛，扛着石块' },
  { id: 'gargoyle', name: '石像鬼', icon: '🗿', art: 'gargoyle', desc: '蹲在屋檐上的石像鬼，石质翅膀，眼睛发着红光' },
];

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
  const foe = kind === 'wild' ? rng.pick(WILD_FOES) : rng.pick(ARENA_FOES);
  const baseHp = kind === 'wild' ? 150 : kind === 'elite' ? 200 : 220;
  return {
    level,
    loadout: {
      name: foe.name,
      icon: foe.icon,
      art: foe.art,
      img: 'enemy_' + foe.id,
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
