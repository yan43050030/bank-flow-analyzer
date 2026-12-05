import type { Action, Buff, PartnerDef, Star, Trigger, ActionKind, TriggerCond } from '../core/types';
import { RACE_INFO, partnerDef } from '../data/partners';
import { scaleAction, scaledCd, scaleTrigger, mainKind } from '../core/stats';

export const KIND_NAME: Record<ActionKind, string> = {
  attack: '攻击', poison: '剧毒', burn: '燃烧', heal: '治疗', shield: '护甲', regen: '恢复', haste: '加速', slow: '减速', freeze: '冰冻', detonate: '引爆', shieldBash: '盾击', maxhp: '生命上限', rend: '撕裂',
};

export const KIND_CLASS: Record<ActionKind | 'passive', string> = {
  attack: 'k-attack', poison: 'k-poison', burn: 'k-burn', heal: 'k-heal', shield: 'k-shield', regen: 'k-heal', haste: 'k-haste', slow: 'k-slow', freeze: 'k-freeze', detonate: 'k-burn', shieldBash: 'k-attack', maxhp: 'k-heal', rend: 'k-attack', passive: 'k-passive',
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

const DIR_TEXT = { adjacent: '相邻', left: '左侧相邻', right: '右侧相邻', up: '上方相邻', down: '下方相邻', row: '同一行', col: '同一列', other: '其他' } as const;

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
      if (a.sel === 'self') return `⚡充能 ${a.value} 秒（自己的冷却立刻前进）`;
      if (a.sel === 'adjacent') return `相邻伙伴加速 ${a.value} 秒`;
      if (a.sel === 'row') return `同一行的伙伴加速 ${a.value} 秒`;
      if (a.sel === 'col') return `同一列的伙伴加速 ${a.value} 秒`;
      if (a.sel === 'all') return `所有伙伴加速 ${a.value} 秒`;
      return `随机 ${cnt}伙伴加速 ${a.value} 秒`;
    case 'detonate': return `引爆敌方燃烧：每层造成 ${a.value} 点伤害，烧掉一半层数（剩下的继续烧）`;
    case 'shieldBash': return `造成等于我方当前护甲 ${a.value}% 的伤害`;
    case 'maxhp': return `我方最大生命 +${a.value}（同时回复）`;
    case 'rend': return `撕裂：造成敌方最大生命 ${rendPct(a.value)}% 的伤害${a.hits && a.hits > 1 ? ` ×${a.hits}` : ''}（护甲可挡）`;
    case 'slow': return a.sel === 'slowest' ? `冷却最长的 ${cnt}敌方伙伴减速 ${a.value} 秒` : `随机 ${cnt}敌方伙伴减速 ${a.value} 秒`;
    case 'freeze': return a.sel === 'all' ? `冻结所有敌方伙伴 ${a.value} 秒` : a.sel === 'slowest' ? `冻结冷却最长的 ${cnt}敌方伙伴 ${a.value} 秒` : `冻结随机 ${cnt}敌方伙伴 ${a.value} 秒`;
  }
  return '';
}

/** 撕裂数值是千分比：12 → 1.2 */
export const rendPct = (v: number) => Math.round(v) / 10;

function buffText(b: Buff): string {
  const who = {
    self: '此伙伴', adjacent: '相邻伙伴', 'up-down': '上下相邻伙伴', 'left-right': '左右相邻伙伴', row: '同一行的伙伴', col: '同一列的伙伴', allAllies: '所有伙伴',
    kindAllies: `所有${b.kindFilter ? KIND_NAME[b.kindFilter] : ''}伙伴`,
    raceAllies: `所有${b.raceFilter ? RACE_INFO[b.raceFilter].name : ''}伙伴`,
  }[b.target];
  const filt = (b.kindFilter && b.target !== 'kindAllies' ? `${KIND_NAME[b.kindFilter]}` : '') + (b.raceFilter && b.target !== 'raceAllies' ? RACE_INFO[b.raceFilter].name : '');
  const whoF = filt ? who.replace('伙伴', filt + '伙伴') : who;
  const per = b.perRace ? `每有 1 个其他${RACE_INFO[b.perRace].name}（最多算 ${b.perRaceMax ?? 4} 个），` : b.perLine ? `同一${b.perLine === 'row' ? '行' : '列'}每有 1 个其他伙伴，` : '';
  // "此伙伴伤害永久 +3"：永久放在数值前面读起来才通顺
  const perm = b.permanent ? '永久 ' : '';
  const W = whoF;
  switch (b.stat) {
    case 'crit': return `${per}${W}暴击率${perm ? '永久' : ''} +${b.amount}%`;
    case 'critDmg': return `${per}${W}暴击伤害${perm ? '永久' : ''} +${b.amount}%`;
    case 'cdPct': return `${per}${W}冷却${perm ? '永久' : ''} -${b.amount}%`;
    case 'attack': return `${per}${W}伤害${perm ? '永久' : ''} +${b.amount}（连击每下都加）`;
    case 'pierce': return `${per}${W}的攻击穿甲 ${b.amount}（对方有护甲时，每下额外打碎 ${b.amount} 点护甲）`;
    case 'atkPct': return `${per}${W}直接伤害 +${b.amount}%`;
    case 'shred': return `${per}${W}的攻击打护甲 +${b.amount}%`;
    default: return `${per}${W}${KIND_NAME[b.stat]}${perm ? '永久' : ''} +${b.amount}`;
  }
}

