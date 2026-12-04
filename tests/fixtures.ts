// 规则测试专用伙伴：数值固定，只用来验证规则，和正式伙伴数据（会被调平衡）脱钩
import type { PartnerDef } from '../src/core/types';
import { PARTNER_MAP } from '../src/data/partners';

const base = { icon: 'x', art: 'cog', race: 'beast' as const, size: 's' as const, orient: 'h' as const, tier: 1 as const };
export const FIX: PartnerDef[] = [
  { ...base, id: 't_atk', name: '测试攻击', cd: 5, actions: [{ kind: 'attack', value: 8 }] },
  { ...base, id: 't_poison', name: '测试剧毒', cd: 7, actions: [{ kind: 'poison', value: 1, hits: 3 }] },
  { ...base, id: 't_burn', name: '测试燃烧', cd: 6, actions: [{ kind: 'burn', value: 6 }] },
  { ...base, id: 't_heal', name: '测试治疗', cd: 5, actions: [{ kind: 'heal', value: 10 }] },
  { ...base, id: 't_left', name: '测试左触发', actions: [], triggers: [{ on: 'allyActivate', from: 'left', fromGroup: 'damage', actions: [{ kind: 'attack', value: 9 }] }] },
  { ...base, id: 't_freeze', name: '测试冰冻', cd: 6, actions: [{ kind: 'freeze', value: 2, sel: 'random' }] },
  { ...base, id: 't_big', name: '测试大型', size: 'l', cd: 10, actions: [{ kind: 'attack', value: 30 }] },
  { ...base, id: 't_mid', name: '测试中型', size: 'm', cd: 10, actions: [{ kind: 'attack', value: 30 }] },
  { ...base, id: 't_bomb', name: '测试自爆', race: 'mech', cd: 4, actions: [{ kind: 'attack', value: 6 }], durability: 3, deathActions: [{ kind: 'attack', value: 20 }], deathSpawn: 't_token' },
  { ...base, id: 't_token', name: '测试召唤物', race: 'mech', cd: 4, token: true, actions: [{ kind: 'attack', value: 5 }] },
  { ...base, id: 't_seed', name: '测试种子', race: 'plant', actions: [], expire: 6, deathSpawn: 't_token', spawnCount: 2 },
  { ...base, id: 't_mechfan', name: '测试机械迷', race: 'mech', actions: [], triggers: [{ on: 'allyDestroyed', fromRace: 'mech', actions: [{ kind: 'shield', value: 15 }] }] },
  { ...base, id: 't_egg', name: '测试蛋', race: 'dragon', actions: [], expire: 8, deathSpawn: 't_grow' },
  { ...base, id: 't_grow', name: '测试成长', race: 'dragon', cd: 6, actions: [{ kind: 'attack', value: 10 }], triggers: [{ on: 'selfActivate', buffs: [{ stat: 'attack', amount: 2, target: 'self' }] }] },
  { ...base, id: 't_king', name: '测试龙王', race: 'dragon', size: 'l', cd: 13, actions: [{ kind: 'attack', value: 50 }], triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 8, target: 'self', perRace: 'dragon' }] }] },
  { ...base, id: 't_recast', name: '测试连发', cd: 5, actions: [{ kind: 'attack', value: 10 }], triggers: [{ on: 'selfActivate', nth: 2, recast: true }] },
  { ...base, id: 't_det', name: '测试引爆', cd: 9, actions: [{ kind: 'detonate', value: 2 }] },
  { ...base, id: 't_lance', name: '测试长枪', orient: 'v', cd: 6, actions: [{ kind: 'attack', value: 10 }], triggers: [{ on: 'battleStart', buffs: [{ stat: 'attack', amount: 7, target: 'self', perLine: 'col' }] }] },
  { ...base, id: 't_horn', name: '测试号角', actions: [], triggers: [{ on: 'battleStart', buffs: [{ stat: 'cdPct', amount: 20, target: 'row' }] }] },
  { ...base, id: 't_crit', name: '测试必暴', cd: 5, crit: 100, actions: [{ kind: 'poison', value: 2 }, { kind: 'shield', value: 5 }] },
  { ...base, id: 't_reflect', name: '测试反伤', race: 'plant', cd: 5, actions: [{ kind: 'shield', value: 10 }], reflectPer10Shield: 4 },
  { ...base, id: 't_seller', name: '测试出售', cd: 5, actions: [{ kind: 'attack', value: 5 }], triggers: [{ on: 'sell', gold: 2, buffs: [{ stat: 'attack', amount: 2, target: 'adjacent', permanent: true }] }] },
  { ...base, id: 't_hound', name: '测试猎犬', cd: 7, actions: [{ kind: 'attack', value: 20 }], triggers: [{ on: 'arenaWin', buffs: [{ stat: 'attack', amount: 5, target: 'self', permanent: true }] }] },
  { ...base, id: 't_burncrit', name: '测试必暴燃烧', cd: 5, crit: 100, actions: [{ kind: 'burn', value: 6 }] },
  { ...base, id: 't_regen', name: '测试恢复', cd: 1, actions: [{ kind: 'regen', value: 3 }] },
  { ...base, id: 't_respoison', name: '测试抗毒', actions: [], resPoison: 30 },
  { ...base, id: 't_grievous', name: '测试重伤', cd: 5, crit: 100, grievous: 40, actions: [{ kind: 'attack', value: 1 }] },
];
for (const d of FIX) PARTNER_MAP[d.id] = d;
