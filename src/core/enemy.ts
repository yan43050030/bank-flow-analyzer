import type { Loadout, PartnerDef, Placed, Race, Star } from './types';
import { CONFIG, type DiffSpec } from './config';
import { SHOP_PARTNERS as PARTNERS, partnerDef } from '../data/partners';
import { RELICS } from '../data/relics';
import { findSpot, unlockedSet } from './grid';
import { Rng } from './rng';
import { smartArrange } from './arrange';
import { ENEMY_DECKS, type EnemyDeck } from '../data/enemyDecks';
import type { BossTemplate } from '../data/bossTemplates';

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

/** v1.14：敌人伙伴更多更强、布阵更聪明，血量相应下调 */
export const ENEMY_HP_K = 0.8;
/** 敌人伙伴的效果加成：基础 + 每级 */
export const ENEMY_POWER: [number, number] = [8, 2.5];

export interface EnemyOpts {
  /** 本章种族：该种族伙伴出现概率 ×3 */
  bias?: Race;
  /** 首领招牌伙伴（先摆放，不受种族开关影响） */
  fixed?: [string, Star][];
  /** 指定外观（首领） */
  look?: { name: string; icon: string; art: string; img: string };
  hpMul?: number;
  relicIds?: string[];
  /** 不加"敌人强化"词条（高塔敌人有自己的品质 / 词条体系） */
  noPower?: boolean;
  /** 饱和溢出强度（不填按 power×难度 − saturate.at 算）；爬塔只传节点相对野怪的差值，层数增长另有生命/威压曲线 */
  over?: number;
  /** 指定卡组主题（不指定则随机挑一个适合本局的） */
  deck?: EnemyDeck | null;
  /** 首领阵容模板：按模板顺序上阵、星级按强度统一决定、秘宝按模板顺序取（不再随机拼） */
  template?: BossTemplate;
}

/** 挑一个本局能组起来的卡组主题（有本章种族时优先该种族的主题） */
export function pickDeck(rng: Rng, pool: PartnerDef[], bias?: Race): EnemyDeck | null {
  const ok = ENEMY_DECKS.filter((d) => (!d.races || d.races.some((r) => pool.some((p) => p.race === r))) && pool.filter((p) => d.score(p) >= 2).length >= 4);
  if (!ok.length) return null;
  return rng.weighted(ok, (d) => (bias && d.races?.includes(bias) ? 4 : 1));
}

export interface EnemySpec {
  loadout: Loadout;
  level: number;
}

/**
 * 按强度 power 生成敌方阵容。
 * power 约等于"玩家此时应有的等级"，精英 / 擂台会在此基础上加成。
 */