export const COND_TEXT: Record<TriggerCond, string> = { solo: '【独行】我方只有一个伤害伙伴', large: '【有巨物】我方有其他大型伙伴', pure: '【纯血】我方伙伴全是同族', low: '【背水】我方生命低于一半' };

function triggerHead(t: Trigger): string {
  const c = t.cond ? COND_TEXT[t.cond].replace(/^(【[^】]+】)(.*)$/, '$1若$2，') : '';
  return c + triggerHead0(t);
}

function triggerHead0(t: Trigger): string {
  switch (t.on) {
    case 'allyCrit': { const who = t.from && t.from !== 'other' ? `${DIR_TEXT[t.from]}的伙伴` : '我方其他伙伴'; return t.nth ? `${who}每暴击 ${t.nth} 次` : `${who}暴击时`; }
    case 'shieldGained': return t.nth ? `我方每第 ${t.nth} 次从别处获得护甲` : '我方从别处获得护甲时';
    case 'enemyActivate': return t.nth ? `敌方伙伴每出手 ${t.nth} 次` : '敌方伙伴出手时';
    case 'allyDestroyed': return `其他${t.fromRace ? RACE_INFO[t.fromRace].name : ''}伙伴自毁时`;
    case 'battleStart': return '开战时';
    case 'enemyFrozen': return '敌方伙伴被冻结时';
    case 'selfHasted': return '此伙伴被加速时';
    case 'enemyHealed': return '敌方被治疗时';
    case 'selfActivate': return t.nth ? `此伙伴每第 ${t.nth} 次激活` : '此伙伴每次激活后';
    case 'allyHasted': return '我方伙伴被加速时';
    case 'battleWin': return '每赢一场战斗（战斗结束后）';
    case 'buy': return '买下 / 俘获时';
    case 'sell': return '出售时';
    case 'starUp': return '升星时';
    case 'arenaWin': return '每赢一场奖杯擂台';
    case 'allyActivate': {
      const dir = DIR_TEXT[t.from ?? 'other'];
      const grp = t.fromKind ? KIND_NAME[t.fromKind] : t.fromGroup === 'damage' ? '伤害' : t.fromGroup === 'support' ? '辅助' : '';
      // "相邻的伙伴" / "其他伤害伙伴"：「其他」后面不加「的」
      return dir === '其他' ? `其他${grp}伙伴激活时` : `${dir}的${grp}伙伴激活时`;
    }
  }
}

export function triggerText(t: Trigger): string {
  const parts = [...(t.recast ? ['连发（再激活一次）'] : []), ...(t.actions ?? []).map(actionText), ...(t.buffs ?? []).map(buffText), ...(t.gold ? [`获得 ${t.gold} 金币`] : [])];
  const temp = t.buffs?.length && t.on !== 'battleStart' && !t.buffs.every((b) => b.permanent) ? '（本场战斗）' : '';
  return `${triggerHead(t)}：${parts.join('，')}${temp}`;
}

export interface UnitDesc {
  cd?: number;
  lines: string[];
}

