// 等强度队伍对抗：每个流派用强度分凑出总分相同的队伍（★2），两两对打，看胜率是否接近 50%
// npx tsx scripts/team-duel.ts [总强度=30] [每对场数=40] [rating|gold]
// 环境变量 RELICS=1：每个流派带本流派的 1 个一阶 + 1 个二阶秘宝（见 STYLE_RELICS）；RELICS=3：再加一个三阶
import { PARTNERS } from '../src/data/partners';
import { rate, SYNERGY } from '../src/core/rating';
import { basePrice } from '../src/core/run';
// 可以用环境变量 SYN='{"burn":1.2}' 临时覆盖协同系数（校准用）
if (process.env.SYN) Object.assign(SYNERGY, JSON.parse(process.env.SYN));
import { Battle } from '../src/core/battle';
import { RELIC_MAP } from '../src/data/relics';
import { findSpot, unlockedSet } from '../src/core/grid';
import { Rng } from '../src/core/rng';
import type { Loadout, Placed } from '../src/core/types';

const BUDGET = Number(process.argv[2] ?? 30);
const N = Number(process.argv[3] ?? 40);
/** rating = 按强度分凑队（检验评分准不准）；gold = 按金币凑队（检验平衡） */
const MODE = (process.argv[4] ?? 'rating') as 'rating' | 'gold';
const STYLES: Record<string, string[]> = { 攻击: ['attack'], 燃烧: ['burn'], 剧毒: ['poison'], 护甲恢复: ['regen'], 护甲攻击: ['__shieldAtk'], 节奏: ['tempo'], 控制: ['__ctrl'] };
/** 各流派的配套秘宝：[一阶, 二阶, 三阶] */
export const STYLE_RELICS: Record<string, string[]> = JSON.parse(process.env.STYLE_RELICS ?? 'null') ?? {
  攻击: ['whetstone', 'rend_blade', 'fate_dial'], 燃烧: ['oil', 'dragon_brazier', 'twin_venom'], 剧毒: ['venom_vial', 'blight_tome', 'plague_heart'],
  护甲恢复: ['herb', 'tower_shield', 'world_tree'], 护甲攻击: ['emblem', 'tower_shield', 'titan_belt'], 节奏: ['feather', 'hourglass', 'first_light'], 控制: ['mud_bell', 'frost_bite', 'first_light'],
};
const RELIC_N = Number(process.env.RELICS ?? 0) >= 3 ? 3 : Number(process.env.RELICS ?? 0) ? 2 : 0;
/** 必带的核心伙伴（没有它们流派不成立） */
const MUST: Record<string, string[]> = { 护甲攻击: ['shield_rhino', 'thorn_crown'] };
const inStyle = (p: (typeof PARTNERS)[number], style: string) =>
  style === '控制' ? p.actions.some((a) => a.kind === 'freeze' || a.kind === 'slow')
  : style === '护甲攻击' ? !!p.reflectPer10Shield || p.actions.some((a) => a.kind === 'shield' || a.kind === 'shieldBash')
  : (p.styles ?? []).some((s) => STYLES[style].includes(s));

/** 从流派伙伴里随机凑一队，总强度接近预算（±8%），最多 15 格 */
function build(style: string, seed: number): { ids: string[]; total: number } {
  const rng = new Rng(seed);
  const pool = PARTNERS.filter((p) => !p.token && !p.retired && inStyle(p, style) && p.cd !== undefined);
  const must = (MUST[style] ?? []).map((id) => PARTNERS.find((p) => p.id === id)!).filter(Boolean);
  for (let tries = 0; tries < 200; tries++) {
    const ids: string[] = [];
    let total = 0, cells = 0;
    for (const p of [...must, ...rng.shuffle(pool.filter((x) => !must.includes(x)))]) {
      const sc = MODE === 'gold' ? basePrice(p) * 2 : rate(p.id, 2).score;
      const c = p.size === 's' ? 1 : p.size === 'm' ? 2 : 3;
      if (total + sc > BUDGET * 1.08 || cells + c > 15) continue;
      ids.push(p.id); total += sc; cells += c;
      if (total >= BUDGET * 0.92) return { ids, total };
    }
  }
  return { ids: [], total: 0 };
}

let missing = 0;
function lo(ids: string[], uid0: number, style = ''): Loadout {
  const unl = unlockedSet(15);
  const board: Placed[] = [];
  let uid = uid0;
  // 大的先放，避免格子被切碎放不下
  const order = [...ids].sort((a, b) => 'lms'.indexOf(PARTNERS.find((p) => p.id === a)!.size) - 'lms'.indexOf(PARTNERS.find((p) => p.id === b)!.size));
  for (const id of order) { const sp = findSpot(board, unl, id); if (sp) board.push({ uid: uid++, defId: id, star: 2, r: sp[0], c: sp[1] }); else missing++; }
  const rs = (STYLE_RELICS[style] ?? []).slice(0, RELIC_N);
  return { name: '', icon: '', maxHp: 900, board, effects: rs.map((id) => RELIC_MAP[id].effect), relicIds: rs };
}

const names = Object.keys(STYLES);
const wins: Record<string, Record<string, number>> = {};
for (const a of names) { wins[a] = {}; for (const b of names) wins[a][b] = 0; }
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const A = names[i], B = names[j];
  let w = 0;
  for (let k = 0; k < N; k++) {
    const ta = build(A, 100 + k * 7), tb = build(B, 900 + k * 13);
    const swap = k % 2 === 1; // 左右各打一半
    const bt = swap ? new Battle(lo(tb.ids, 500, B), lo(ta.ids, 1, A), k) : new Battle(lo(ta.ids, 1, A), lo(tb.ids, 500, B), k);
    const winner = bt.runToEnd();
    if ((winner === 0) !== swap) w++;
  }
  wins[A][B] = w / N; wins[B][A] = 1 - w / N;
}
console.log(`${RELIC_N ? `带 ${RELIC_N} 个本流派秘宝 · ` : ''}${MODE === 'gold' ? '等金币' : '等强度'}队伍对抗（每队 ★2、总${MODE === 'gold' ? '价格' : '强度'} ≈ ${BUDGET}、主角 900 血，每对 ${N} 场）`);
console.log('        ' + names.map((n) => n.padEnd(5, '　')).join(''));
for (const a of names) console.log(a.padEnd(5, '　') + names.map((b) => (a === b ? '  —  ' : `${Math.round(wins[a][b] * 100)}%`.padStart(4) + ' ')).join('  '));
console.log(`放不下的伙伴：${missing}`);
for (const a of names) console.log(`${a} 平均胜率 ${Math.round((names.filter((b) => b !== a).reduce((n, b) => n + wins[a][b], 0) / (names.length - 1)) * 100)}%`);
