// ★3 进化分支（经典 / 故事模式）：伙伴升到史诗时选一条进化路线，效果用词条实现（战斗引擎已支持）。
import type { Affix } from './affix';
import type { PartnerDef } from './types';
import { isDamageDef } from './stats';

export type EvoId = 'might' | 'swift' | 'keen' | 'ward';
export interface EvoDef { id: EvoId; name: string; icon: string; desc: string; affixes: Affix[] }

export const EVOS: Record<EvoId, EvoDef> = {
  might: { id: 'might', name: '破军', icon: '⚔️', desc: '所有效果 +15%', affixes: [{ k: 'power', v: 15 }] },
  swift: { id: 'swift', name: '疾风', icon: '🌀', desc: '冷却 -10%（出手更快）', affixes: [{ k: 'haste', v: 10 }] },
  keen: { id: 'keen', name: '锐眼', icon: '🎯', desc: '暴击率 +12%、暴击伤害 +30%', affixes: [{ k: 'crit', v: 12 }, { k: 'critDmg', v: 30 }] },
  ward: { id: 'ward', name: '灯守', icon: '🛡️', desc: '主角最大生命 +50、开战护甲 +50', affixes: [{ k: 'vigor', v: 50 }, { k: 'guard', v: 50 }] },
};

/** 每个伙伴给 3 条路：都有破军、疾风；打伤害的多一条锐眼，辅助型多一条灯守 */
export function evoChoices(def: PartnerDef): EvoId[] {
  if (def.cd === undefined) return ['might', 'ward'];
  return ['might', 'swift', isDamageDef(def) ? 'keen' : 'ward'];
}