export function genEnemy(
  rng: Rng,
  power: number,
  kind: 'wild' | 'elite' | 'arena',
  diff: DiffSpec = CONFIG.difficulty.normal,
  available: PartnerDef[] = PARTNERS,
  opts: EnemyOpts = {},
): EnemySpec {
  const p = power * diff.power;
  const level = Math.max(1, Math.min(13, Math.round(p)));
  // 敌人格子：野怪 1+等级，精英 / 擂台 2+等级，再按难度增减
  // 难度带来的额外格子随进度逐步加满（开局不至于太难）
  const extra = Math.round(diff.extraUnits * Math.min(1, p / 5));
  // 精英 / 擂台从 3 级起多 1 格：敌人的强度更多放在伙伴上，而不是血量上
  const cells = Math.max(2, Math.min(15, (kind === 'wild' ? 1 : 2) + level + extra + (kind !== 'wild' && level >= 3 ? 1 : 0)));
  const unlocked = unlockedSet(cells);
  const board: Placed[] = [];
  const maxTier = p < 3 ? 1 : p < 6 ? 2 : 3;
  let pool = available.filter((d) => d.tier <= maxTier);
  if (pool.length < 3) pool = available.length ? available : PARTNERS;
  const starChance = Math.max(0, Math.min(0.8, (p - 2) * 0.13 + (kind === 'elite' ? 0.1 : 0) + diff.star));
  const star3Chance = Math.max(0, (p - 7) * 0.05 + diff.star / 2);
  let uid = 1000;
  let attempts = 0;
  let used = 0;
  // 第一个伙伴保证是伤害类
  const isDmg = (d: PartnerDef) => d.cd !== undefined && d.actions.some((a) => a.kind === 'attack' || a.kind === 'poison' || a.kind === 'burn');
  const damagePool = pool.filter(isDmg).length ? pool.filter(isDmg) : pool;
  const sizeOf = (d: PartnerDef) => (d.size === 's' ? 1 : d.size === 'm' ? 2 : 3);
  // 模板：本局有的、等级够的伙伴按顺序排队；星级不掷骰子，按强度决定升星数量，排在前面的核心先升
  let fixed = opts.fixed ?? [];
  if (opts.template) {
    const ok = new Set(pool.map((d) => d.id));
    const ids = opts.template.units.filter((id) => ok.has(id) && !fixed.some(([f]) => f === id));
    let n = 0, room = cells - fixed.reduce((a, [id]) => a + (partnerDef(id) ? sizeOf(partnerDef(id)) : 0), 0);
    const take: string[] = [];
    for (const id of ids) { const sz = sizeOf(partnerDef(id)); if (sz <= room) { take.push(id); room -= sz; n++; } }
    const k2 = Math.round(n * starChance), k3 = Math.round(k2 * Math.min(1, star3Chance));
    fixed = [...fixed, ...take.map((id, i): [string, Star] => [id, i < k3 ? 3 : i < k2 ? 2 : 1])];
  }
  for (const [id, st] of fixed) {
    const def = partnerDef(id);
    if (!def || used + sizeOf(def) > cells) continue;
    const spot = findSpot(board, unlocked, id);
    if (!spot) continue;
    board.push({ uid: uid++, defId: id, star: st, r: spot[0], c: spot[1] });
    used += sizeOf(def);
  }
  const deck = opts.template ? ENEMY_DECKS.find((d) => d.id === opts.template!.deck) ?? null : opts.deck === undefined ? pickDeck(rng, pool, opts.bias) : opts.deck;
  // 卡组主题浓度：主题卡（得分 ≥3）占格不超过 themeMax，不到 themeMin 时加重主题权重——避免协同拉满或散沙两种极端
  let themed = 0;
  const onTheme = (d: PartnerDef) => !!deck && deck.score(d) >= 3;
  const w = (d: PartnerDef) => {
    const share = themed / cells;
    const k = !deck ? 0 : share >= CONFIG.enemyTheme.max ? 0 : share < CONFIG.enemyTheme.min ? 2.2 : 1.7;
    return (d.tier === 3 ? 0.5 : d.tier === 2 ? 1 : 1.4) * (opts.bias && d.race === opts.bias ? 2 : 1) * (deck ? Math.pow(deck.score(d), k) : 1);
  };
  // 尽量填满：剩 1 格时只挑小型
  while (attempts < 80 && used < cells) {
    attempts++;
    const left = cells - used;
    const fit = pool.filter((d) => sizeOf(d) <= left);
    if (!fit.length) break;
    // 第一个是伤害伙伴；第二个优先防守（护甲 / 治疗 / 恢复），让敌人不只会进攻
    const support = fit.filter((d) => d.actions.some((a) => a.kind === 'shield' || a.kind === 'heal' || a.kind === 'regen'));
    const def = board.length === 0 ? rng.weighted(damagePool, w) : board.length === 1 && cells >= 4 && support.length ? rng.weighted(support, w) : rng.weighted(fit, w);
    const spot = findSpot(board, unlocked, def.id);
    if (!spot) continue;
    let star: Star = 1;
    if (rng.chance(starChance)) star = rng.chance(star3Chance) ? 3 : 2;
    board.push({ uid: uid++, defId: def.id, star, r: spot[0], c: spot[1] });
    used += sizeOf(def);
    if (onTheme(def)) themed += sizeOf(def);
  }
  // 布阵：按联动重新摆（磨刀獾贴着攻击伙伴、号角放在伙伴多的一排……）
  const arranged = smartArrange(board, unlocked, new Rng(rng.int(1e9)));
  board.splice(0, board.length, ...arranged);
  // 敌人强化：相当于玩家的附魔 / 进化，等级越高越强（伤害、护甲、治疗都算）
  // 强度饱和：等级、格子、秘宝都到顶后，多出来的强度换成效果加成 + 生命，曲线才不会走平
  const over = Math.max(0, opts.over ?? p - CONFIG.saturate.at);
  const pw = (opts.noPower ? 0 : Math.round(ENEMY_POWER[0] + ENEMY_POWER[1] * level)) + Math.round(over * CONFIG.saturate.power);
  if (pw > 0) for (const u of board) u.affixes = [...(u.affixes ?? []), { k: 'power', v: pw }];
  const relicCount = Math.max(0, Math.min(6, Math.floor(p / 2.5) + (kind === 'elite' ? 1 : 0) + (kind === 'arena' ? 1 : 0) + diff.relics));
  const tplRelics = opts.template ? opts.template.relics.filter((id) => !(opts.relicIds ?? []).includes(id) && (RELICS.find((r) => r.id === id)?.tier ?? 9) <= maxTier + 1) : [];
  const fixedRelics = [...(opts.relicIds ?? []), ...tplRelics.slice(0, Math.max(0, relicCount - (opts.relicIds ?? []).length))].map((id) => RELICS.find((r) => r.id === id)!).filter(Boolean);
  // 秘宝：先放卡组主题偏好的，再随机补齐
  const deckRelics = deck ? rng.sample(RELICS.filter((r) => deck.relics.includes(r.id) && r.tier <= maxTier + 1 && !fixedRelics.includes(r)), Math.min(2, relicCount)) : [];
  const chosen = [...fixedRelics, ...deckRelics];
  const relics = [...chosen, ...rng.sample(RELICS.filter((r) => r.tier <= maxTier && !chosen.includes(r)), Math.max(0, relicCount - chosen.length))].slice(0, Math.max(relicCount, fixedRelics.length));
  const pickFoe = kind === 'wild' ? rng.pick(WILD_FOES) : rng.pick(ARENA_FOES);
  const foe = opts.look ?? { name: pickFoe.name, icon: pickFoe.icon, art: pickFoe.art, img: 'enemy_' + pickFoe.id };
  const baseHp = kind === 'wild' ? 150 : kind === 'elite' ? 200 : 220;
  return {
    level,
    loadout: {
      name: opts.look ? foe.name : opts.template ? `${foe.name}·${opts.template.icon}${opts.template.name}` : deck ? `${foe.name}·${deck.icon}${deck.name}` : foe.name,
      icon: foe.icon,
      art: foe.art,
      img: foe.img,
      // 血量随等级加速增长：后期伙伴伤害很高，敌人要扛得住几轮，才有来回拉锯
      maxHp: Math.round((baseHp + 25 * (level - 1) + 3 * (level - 1) ** 2) * ENEMY_HP_K * diff.hp * (opts.hpMul ?? 1) * (opts.template?.hpK ?? 1) * (1 + over * CONFIG.saturate.hp) * CONFIG.hpScale),
      board,
      cells: [...unlocked],
      effects: [...relics.map((r) => r.effect), ...(opts.template?.pw ? [{ allPct: opts.template.pw }] : [])],
      relicIds: relics.map((r) => r.id),
    },
  };
}

/** 可被俘获的伙伴：取敌方阵容中的伙伴（降为 ★1），不足 3 个时从本局可用伙伴里补 */
export function captureOptions(rng: Rng, enemy: Loadout, n = 3, available: PartnerDef[] = PARTNERS): string[] {
  const allowed = new Set(available.map((d) => d.id));
  const ids = [...new Set(enemy.board.map((q) => q.defId))].filter((id) => allowed.has(id));
  const picked = rng.sample(ids, n);
  const fill = available.filter((d) => d.tier === 1).length ? available.filter((d) => d.tier === 1) : available;
  let guard = 0;
  while (picked.length < n && guard++ < 50) {
    const extra = rng.pick(fill).id;
    if (!picked.includes(extra)) picked.push(extra);
  }
  return picked.filter((id) => partnerDef(id));
}
