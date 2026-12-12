// ★3 进化分支（经典 / 故事模式）：伙伴升到史诗时选一条进化路线。
// 通用 4 条（破军 / 疾风 / 锐眼 / 灯守）用词条实现；常用伙伴另有 1 条专属进化（v2.14），
// 专属进化用现成的东西拼：词条、特性（暴击 / 重伤 / 抗性…）、开战加成、每次激活多一个行动。
import type { Affix } from './affix';
import type { Action, PartnerDef, Stat, UnitTraits } from './types';
import { isDamageDef, scaleAction } from './stats';
import { KIND_NAME_ZH } from './kindNames';

export type EvoId = string;
export interface EvoDef {
  id: EvoId;
  name: string;
  icon: string;
  desc: string;
  affixes: Affix[];
  /** 专属：属于哪个伙伴 */
  owner?: string;
  /** 专属：每次激活多做的行动（按 ★1 数值写，战斗时和本体一样随星级 / 等级放大） */
  acts?: Action[];
  /** 专属：开战时的加成（穿甲、碎甲…） */
  stats?: Partial<Record<Stat, number>>;
  /** 专属：特性（暴击、重伤、吸血、抗性…，叠加在伙伴原有数值上） */
  tr?: UnitTraits;
}

const GENERIC: Record<string, EvoDef> = {
  might: { id: 'might', name: '破军', icon: '⚔️', desc: '所有效果 +15%', affixes: [{ k: 'power', v: 15 }] },
  swift: { id: 'swift', name: '疾风', icon: '🌀', desc: '冷却 -10%（出手更快）', affixes: [{ k: 'haste', v: 10 }] },
  keen: { id: 'keen', name: '锐眼', icon: '🎯', desc: '暴击率 +12%、暴击伤害 +30%', affixes: [{ k: 'crit', v: 12 }, { k: 'critDmg', v: 30 }] },
  ward: { id: 'ward', name: '灯守', icon: '🛡️', desc: '主角最大生命 +50、开战护甲 +50', affixes: [{ k: 'vigor', v: 50 }, { k: 'guard', v: 50 }] },
};

