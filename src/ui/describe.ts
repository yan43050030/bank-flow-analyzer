import type { Action, Buff, PartnerDef, Star, Trigger, ActionKind } from '../core/types';
import { RACE_INFO, partnerDef } from '../data/partners';
import { scaleAction, scaledCd, scaleTrigger, mainKind } from '../core/stats';

export const KIND_NAME: Record<ActionKind, string> = {
  attack: '攻击', poison: '剧毒', burn: '燃烧', heal: '治疗', shield: '护甲', regen: '恢复', haste: '加速', slow: '减速', freeze: '冰冻',
};

export const KIND_CLASS: Record<ActionKind | 'passive', string> = {
  attack: 'k-attack', poison: 'k-poison', burn: 'k-burn', heal: 'k-heal', shield: 'k-shield', regen: 'k-heal', haste: 'k-haste', slow: 'k-slow', freeze: 'k-freeze', passive: 'k-passive',
};

export function sizeLabel(def: PartnerDef) {
  if (def.size === 's') return '小型';
  return (def.size === 'm' ? '中型' : '大型') + (def.orient === 'h' ? '·横' : '·竖');
}

export function typeLabel(def: PartnerDef) {
  const k = mainKind(def);
  if (k === 'passive') return def.expire ? '孵化' : '被动';
  if (def.cd === undefined) return '触发·' + KIND_NAME[k];
  return KIND_NAME[k];
}

const DIR_TEXT = { adjacent: '相邻', left: '左侧相邻', right: '右侧相邻', up: '上方相邻', down: '下方相邻', other: '其他' } as const;

export function actionText(a: Action): string {
  const n = a.hits && a.hits > 1 ? `${a.value}×${a.hits}` : `${a.value}`;
  const cnt = a.count && a.count > 1 ? `${a.count} 个` : '1 个';
  switch (a.kind) {
    case 'attack': return `造成 ${n} 点伤害`;
    case 'poison': return `施加 ${n} 层剧毒`;
    case 'burn': return `施加 ${n} 层燃烧`;
    case 'heal': return `治疗 ${n} 点生命`;
    case 'shield': return `获得 ${n} 点护甲`;
    case 'regen': return `获得 ${n} 层恢复`;
    case 'haste':
      if (a.sel === 'self') return `自身加速 ${a.value} 秒`;
      if (a.sel === 'adjacent') return `相邻伙伴加速 ${a.value} 秒`;
      if (a.sel === 'all') return `所有伙伴加速 ${a.value} 秒`;
      return `随机 ${cnt}伙伴加速 ${a.value} 秒`;
    case 'slow': return `随机 ${cnt}敌方伙伴减速 ${a.value} 秒`;
    case 'freeze': return `冻结随机 ${cnt}敌方伙伴 ${a.value} 秒`;
  }
}

function buffText(b: Buff): string {
  const who = {
    self: '此伙伴', adjacent: '相邻伙伴', 'up-down': '上下相邻伙伴', 'left-right': '左右相邻伙伴', allAllies: '所有伙伴',
    kindAllies: `所有${b.kindFilter ? KIND_NAME[b.kindFilter] : ''}伙伴`,
    raceAllies: `所有${b.raceFilter ? RACE_INFO[b.raceFilter].name : ''}伙伴`,
  }[b.target];
  const per = b.perRace ? `每有 1 个其他${RACE_INFO[b.perRace].name}，` : '';
  switch (b.stat) {
    case 'crit': return `${per}${who}暴击率 +${b.amount}%`;
    case 'critDmg': return `${per}${who}暴击伤害 +${b.amount}%`;
    case 'cdPct': return `${per}${who}冷却 -${b.amount}%`;
    case 'attack': return `${per}${who}伤害 +${b.amount}`;
    default: return `${per}${who}${KIND_NAME[b.stat]} +${b.amount}`;
  }
}

function triggerHead(t: Trigger): string {
  switch (t.on) {
    case 'allyDestroyed': return `其他${t.fromRace ? RACE_INFO[t.fromRace].name : ''}伙伴自毁时`;
    case 'battleStart': return '开战时';
    case 'enemyFrozen': return '敌方伙伴被冻结时';
    case 'selfHasted': return '此伙伴被加速时';
    case 'enemyHealed': return '敌方被治疗时';
    case 'selfActivate': return '此伙伴每次激活后';
    case 'allyActivate': {
      const dir = DIR_TEXT[t.from ?? 'other'];
      const grp = t.fromKind ? KIND_NAME[t.fromKind] : t.fromGroup === 'damage' ? '伤害' : t.fromGroup === 'support' ? '辅助' : '';
      return `${dir}的${grp}伙伴激活时`;
    }
  }
}

export function triggerText(t: Trigger): string {
  const parts = [...(t.actions ?? []).map(actionText), ...(t.buffs ?? []).map(buffText)];
  const temp = t.buffs?.length && t.on !== 'battleStart' ? '（本场战斗）' : '';
  return `${triggerHead(t)}：${parts.join('，')}${temp}`;
}

export interface UnitDesc {
  cd?: number;
  lines: string[];
}

export function describe(def: PartnerDef, star: Star): UnitDesc {
  const lines: string[] = [];
  const acts = def.actions.map((a) => scaleAction(a, star));
  if (acts.length) lines.push('激活时：' + acts.map(actionText).join('，'));
  for (const t of def.triggers ?? []) lines.push(triggerText(scaleTrigger(t, star)));
  if (def.expire !== undefined) lines.push(`开战 ${def.expire} 秒后消失` + (def.deathSpawn ? `，变成同星级的「${partnerDef(def.deathSpawn).name}」` : ''));
  if (def.durability !== undefined) {
    const da = (def.deathActions ?? []).map((a) => scaleAction(a, star));
    lines.push(`耐久 ${def.durability}：激活 ${def.durability} 次后自毁` + (da.length ? `，${da.map(actionText).join('，')}` : ''));
    if (def.deathSpawn) lines.push(`亡语：在原位置生成同星级的「${partnerDef(def.deathSpawn).name}」`);
  }
  if (def.crit) lines.push(`暴击率 ${def.crit}%`);
  if (def.critDmg) lines.push(`暴击伤害 +${def.critDmg}%`);
  return { cd: scaledCd(def, star), lines };
}
