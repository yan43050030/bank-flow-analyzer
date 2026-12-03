// 战前侦察：看一眼对手阵容的主要打法，给出应对办法和克制伙伴
import type { Loadout } from './types';
import { partnerDef } from '../data/partners';

export interface ScoutTag {
  id: 'burn' | 'poison' | 'armor' | 'control' | 'big' | 'swarm' | 'attack' | 'tempo';
  icon: string;
  name: string;
  /** 怎么应对（一句话） */
  tip: string;
  /** 克制伙伴（按推荐顺序） */
  counters: string[];
}

const TAGS: Record<ScoutTag['id'], Omit<ScoutTag, 'id'>> = {
  burn: { icon: '🔥', name: '燃烧流', tip: '燃烧会一直烧：带治疗 / 恢复抵消，叠护甲也能挡掉一半燃烧伤害。', counters: ['wander_medic', 'moon_wisp', 'forest_deer', 'repair_drone', 'overflow_spring'] },
  poison: { icon: '☠️', name: '剧毒流', tip: '剧毒无视护甲、越叠越痛：每次治疗会让剧毒层数减半，带治疗伙伴最管用。', counters: ['wander_medic', 'moon_wisp', 'forest_deer', 'repair_drone', 'overflow_spring'] },
  armor: { icon: '🛡️', name: '护甲 / 回血', tip: '对面很肉：碎甲锤能直接敲碎护甲；剧毒无视护甲，也能磨死它。', counters: ['breaker', 'plague_beetle', 'venom_lily', 'thorn_poison'] },
  control: { icon: '❄️', name: '冰冻 / 减速', tip: '对面会冻住你：镇灵图腾让控制时间大减，大型伙伴本身也更抗控。', counters: ['ward_totem'] },
  big: { icon: '🐘', name: '重炮', tip: '对面靠少数几个大家伙出伤害：霜眸狙手专冻冷却最长的那个。', counters: ['frost_sniper', 'jellyfish'] },
  swarm: { icon: '🐝', name: '多段小攻击', tip: '对面攻击次数多、每下伤害小：石肤卫士让每次受到的伤害都减少，护甲也很划算。', counters: ['stone_skin', 'guard_mech', 'scale_guard'] },
  attack: { icon: '⚔️', name: '直接攻击', tip: '对面以直接攻击为主：护甲和回血都能有效抵挡。', counters: ['guard_mech', 'stone_skin', 'scale_guard'] },
  tempo: { icon: '⏩', name: '加速节奏', tip: '对面出手很快：冰冻 / 减速能打断它的节奏。', counters: ['frost_sniper', 'jellyfish', 'slime'] },
};

/** 读阵容：按每个伙伴的动作估一个分量，挑出最突出的 1～3 种打法 */
export function scoutFoe(l: Loadout, available?: (id: string) => boolean): ScoutTag[] {
  const w: Record<ScoutTag['id'], number> = { burn: 0, poison: 0, armor: 0, control: 0, big: 0, swarm: 0, attack: 0, tempo: 0 };
  let total = 0, attackers = 0, smallHits = 0, bigHitters = 0;
  for (const u of l.board) {
    let d;
    try { d = partnerDef(u.defId); } catch { continue; }
    const weight = (d.tier ?? 1) * (1 + 0.6 * ((u.star ?? 1) - 1));
    total += weight;
    const acts = [...(d.actions ?? []), ...(d.triggers ?? []).flatMap((t) => t.actions ?? [])];
    for (const a of acts) {
      const k = a.kind;
      if (k === 'burn') w.burn += weight;
      else if (k === 'poison') w.poison += weight;
      else if (k === 'shield' || k === 'regen' || k === 'heal') w.armor += weight * 0.8;
      else if (k === 'freeze' || k === 'slow') w.control += weight;
      else if (k === 'haste') w.tempo += weight * 0.7;
      else if (k === 'attack') {
        w.attack += weight * 0.6;
        attackers++;
        const per = (a.value ?? 0) * (u.star === 3 ? 3 : u.star === 2 ? 1.8 : 1);
        if (per <= 18 || (a.hits ?? 1) >= 2) smallHits++;
        if (d.size === 'l' || per >= 60) bigHitters++;
      }
    }
  }
  if (attackers >= 4 && smallHits >= attackers * 0.6) w.swarm += total * 0.35;
  if (bigHitters >= 1 && bigHitters <= 2 && l.board.length >= 3) w.big += total * 0.25 * bigHitters;
  if ((l.effects ?? []).some((e) => e.burnPlus || e.startEnemyBurn)) w.burn += 2;
  if ((l.effects ?? []).some((e) => e.poisonPlus || e.startEnemyPoison)) w.poison += 2;
  if (!total) return [];
  const ranked = (Object.keys(w) as ScoutTag['id'][])
    .filter((k) => w[k] >= total * 0.28)
    .sort((a, b) => w[b] - w[a])
    .slice(0, 3);
  // 只靠直接攻击、又没有更具体的标签时才显示「直接攻击」
  const tags = ranked.filter((k) => k !== 'attack' || ranked.length === 1);
  return tags.map((id) => ({ id, ...TAGS[id], counters: TAGS[id].counters.filter((c) => !available || available(c)).slice(0, 3) }));
}