type X = Omit<EvoDef, 'id' | 'desc' | 'affixes' | 'owner'> & { affixes?: Affix[]; flavor: string };
/** 专属进化：强度大致对齐「破军」（所有效果 +15%），用整局模拟复核过 */
const EXCLUSIVE: Record<string, X> = {
  thorn_vine: { name: '绞杀藤', icon: '🌿', flavor: '藤蔓缠住对手的手脚', acts: [{ kind: 'slow', value: 0.5, sel: 'random' }], affixes: [{ k: 'power', v: 6 }] },
  venom_bat: { name: '毒翼风暴', icon: '🦇', flavor: '振翅时洒下毒粉', acts: [{ kind: 'poison', value: 0.5 }], affixes: [{ k: 'haste', v: 4 }] },
  merchant_rat: { name: '金牙', icon: '🪙', flavor: '专咬要害', affixes: [{ k: 'crit', v: 10 }], tr: { grievous: 20 } },
  mantis: { name: '千刃', icon: '🗡️', flavor: '双刃之后再补一刀', acts: [{ kind: 'attack', value: 2.5 }], tr: { critDmg: 25 } },
  ember_whelp: { name: '余烬吐息', icon: '🔥', flavor: '火星越吐越旺', acts: [{ kind: 'burn', value: 0.7 }] },
  frost_whelp: { name: '永冻之鳞', icon: '❄️', flavor: '寒气再冻住一个对手', acts: [{ kind: 'freeze', value: 0.35, sel: 'random' }] },
  toad: { name: '毒囊爆裂', icon: '🐸', flavor: '毒囊鼓到极限', acts: [{ kind: 'poison', value: 0.7 }] },
  wick_mouse: { name: '长明灯芯', icon: '🕯️', flavor: '灯芯的光照亮身边的伙伴', acts: [{ kind: 'haste', value: 0.2, sel: 'adjacent' }], affixes: [{ k: 'power', v: 5 }] },
  spore_cap: { name: '黏菌孢子', icon: '🍄', flavor: '孢子黏住对手的伙伴', acts: [{ kind: 'slow', value: 0.4, sel: 'random' }], affixes: [{ k: 'power', v: 5 }] },
  gale_hare: { name: '风暴之足', icon: '🐇', flavor: '跑得更快、踢得更准', affixes: [{ k: 'haste', v: 7 }, { k: 'crit', v: 8 }] },
  red_whelp: { name: '龙威', icon: '🐲', flavor: '龙爪撕开护甲', stats: { pierce: 4 }, affixes: [{ k: 'power', v: 8 }] },
  rev_scale: { name: '逆鳞反噬', icon: '💢', flavor: '被逼急了下手最狠', affixes: [{ k: 'crit', v: 6 }, { k: 'critDmg', v: 45 }] },
  falconer: { name: '鹰群', icon: '🦅', flavor: '再放出两只猎鹰', acts: [{ kind: 'attack', value: 1.3, hits: 2 }] },
  wind_chime: { name: '清音', icon: '🎐', flavor: '铃声更急', affixes: [{ k: 'haste', v: 14 }] },
  forest_deer: { name: '林泉', icon: '🦌', flavor: '鹿角下涌出泉水', acts: [{ kind: 'regen', value: 1 }] },
  fire_fox: { name: '九尾', icon: '🦊', flavor: '每条尾巴都带着火', acts: [{ kind: 'burn', value: 0.35, hits: 2 }] },
  ember_imp: { name: '契约火', icon: '😈', flavor: '小恶魔加价卖火', acts: [{ kind: 'burn', value: 0.4 }], affixes: [{ k: 'power', v: 6 }] },
  tinder_lizard: { name: '燎原', icon: '🦎', flavor: '火种落地成片', acts: [{ kind: 'burn', value: 0.7 }] },
  pangolin: { name: '滚甲冲撞', icon: '🛡️', flavor: '缩成球撞过去', acts: [{ kind: 'shieldBash', value: 2 }] },
  sunflower: { name: '向阳', icon: '🌻', flavor: '阳光直接治愈主角', acts: [{ kind: 'heal', value: 3 }] },
  viper: { name: '七寸', icon: '🐍', flavor: '一口咬在要害', affixes: [{ k: 'crit', v: 12 }], tr: { grievous: 25 } },
  smith_apprentice: { name: '出师', icon: '⚒️', flavor: '手艺练熟了', affixes: [{ k: 'haste', v: 12 }, { k: 'power', v: 4 }] },
  spark_wisp: { name: '电光', icon: '⚡', flavor: '火花蹦到身边伙伴身上', acts: [{ kind: 'haste', value: 0.2, sel: 'adjacent' }], affixes: [{ k: 'power', v: 5 }] },
  slime: { name: '分裂', icon: '🟢', flavor: '分出一团再黏一个', acts: [{ kind: 'slow', value: 0.5, sel: 'random' }], affixes: [{ k: 'power', v: 4 }] },
  gold_beetle: { name: '点金', icon: '🪲', flavor: '金壳反光晃瞎对手', affixes: [{ k: 'crit', v: 12 }, { k: 'critDmg', v: 35 }] },
  thorn_crown: { name: '荆冠反刺', icon: '👑', flavor: '护甲上长出尖刺', acts: [{ kind: 'attack', value: 3 }] },
  pyro_drake: { name: '熔核', icon: '🌋', flavor: '龙心烧得更旺', acts: [{ kind: 'burn', value: 1 }], affixes: [{ k: 'power', v: 4 }] },
  medusa: { name: '石化凝视', icon: '👁️', flavor: '看谁谁就动不了', acts: [{ kind: 'freeze', value: 0.4, sel: 'random' }] },
  battle_mech: { name: '过载', icon: '🤖', flavor: '拆掉限速器', affixes: [{ k: 'haste', v: 10 }, { k: 'crit', v: 5 }] },
  breaker: { name: '粉碎', icon: '🔨', flavor: '专砸护甲', stats: { shred: 30 }, affixes: [{ k: 'power', v: 6 }] },
  ancient_tree: { name: '年轮', icon: '🌳', flavor: '每圈年轮都多一分生命', acts: [{ kind: 'maxhp', value: 4 }] },
  gu_witch: { name: '万蛊', icon: '🪲', flavor: '蛊虫越养越多', acts: [{ kind: 'poison', value: 0.3 }], affixes: [{ k: 'power', v: 8 }] },
  jade_dragon: { name: '翡翠毒息', icon: '🐉', flavor: '毒息里带着冰碴', acts: [{ kind: 'slow', value: 0.5, sel: 'random' }], affixes: [{ k: 'power', v: 6 }] },
  phoenix: { name: '涅槃', icon: '🐦‍🔥', flavor: '火焰里带着生机', acts: [{ kind: 'regen', value: 0.6 }], affixes: [{ k: 'power', v: 4 }] },
};