export function describe(def: PartnerDef, star: Star): UnitDesc {
  const lines: string[] = [];
  const acts = def.actions.map((a) => scaleAction(a, star, 0, def.starMult));
  if (acts.length) lines.push('激活时：' + acts.map(actionText).join('，'));
  for (const t of def.triggers ?? []) lines.push(triggerText(scaleTrigger(t, star)));
  if (def.expire !== undefined && def.deathSpawn) {
    const n = def.spawnCount ?? 1;
    lines.push(`开战 ${def.expire} 秒后消失，变成${n > 1 ? ` ${n} 个` : ''}同星级的「${partnerDef(def.deathSpawn).name}」（永久成长会继承给它${n > 1 ? '；格子不够时，放不下的会并进第一个，每并一个 +1 星' : ''}）`);
  } else if (def.expire !== undefined) lines.push(`开战 ${def.expire} 秒后消失`);
  if (def.durability !== undefined) {
    const da = (def.deathActions ?? []).map((a) => scaleAction(a, star));
    lines.push(`耐久 ${def.durability}：激活 ${def.durability} 次后自毁` + (da.length ? `，${da.map(actionText).join('，')}` : ''));
    if (def.deathSpawn) lines.push(`亡语：在原位置生成${def.spawnCount && def.spawnCount > 1 ? ` ${def.spawnCount} 个` : ''}同星级的「${partnerDef(def.deathSpawn).name}」`);
  }
  if (def.forge) lines.push(`磨刀成长：在阵上每打赢一场，每次给相邻伙伴的攻击加成 +${def.forge.per}（★1 最多 +${def.forge.cap[0]}、★2 +${def.forge.cap[1]}、★3 +${def.forge.cap[2]}；合成保留较高的，卖掉就没了）`);
  if (def.lifesteal) lines.push(`此伙伴直接伤害的 ${def.lifesteal}% 转为我方生命`);
  if (def.healLowHp) lines.push(`我方生命低于一半时，治疗 +${def.healLowHp}%`);
  if (def.cureBurn) lines.push(`治疗时扑灭我方 ${def.cureBurn * star} 层燃烧`);
  if (def.hitReduce) lines.push(`光环：我方主角每次受到直接攻击伤害 -${def.hitReduce * star}（固定数值，随等级 / 品质成长；克制高频小伤害）`);
  if (def.hitReducePct) lines.push(`光环：受到的直接攻击伤害再 -${Math.round(def.hitReducePct * (1 + 0.5 * (star - 1)))}%（比例，对大伤害也有用；多个总共最多 -45%）`);
  if (def.shieldBreak) lines.push('破甲：此伙伴的攻击打在护甲上翻倍（克制叠护甲）');
  if (def.actions.some((a) => a.sel === 'slowest')) lines.push('专挑冷却最长的敌人（克制出手慢、伤害高的大型伙伴）');
  if (def.actions.some((a) => a.kind === 'heal' || a.kind === 'regen')) lines.push('治疗 / 恢复随主角最大生命变强（每 600 点 ×1，最多 ×2.5）');
  const aura = (v: number) => Math.round(v * (1 + 0.5 * (star - 1)));
  if (def.controlResist) lines.push(`抗控 +${aura(def.controlResist)}：我方所有伙伴受到的冰冻 / 减速时间 -${aura(def.controlResist)}%（可叠加，上限 60%）`);
  if (def.poisonHaste) lines.push(`极速 +${aura(def.poisonHaste)}%：我方施加的剧毒发作更快（可叠加，总上限 43%，最快 0.7 秒一次）`);
  if (def.resPoison) lines.push(`抗毒 +${aura(def.resPoison)}：我方主角受到的剧毒伤害 -${aura(def.resPoison)}%（可叠加，上限 60%）`);
  if (def.resBurn) lines.push(`抗火 +${aura(def.resBurn)}：我方主角受到的燃烧伤害 -${aura(def.resBurn)}%（可叠加，上限 60%）`);
  if (def.grievous) lines.push(`重伤：暴击时让敌方主角受到的治疗 / 恢复 -${aura(def.grievous)}%，持续 4 秒`);
  if (def.overhealMax) lines.push(`我方溢出的治疗 / 恢复，${def.overhealMax}% 变成最大生命上限`);
  if (def.reflectPer10Shield) lines.push(`我方每获得 10 点护甲，对敌方造成 ${def.reflectPer10Shield} 点伤害`);
  if (def.enemyCdPer10Poison) lines.push(`敌方每有 10 层剧毒，敌方伙伴冷却 +${def.enemyCdPer10Poison}%`);
  if (def.size !== 's') lines.push(def.size === 'l' ? '大型：受到的冰冻、减速时间减半' : '中型：受到的冰冻、减速时间 -25%');
  if (def.crit) lines.push(`暴击率 ${def.crit}%`);
  if (def.critDmg) lines.push(`暴击伤害 +${def.critDmg}%`);
  return { cd: scaledCd(def, star), lines };
}
