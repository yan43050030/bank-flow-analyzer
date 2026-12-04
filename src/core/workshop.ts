// 灯火工坊的召唤：按"缺什么能力"筛伙伴
import type { ActionKind, PartnerDef } from './types';

const kinds = (d: PartnerDef): Set<ActionKind> => new Set([...d.actions, ...(d.triggers ?? []).flatMap((t) => t.actions ?? []), ...(d.deathActions ?? [])].map((a) => a.kind));

/** 召唤时可以选的能力：[id, 名字, 图标, 判断] */
export const SUMMON_TAGS: [string, string, string, (d: PartnerDef) => boolean][] = [
  ['break', '破甲', '🔨', (d) => !!d.shieldBreak],
  ['grievous', '重伤', '🩸', (d) => !!d.grievous],
  ['crit', '暴击', '🎯', (d) => (d.crit ?? 0) >= 15 || !!d.critDmg],
  ['lifesteal', '吸血', '🦇', (d) => !!d.lifesteal],
  ['control', '控制', '❄️', (d) => kinds(d).has('freeze') || kinds(d).has('slow')],
  ['heal', '治疗恢复', '💚', (d) => kinds(d).has('heal') || kinds(d).has('regen')],
  ['shield', '护甲', '🛡️', (d) => kinds(d).has('shield')],
  ['poison', '剧毒', '☠️', (d) => kinds(d).has('poison')],
  ['burn', '燃烧', '🔥', (d) => kinds(d).has('burn')],
  ['haste', '加速', '💨', (d) => kinds(d).has('haste')],
  ['attack', '直接攻击', '⚔️', (d) => kinds(d).has('attack')],
  ['resist', '抗毒 / 抗火 / 抗控', '🧪', (d) => !!(d.resPoison || d.resBurn || d.controlResist)],
];
export const SUMMON_TAG_MAP = Object.fromEntries(SUMMON_TAGS.map((t) => [t[0], t]));