const AFFIX_TXT: Record<string, (v: number) => string> = {
  power: (v) => `所有效果 +${v}%`, haste: (v) => `冷却 -${v}%`, crit: (v) => `暴击率 +${v}%`, critDmg: (v) => `暴击伤害 +${v}%`,
  flat: (v) => `主效果每次 +${v}`, guard: (v) => `开战护甲 +${v}`, vigor: (v) => `主角最大生命 +${v}`,
};
const SEL_TXT: Record<string, string> = { random: '随机 1 个敌方伙伴', adjacent: '相邻伙伴', row: '同一行伙伴', all: '全部' };
const TR_TXT: Record<string, string> = { crit: '暴击率', critDmg: '暴击伤害', grievous: '重伤', lifesteal: '吸血', resPoison: '抗毒', resBurn: '抗火', controlResist: '抗控' };
const STAT_TXT: Record<string, (v: number) => string> = { pierce: (v) => `穿甲 ${v}`, shred: (v) => `打在护甲上 +${v}%` };

function actText(a: Action): string {
  const s = scaleAction(a, 3);
  const n = s.value;
  switch (a.kind) {
    case 'slow': case 'freeze': return `${a.kind === 'slow' ? '减速' : '冻结'}${SEL_TXT[a.sel ?? 'random'] ?? ''} ${n} 秒`;
    case 'haste': return `让${SEL_TXT[a.sel ?? 'adjacent'] ?? ''}加速 ${n} 秒`;
    case 'shieldBash': return `盾击（造成护甲 ${n}% 的伤害）`;
    case 'maxhp': return `主角最大生命 +${n}`;
    case 'heal': return `治疗主角 ${n}`;
    case 'regen': return `恢复 ${n} 层`;
    case 'attack': return a.hits && a.hits > 1 ? `${n} 伤害 ×${a.hits}` : `${n} 伤害`;
    default: return `${n} 层${KIND_NAME_ZH[a.kind] ?? a.kind}${a.hits && a.hits > 1 ? ` ×${a.hits}` : ''}`;
  }
}

function describe(x: X): string {
  const parts: string[] = [];
  if (x.acts?.length) parts.push(`每次激活额外：${x.acts.map(actText).join('、')}`);
  for (const [k, v] of Object.entries(x.stats ?? {})) parts.push(STAT_TXT[k]?.(v as number) ?? `${k} +${v}`);
  for (const [k, v] of Object.entries(x.tr ?? {})) parts.push(`${TR_TXT[k] ?? k} +${v}${k === 'controlResist' ? '' : '%'}`);
  for (const a of x.affixes ?? []) parts.push(AFFIX_TXT[a.k](a.v));
  return parts.join('，');
}

export const EVOS: Record<EvoId, EvoDef> = { ...GENERIC };
for (const [owner, x] of Object.entries(EXCLUSIVE)) {
  const id = `x_${owner}`;
  EVOS[id] = { id, owner, name: x.name, icon: x.icon, desc: `${x.flavor}。${describe(x)}`, affixes: x.affixes ?? [], acts: x.acts, stats: x.stats, tr: x.tr };
}
/** 有专属进化的伙伴 */
export const EVO_OWNERS = Object.keys(EXCLUSIVE);

/** 进化选项：专属（有的话）排第一；通用里都有破军、疾风；打伤害的多一条锐眼，辅助型多一条灯守 */
export function evoChoices(def: PartnerDef): EvoId[] {
  const own = EVOS[`x_${def.id}`] ? [`x_${def.id}`] : [];
  if (def.cd === undefined) return [...own, 'might', 'ward'];
  return [...own, 'might', 'swift', isDamageDef(def) ? 'keen' : 'ward'];
}

/** 战斗时：专属进化带来的额外行动 / 开战加成 / 特性 */
export function evoBattle(evo: EvoId | undefined): Pick<EvoDef, 'acts' | 'stats' | 'tr'> | undefined {
  const e = evo ? EVOS[evo] : undefined;
  return e?.owner ? e : undefined;
}
