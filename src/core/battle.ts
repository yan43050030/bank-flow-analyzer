import { CONFIG } from './config';
import { ENCHANT_CFG, EFFECT_VALUE, enchantValue, enchantsOf, type Ench } from './enchant';
import type { Action, ActionKind, BattleEvent, Buff, Dir, EnchantKind, Loadout, PartnerDef, Placed, Race, RelicEffect, Side, Star, Stat, Trigger } from './types';
import { partnerDef } from '../data/partners';
import { BONDS } from '../data/bonds';
import { buildAdjacency, emptyAdj, cellsOf, cellKey, unlockedSet, ROWS, COLS } from './grid';
import { Rng } from './rng';
import { isDamageDef, isTimeKind, round1, scaleAction, scaledCd, scaleTrigger } from './stats';
import { QUALITY_CD, QUALITY_POWER, unitLevelPct } from './affix';
import { SK, SK_SECS, SKILL_CHARGE_T } from '../data/skills';
import { evoBattle } from './evolve';

/** 第二形态应对：迎击 = 全体效果 +atkPct%（atkSecs 秒）；固守 = 最大生命 defShieldPct% 护甲 + 剧毒 / 燃烧减半 */
export const STANCE = { waitSecs: 3, atkPct: 20, atkSecs: 12, defShieldPct: 15 };

/** 战斗技能状态（每方一份） */
export interface SkillState {
  ids: { id: string; lv: number }[];
  /** 当前技能点 */
  pts: number;
  /** 还能攒几次、下一次攒满的时间 */
  gainsLeft: number;
  nextAt: number;
  used: number;
  warUntil: number; warPct: number;
  rushUntil: number; rushPct: number;
  burnImmUntil: number; poisonImmUntil: number; plagueUntil: number;
}

export const TICK = 0.05;
export const FATIGUE_START = 40;
export const MAX_TIME = 120;
const MIN_CD = 1.5;
const MAX_CHAIN = 4;
/** 阵容条件生效时战场上冒的字 */
const COND_NOTE = { solo: '独行', large: '有巨物', pure: '纯血', low: '背水' } as const;

export interface UnitState {
  uid: number;
  side: Side;
  def: PartnerDef;
  star: Star;
  /** 光环类数值（抗性、重伤、剧毒加速）的倍率：星级 ★2 ×1.5 / ★3 ×2；高塔没有星级，按品质 + 等级 + 效果词条的一半算 */
  aura: number;
  /** 固定数值光环（石肤每下减伤）的成长倍率：和固定数值的加成一样，按 CONFIG.buffGrow 跟着品质 / 等级 / 效果加成放大（v2.3） */
  grow: number;
  enchants: Ench[];
  /** 局内永久成长（孵化 / 生成的伙伴会继承） */
  perm?: Placed['perm'];
  baseCd?: number;
  prog: number;
  frozen: number;
  slowedFx: number; // 仅用于显示
  hastedFx: number;
  /** 加速递减计数（每秒衰减 1/3） */
  hasteHeat?: number;
  actions: Action[];
  triggers: Trigger[];
  bonus: Partial<Record<Stat, number>>;
  isDamage: boolean;
  activations: number;
  dealt: number; // 统计：伤害 + 治疗 + 护甲
  /** 统计：对敌方主角造成的实际伤害（含它施加的燃烧 / 剧毒后续跳伤） */
  dmg: number;
  /** 统计：治疗 / 护甲 / 恢复 */
  sup: number;
  /** 上次激活的时间（加速连锁的最短间隔用） */
  lastAct: number;
  /** 已被冰冻 / 减速的次数（统计用） */
  ctrlHits: number;
  /** 韧性：每被控一次 +25，每秒消退 8；越高受到的控制越短 */
  tenacity: number;
  adj: Record<Dir, number[]>;
  r: number;
  c: number;
  dead: boolean;
  age: number;
  durability?: number; // 剩余可激活次数
  spawned?: boolean;
  trigCount: Map<Trigger, number>; // 每个触发条件已满足的次数（用于"每第 N 次"）
}

export interface HeroState {
  name: string;
  icon: string;
  maxHp: number;
  hp: number;
  shield: number;
  poison: number;
  burn: number;
  regen: number;
  fx: RelicEffect; // 合并后的秘宝 + 主角效果
  /** 首领技能 */
  traits: Set<string>;
  /** 已发动过的一次性技能 */
  trUsed: Set<string>;
  /** 狂怒等带来的全体效果加成（%） */
  boost: number;
  /** 重伤：受到的治疗 / 恢复 -N%，到 grievousUntil 为止 */
  grievous: number;
  grievousUntil: number;
}

function mergeEffects(list: RelicEffect[]): RelicEffect {
  const out: Record<string, number> = {};
  for (const e of list) for (const [k, v] of Object.entries(e)) out[k] = (out[k] ?? 0) + (v as number);
  return out as RelicEffect;
}

/** 同一伙伴两次自动激活的最短间隔 */
export const MIN_GAP = 0.8;
/** 控制递减：同一伙伴第 N 次被冰冻 / 减速的时长倍率 */
export const CONTROL_DR = [1, 0.75, 0.5, 0.25];
/** 暴击率上限 %：攻击类 / 其他 */
/** 石肤类按比例减伤的总上限 % */
export const HIT_REDUCE_CAP = 45;
export const CRIT_CAP_ATTACK = 75;
export const CRIT_CAP_OTHER = 40;
/** 抗性（抗毒 / 抗火 / 抗控）总上限 % */
export const RES_CAP = 60;
/** 极速（剧毒发作加快）总加成上限：43% → 最快 0.7 秒发作一次；毒发技能再翻倍也不快过燃烧的 0.5 秒 */
export const POISON_HASTE_CAP = 43;
export const POISON_MIN_IV = 0.5;
/** 撕裂按敌方最大生命算；强度评估工具的靶子血量极高，改按正常血量算，免得评分失真 */
const TEST_DUMMY_HP = 100000, REND_TEST_HP = 1500;
/** 体型基础抗控 % */
export const SIZE_CTRL_RES = { s: 0, m: 20, l: 40 } as const;
/** 韧性：每次被控 +N，每秒消退 N，最多减少控制时间 N% */
export const TENACITY_GAIN = 20;
export const TENACITY_DECAY = 8;
export const TENACITY_MAX = 75;
/** 重伤持续秒数 / 上限 % */
export const GRIEVOUS_SECS = 4;
export const GRIEVOUS_CAP = 50;
/** 抗性 / 重伤等光环的星级系数 */
export const auraStar = (star: number) => 1 + 0.5 * (star - 1);
export const GAP_PCT = 0.4;
/** 治疗随最大生命变强：每 HEAL_HP_REF 点最大生命 ×1，最多 ×HEAL_SCALE_MAX */
export const HEAL_HP_REF = 600;
export const HEAL_SCALE_MAX = 2.5;
/** 恢复层数多时每跳掉的比例 */
export const REGEN_DECAY = 0.15;
/** 加速递减：短时间内连续被加速，每次效果打折 */
export const HASTE_DR = 0.5;

export class Battle {
  t = 0;
  heroes: [HeroState, HeroState];
  units: [UnitState[], UnitState[]];
  events: BattleEvent[] = [];
  over = false;
  winner: Side | null = null;
  /** 双方同时倒下（同归于尽）：算防守方（敌方）获胜 */
  draw = false;
  private rng: Rng;
  private timers = [
    { poison: 0, burn: 0, regen: 0 },
    { poison: 0, burn: 0, regen: 0 },
  ];
  /** 战斗技能 */
  sk: [SkillState, SkillState];
  private planIdx = [0, 0];
  private fatigueN = 0;
  private fatigueTimer = 0;
  private nextUid = 90000;
  private cells: [Set<number>, Set<number>];
  private shieldAcc = [0, 0]; // 累计获得的护甲（反伤用）
  /** 本场出现过的所有伙伴（含阵亡、第二形态前的阵容），结算统计用 */
  roster: [UnitState[], UnitState[]] = [[], []];
  /** 主角 / 秘宝 / 技能造成的伤害（不属于任何伙伴） */
  heroDmg = [0, 0];
  /** 燃烧 / 剧毒的来源：受害方 → 施加者 → 层数权重（null = 主角 / 秘宝） */
  private dotSrc: [{ poison: Map<UnitState | null, number>; burn: Map<UnitState | null, number> }, { poison: Map<UnitState | null, number>; burn: Map<UnitState | null, number> }] = [
    { poison: new Map(), burn: new Map() },
    { poison: new Map(), burn: new Map() },
  ];

  private healHp: [number | undefined, number | undefined];
  constructor(a: Loadout, b: Loadout, seed: number) {
    this.healHp = [a.healHp, b.healHp];
    this.rng = new Rng(seed);
    this.cells = [a.cells ? new Set(a.cells) : unlockedSet(15), b.cells ? new Set(b.cells) : unlockedSet(15)];
    this.lo = [a, b];
    this.heroes = [this.makeHero(a), this.makeHero(b)];
    this.units = [this.makeUnits(a, 0), this.makeUnits(b, 1)];
    this.roster = [[...this.units[0]], [...this.units[1]]];
    this.sk = [this.makeSkills(a, 0), this.makeSkills(b, 1)];
    this.start();
  }

  private makeSkills(l: Loadout, side: Side): SkillState {
    const ids = l.skills ?? [];
    const fx = this.heroes[side].fx;
    return {
      ids, pts: ids.length ? 1 : 0, gainsLeft: ids.length ? 1 + Math.floor(fx.skillPts ?? 0) : 0, nextAt: Math.max(3, SKILL_CHARGE_T - (fx.skillCharge ?? 0)), used: 0,
      warUntil: 0, warPct: 0, rushUntil: 0, rushPct: 0, burnImmUntil: 0, poisonImmUntil: 0, plagueUntil: 0,
    };
  }

  // ───────── 第二形态应对：迎击 / 固守（v2.14） ─────────
  /** 第二形态登场后，几秒内没选就自动选 */
  stanceAt = Infinity;
  stance?: 'stance_atk' | 'stance_def';
  canStance() {
    return !this.over && !this.stance && this.stanceAt < Infinity;
  }
  /** 界面选择：记进施放记录（重算 / 回放时在同一时刻生效） */
  chooseStance(id: 'stance_atk' | 'stance_def'): boolean {
    if (!this.canStance()) return false;
    (this.lo[0].casts ??= []).push({ t: this.t, id });
    this.applyStance(id);
    return true;
  }
  private applyStance(id: 'stance_atk' | 'stance_def', auto = false) {
    this.stance = id;
    const h = this.heroes[0];
    if (id === 'stance_atk') {
      const k = this.sk[0];
      k.warUntil = this.t + STANCE.atkSecs;
      k.warPct = Math.max(k.warUntil > this.t ? k.warPct : 0, STANCE.atkPct);
    } else {
      this.addShield(0, Math.round((h.maxHp * STANCE.defShieldPct) / 100), -1);
      h.poison = Math.floor(h.poison / 2);
      h.burn = Math.floor(h.burn / 2);
    }
    this.emit({ t: this.t, type: 'stance', side: 0, id, auto: auto || undefined });
  }
  private tickStance() {
    if (!this.canStance()) return;
    const rec = (this.lo[0].casts ?? []).find((c) => (c.id === 'stance_atk' || c.id === 'stance_def') && c.t <= this.t + 1e-9);
    if (rec) this.applyStance(rec.id as 'stance_atk' | 'stance_def');
    else if (this.t + 1e-9 >= this.stanceAt) {
      const h = this.heroes[0];
      this.applyStance(h.hp / h.maxHp < 0.5 ? 'stance_def' : 'stance_atk', true);
    }
  }

  /** 界面手动施放：记进施放记录（重算 / 回放时在同一时刻施放） */
  cast(id: string, side: Side = 0): boolean {
    if (this.over || !this.canCast(side, id)) return false;
    const lo = this.lo[side];
    (lo.casts ??= []).push({ t: this.t, id });
    this.planIdx[side] = lo.casts.length;
    return this.castSkill(side, id);
  }

  canCast(side: Side, id: string) {
    const k = this.sk[side];
    return k.pts >= 1 && k.ids.some((x) => x.id === id);
  }

  /** 每步开始：攒技能点、按记录施放、自动施放 */
  private tickSkills() {
    for (const side of [0, 1] as Side[]) {
      const k = this.sk[side];
      if (!k.ids.length) continue;
      if (k.gainsLeft > 0 && this.t + 1e-9 >= k.nextAt) {
        k.gainsLeft--;
        k.pts++;
        k.nextAt += SKILL_CHARGE_T;
        this.emit({ t: this.t, type: 'skillPt', side, pts: k.pts });
      }
      const h = this.heroes[side];
      if (k.poisonImmUntil > this.t && h.poison > 0) { h.poison = 0; this.dotSrc[side].poison.clear(); }
      if (k.burnImmUntil > this.t && h.burn > 0) { h.burn = 0; this.dotSrc[side].burn.clear(); }
      const lo = this.lo[side];
      const plan = lo.casts ?? [];
      while (this.planIdx[side] < plan.length && plan[this.planIdx[side]].t <= this.t + 1e-9) {
        this.castSkill(side, plan[this.planIdx[side]].id);
        this.planIdx[side]++;
      }
      if (lo.skillAuto !== undefined && this.t + 1e-9 >= lo.skillAuto && k.pts >= 1) {
        const id = this.autoPick(side);
        if (id) this.castSkill(side, id);
      }
    }
  }

  /** 自动施放：什么时候放哪个技能（确定性规则） */
  private autoPick(side: Side): string | null {
    const h = this.heroes[side];
    const foeH = this.heroes[(1 - side) as Side];
    const k = this.sk[side];
    const t = this.t;
    const hpPct = h.hp / h.maxHp;
    const late = t >= 30;
    for (const { id } of k.ids) {
      let ok = false;
      switch (id) {
        case 'sig_keeper': ok = hpPct <= 0.75 || (k.pts >= 2 && hpPct < 0.95); break;
        case 'sig_alch': case 'sig_dragon': ok = t >= 0.5; break;
        case 'sig_tamer': case 'war': case 'sig_mach': ok = t >= 1; break;
        case 'sig_chrono': case 'frost': ok = t >= 1.5; break;
        case 'douse': ok = h.burn >= 15; break;
        case 'antidote': ok = h.poison >= 12; break;
        case 'mend': ok = hpPct <= 0.55; break;
        case 'plague': ok = foeH.poison >= 15; break;
      }
      if (ok || late) return id;
    }
    return null;
  }

  private castSkill(side: Side, id: string): boolean {
    const k = this.sk[side];
    const ent = k.ids.find((x) => x.id === id);
    if (!ent || k.pts < 1 || this.over) return false;
    k.pts--;
    k.used++;
    const lv = ent.lv;
    const h = this.heroes[side];
    const foe = (1 - side) as Side;
    this.emit({ t: this.t, type: 'skill', side, id });
    switch (id) {
      case 'sig_keeper': this.addShield(side, Math.round((h.maxHp * SK.keeperShieldPct(lv)) / 100), -1); break;
      case 'sig_tamer': k.rushUntil = this.t + SK_SECS.tamer; k.rushPct = SK.tamerSpeed(lv); break;
      case 'sig_alch': {
        const v = SK.alchPoison(lv) + (h.fx.poisonPlus ?? 0);
        this.syncDot(foe, 'poison');
        this.heroes[foe].poison += v;
        this.emit({ t: this.t, type: 'apply', side: foe, from: -1, kind: 'poison', amount: v });
        this.cleanse(foe, 'poison');
        break;
      }
      case 'sig_dragon': {
        const v = SK.dragonBurn(lv) + (h.fx.burnPlus ?? 0);
        this.syncDot(foe, 'burn');
        this.heroes[foe].burn += v;
        this.emit({ t: this.t, type: 'apply', side: foe, from: -1, kind: 'burn', amount: v });
        this.cleanse(foe, 'burn');
        break;
      }
      case 'sig_chrono': case 'frost': {
        const pool = this.units[foe].filter((x) => x.baseCd !== undefined && !x.dead);
        const targets = id === 'frost' ? [...pool].sort((x, y) => y.dmg + y.sup - (x.dmg + x.sup) || (y.baseCd ?? 0) - (x.baseCd ?? 0)).slice(0, 2) : pool;
        const secs = id === 'frost' ? SK.frostSecs(lv) : SK.chronoFreeze(lv);
        for (const tu of targets) {
          const d = round1(secs * this.controlScale(tu));
          tu.frozen = Math.max(tu.frozen, d);
          this.emit({ t: this.t, type: 'unitFx', side: foe, from: -1, target: tu.uid, kind: 'freeze', secs: d });
        }
        break;
      }
      case 'sig_mach': {
        const pct = SK.machProg(lv);
        for (const u of this.units[side]) if (!u.dead && u.baseCd !== undefined) { const cd = this.cdOf(u); u.prog = Math.min(cd - 0.05, u.prog + (cd * pct) / 100); }
        break;
      }
      case 'war': k.warUntil = this.t + SK_SECS.war; k.warPct = SK.warPct(lv); break;
      case 'douse': this.stat(side, 'douse', h.burn); h.burn = 0; this.dotSrc[side].burn.clear(); k.burnImmUntil = this.t + SK_SECS.douse; break;
      case 'antidote': this.stat(side, 'antidote', h.poison); h.poison = 0; this.dotSrc[side].poison.clear(); k.poisonImmUntil = this.t + SK_SECS.antidote; break;
      case 'mend': {
        const amt = Math.round(((h.maxHp * SK.mendPct(lv)) / 100) * this.healMul(side));
        const missing = h.maxHp - h.hp;
        h.hp = Math.min(h.maxHp, h.hp + amt);
        this.overheal(side, amt - Math.max(0, missing));
        if (h.poison > 0) h.poison = Math.floor(h.poison / 2);
        this.emit({ t: this.t, type: 'heal', side, amount: amt });
        break;
      }
      case 'plague': k.plagueUntil = this.t + SK_SECS.plague; break;
    }
    this.checkEnd();
    return true;
  }

  /** 行动速度倍率（猎手号令） */
  private speedOf(u: UnitState) {
    const k = this.sk[u.side];
    if (k.rushUntil <= this.t) return 1;
    return 1 + (k.rushPct * (u.def.race === 'beast' ? 2 : 1)) / 100;
  }

  private makeHero(l: Loadout): HeroState {
    const fx = mergeEffects(l.effects);
    // 爬塔词条：活力（最大生命）、守护（开战护甲）
    const aff = (k: string) => l.board.reduce((n, p) => n + (p.affixes ?? []).filter((a) => a.k === k).reduce((m, a) => m + a.v, 0), 0);
    fx.startShield = (fx.startShield ?? 0) + aff('guard');
    const hp0 = Math.round((l.maxHp + (fx.hpPlus ?? 0) + aff('vigor')) * (1 + (fx.hpPct ?? 0) / 100));
    // 护体（v2.5）：血少的时候（前期）双方开战各多一截生命，越接近 cushionPivot 越少——前期不会几下被打穿
    const maxHp = hp0 + Math.round(Math.max(0, CONFIG.cushionPivot - hp0) * CONFIG.cushionK);
    return { name: l.name, icon: l.icon, maxHp, hp: maxHp, shield: 0, poison: 0, burn: 0, regen: 0, fx, traits: new Set(l.traits ?? []), trUsed: new Set(), boost: 0, grievous: 0, grievousUntil: 0 };
  }

  private makeUnits(l: Loadout, side: Side): UnitState[] {
    const adj = buildAdjacency(l.board);
    return l.board.map((p: Placed) => this.makeUnit(p, side, adj.get(p.uid)!));
  }

  private makeUnit(p: Placed, side: Side, adj: Record<Dir, number[]>): UnitState {
      const fx = this.heroes[side].fx;
      const def0 = partnerDef(p.defId);
      // 灯灵加的特性：叠加到伙伴原有的暴击 / 重伤 / 吸血 / 抗性上
      // 专属进化（★3）的特性同样叠加
      const evo = evoBattle(p.evo);
      const trAll: Record<string, number> = { ...(p.tr ?? {}) };
      for (const [k, v] of Object.entries(evo?.tr ?? {})) trAll[k] = (trAll[k] ?? 0) + (v as number);
      const def = Object.keys(trAll).length ? { ...def0, ...Object.fromEntries(Object.entries(trAll).map(([k, v]) => [k, ((def0 as unknown as Record<string, number>)[k] ?? 0) + v])) } : def0;
      const racePct: Partial<Record<Race, number>> = { dragon: fx.dragonPct, plant: fx.plantPct, spirit: fx.spiritPct, mech: fx.mechPct, beast: fx.beastPct };
      const affPower = (p.affixes ?? []).filter((a) => a.k === 'power').reduce((n, a) => n + a.v, 0) + unitLevelPct(p.lv) + QUALITY_POWER[p.qual ?? 0];
      const extra = (def.cd === undefined ? fx.triggerPct ?? 0 : 0) + (def.size === 'l' ? fx.bigValuePct ?? 0 : 0) + (racePct[def.race] ?? 0) + (fx.allPct ?? 0) + affPower + (def.levelUp ? Math.min(def.levelUp.max, p.forge ?? 0) * def.levelUp.pct : 0);
      return {
        uid: p.uid,
        side,
        def,
        star: p.star,
        aura: auraStar(p.star) * (1 + affPower / 200),
        grow: 1 + (extra * CONFIG.buffGrow) / 100,
        enchants: enchantsOf(p),
        perm: p.perm,
        baseCd: (() => { const c = scaledCd(def, p.star); return c === undefined ? undefined : Math.round(c * QUALITY_CD[p.qual ?? 0] * 10) / 10; })(),
        prog: 0,
        frozen: 0,
        slowedFx: 0,
        hastedFx: 0,
        actions: [...def.actions.map((a) => scaleAction(a, p.star, extra, def.starMult)), ...(evo?.acts ?? []).map((a) => scaleAction(a, p.star, extra)), ...(p.extraActions ?? []).map((a) => ({ ...a }))],
        // 磨刀成长：加攻击的那条加成额外 +forge（磨刀本身就是成长，不再按等级放大）
        triggers: (def.triggers ?? []).map((t) => scaleTrigger(t, p.star, def.forge && t.on === 'selfActivate' ? 0 : extra)).map((t) => (p.forge && def.forge && (t.on === 'battleStart' || t.on === 'selfActivate') && t.buffs ? { ...t, buffs: t.buffs.map((x) => (x.stat === 'attack' ? { ...x, amount: x.amount + p.forge! } : x)) } : t)),
        bonus: this.initBonus(def, p, fx),
        isDamage: isDamageDef(def),
        activations: 0,
        dealt: 0,
        dmg: 0,
        sup: 0,
        lastAct: -99,
        ctrlHits: 0,
        tenacity: 0,
        adj,
        r: p.r,
        c: p.c,
        dead: false,
        age: 0,
        durability: def.durability !== undefined ? def.durability + (def.race === 'mech' ? fx.mechDurability ?? 0 : 0) : undefined,
        trigCount: new Map(),
      };
  }

  /** 初始加成：基础暴击 + 局内永久成长 + 主角对野兽的暴击加成 */
  private initBonus(def: PartnerDef, p: Placed, fx: RelicEffect): Partial<Record<Stat, number>> {
    const b: Partial<Record<Stat, number>> = { crit: (def.crit ?? 0) + (def.race === 'beast' ? fx.beastCrit ?? 0 : 0), critDmg: def.critDmg ?? 0 };
    for (const [k, v] of Object.entries(p.perm ?? {})) b[k as Stat] = (b[k as Stat] ?? 0) + (v as number);
    for (const [k, v] of Object.entries(evoBattle(p.evo)?.stats ?? {})) b[k as Stat] = (b[k as Stat] ?? 0) + (v as number);
    // 爬塔词条
    for (const a of p.affixes ?? []) {
      if (a.k === 'haste') b.cdPct = (b.cdPct ?? 0) + a.v;
      else if (a.k === 'crit') b.crit = (b.crit ?? 0) + a.v;
      else if (a.k === 'critDmg') b.critDmg = (b.critDmg ?? 0) + a.v;
      else if (a.k === 'flat') {
        const main = def.actions.find((x) => !isTimeKind(x.kind)) ?? def.triggers?.flatMap((t) => t.actions ?? []).find((x) => !isTimeKind(x.kind));
        if (main) b[main.kind] = (b[main.kind] ?? 0) + a.v;
      }
    }
    return b;
  }

  /** 某一方的极速（%）：伙伴光环 × 星级系数 + 秘宝 / 被动，上限 POISON_HASTE_CAP */
  poisonHasteOf(side: Side) {
    const fromUnits = this.units[side].reduce((n, x) => n + (x.dead ? 0 : (x.def.poisonHaste ?? 0) * x.aura), 0);
    return Math.min(POISON_HASTE_CAP, Math.round(fromUnits + (this.heroes[side].fx.poisonHaste ?? 0)));
  }

  /** 对 side 的剧毒发作间隔（秒） */
  poisonIntervalOn(side: Side) {
    const foe = (1 - side) as Side;
    const iv = 1 / (1 + this.poisonHasteOf(foe) / 100);
    return this.sk[foe].plagueUntil > this.t ? Math.max(POISON_MIN_IV, iv * 0.5) : iv;
  }

  /** 某一方的抗性（%）：伙伴光环 × 星级系数 + 秘宝，总上限 60% */
  resistOf(side: Side, kind: 'poison' | 'burn' | 'ctrl') {
    const field = kind === 'poison' ? 'resPoison' : kind === 'burn' ? 'resBurn' : 'controlResist';
    const fxKey = kind === 'poison' ? 'resPoison' : kind === 'burn' ? 'resBurn' : 'resCtrl';
    const fromUnits = this.units[side].reduce((n, x) => n + (x.dead ? 0 : (x.def[field] ?? 0) * x.aura), 0);
    const res = Math.min(RES_CAP, Math.round(fromUnits + (this.heroes[side].fx[fxKey] ?? 0)));
    if (kind === 'ctrl') return res;
    // 破抗：对方的蚀毒 / 焚抗，最多降到 -15
    const foeFx = this.heroes[(1 - side) as Side].fx;
    const pen = kind === 'poison' ? foeFx.penPoison ?? 0 : foeFx.penBurn ?? 0;
    return pen ? Math.max(Math.min(res, -15), res - pen) : res;
  }

  /**
   * 控制时长倍率：(1 - 抗控%) × (1 - 韧性%) × 首领"坚定"。
   * 抗控 = 体型基础（中 20 / 大 40）+ 我方主角抗控，总上限 60%；韧性每次被控 +25、每秒消退 8，最多 75%。
   */
  private controlScale(u: UnitState) {
    const res = Math.min(RES_CAP, SIZE_CTRL_RES[u.def.size] + this.resistOf(u.side, 'ctrl'));
    const ten = Math.min(TENACITY_MAX, u.tenacity);
    u.ctrlHits++;
    u.tenacity += TENACITY_GAIN;
    const steady = this.heroes[u.side].traits.has('steadfast') ? 0.5 : 1;
    return (1 - res / 100) * (1 - ten / 100) * steady;
  }

  /** 在一侧找最近的空格（召唤物用） */
  private freeSpot(side: Side, near: { r: number; c: number }, taken: [number, number][] = []): [number, number] | null {
    const occ = new Set<number>(taken.map(([r, c]) => cellKey(r, c)));
    for (const u of this.units[side]) if (!u.dead) for (const [r, c] of cellsOf({ uid: u.uid, defId: u.def.id, star: u.star, r: u.r, c: u.c })) occ.add(cellKey(r, c));
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const k = cellKey(r, c);
        if (occ.has(k) || !this.cells[side].has(k)) continue;
        const d = Math.abs(r - near.r) + Math.abs(c - near.c);
        if (d < bestD) { bestD = d; best = [r, c]; }
      }
    return best;
  }

  /** 单位变动后重算一侧的邻接关系 */
  private rebuildAdjacency(side: Side) {
    const board: Placed[] = this.units[side].filter((u) => !u.dead).map((u) => ({ uid: u.uid, defId: u.def.id, star: u.star, r: u.r, c: u.c }));
    const adj = buildAdjacency(board);
    for (const u of this.units[side]) if (!u.dead) u.adj = adj.get(u.uid)!;
  }

  /** 自毁 / 孵化：执行自毁效果、通知同伴、亡语生成 */
  private destroy(u: UnitState, reason: 'durability' | 'expire') {
    if (u.dead || this.over) return;
    u.dead = true;
    const fx = this.heroes[u.side].fx;
    this.emit({ t: this.t, type: 'destroy', side: u.side, uid: u.uid, reason });
    const pct = fx.deathPct ?? 0;
    for (const a of u.def.deathActions ?? []) {
      const scaled = scaleAction(a, u.star, pct);
      this.doAction(u, scaled);
      if (this.over) return;
    }
    if (u.def.deathSpawn) {
      const star = Math.min(3, u.star + (fx.tokenStar ?? 0)) as Star;
      const n = u.def.spawnCount ?? 1;
      // 第一个放在原位置，之后找最近的空格；格子不够时，放不下的并进第一个（每并一个 +1 星，最多 ★3）
      const spots: [number, number][] = [[u.r, u.c]];
      for (let i = 1; i < n; i++) {
        const sp = this.freeSpot(u.side, u, spots);
        if (sp) spots.push(sp);
      }
      const missing = n - spots.length;
      for (let i = 0; i < spots.length; i++) {
        const spot = spots[i];
        const st = (i === 0 ? Math.min(3, star + missing) : star) as Star;
        // 孵化 / 生成的伙伴继承原伙伴的永久成长（例如龙蛋赢擂台攒下的伤害）
        const p: Placed = { uid: this.nextUid++, defId: u.def.deathSpawn, star: st, r: spot[0], c: spot[1], ...(u.perm ? { perm: { ...u.perm } } : {}) };
        const nu = this.makeUnit(p, u.side, emptyAdj());
        nu.spawned = true;
        this.units[u.side].push(nu);
        this.roster[u.side].push(nu);
        this.emit({ t: this.t, type: 'spawn', side: u.side, uid: nu.uid, defId: p.defId, star: st, r: p.r, c: p.c });
      }
    }
    this.rebuildAdjacency(u.side);
    for (const ally of this.units[u.side]) {
      if (ally.dead || ally.uid === u.uid) continue;
      for (const tr of ally.triggers) {
        if (tr.on !== 'allyDestroyed') continue;
        if (tr.fromRace && tr.fromRace !== u.def.race) continue;
        this.fireTrigger(ally, tr, MAX_CHAIN - 1, new Set());
      }
    }
  }

  private checkDurability(u: UnitState) {
    if (u.durability === undefined || u.dead) return;
    u.durability -= 1;
    if (u.durability <= 0) this.destroy(u, 'durability');
  }

  private start() {
    for (const side of [0, 1] as Side[]) {
      const h = this.heroes[side];
      if (h.fx.startShield) this.addShield(side, Math.round(h.fx.startShield * (1 + (h.fx.shieldPct ?? 0) / 100)), -1);
      if (h.fx.startShieldPct) this.addShield(side, Math.round((h.maxHp * h.fx.startShieldPct) / 100), -1);
      if (h.fx.startRegen) this.heroes[side].regen += h.fx.startRegen;
      if (h.fx.startEnemyPoison) this.heroes[(1 - side) as Side].poison += h.fx.startEnemyPoison;
      if (h.fx.startEnemyBurn) this.heroes[(1 - side) as Side].burn += h.fx.startEnemyBurn;
      for (const u of this.units[side]) {
        for (const tr of u.triggers) if (tr.on === 'battleStart' && tr.buffs && this.condOk(u, tr)) { this.applyBuffs(u, tr.buffs); if (tr.cond) this.emit({ t: this.t, type: 'note', side: u.side, uid: u.uid, text: COND_NOTE[tr.cond] }); }
      }
      this.applyBonds(side);
      this.traitStart(side);
    }
    // 传说秘宝「先声夺人」：开战冷却进度提前
    for (const side of [0, 1] as Side[]) {
      const sp = this.heroes[side].fx.startProg;
      if (sp) for (const u of this.units[side]) if (u.baseCd !== undefined) u.prog = Math.min(this.cdOf(u) - 0.05, u.prog + (this.cdOf(u) * sp) / 100);
    }
    for (const side of [0, 1] as Side[]) {
      const secs = this.heroes[side].fx.startFreezeAll;
      if (secs) for (const t of this.units[(1 - side) as Side]) if (t.baseCd !== undefined) t.frozen = Math.max(t.frozen, secs * this.controlScale(t));
    }
  }

  /** 伙伴羁绊：特定两个伙伴相邻时，双方主效果 +20%，开战喊一句 */
  private applyBonds(side: Side) {
    const list = this.units[side].filter((x) => !x.dead);
    for (const bd of BONDS) {
      const a = list.find((x) => x.def.id === bd.a);
      const b = a && list.find((x) => x.def.id === bd.b && a.adj.adjacent.includes(x.uid));
      if (!a || !b) continue;
      for (const u of [a, b]) {
        const act = u.def.actions[0];
        if (!act) continue;
        const add = Math.max(1, Math.round(scaleAction(act, u.star).value * 0.2));
        u.bonus[act.kind as Stat] = round1((u.bonus[act.kind as Stat] ?? 0) + add);
      }
      this.emit({ t: this.t, type: 'note', side, uid: a.uid, text: `羁绊·${bd.name}：${bd.line}` });
      this.emit({ t: this.t, type: 'note', side, uid: b.uid, text: `羁绊·${bd.name}` });
    }
  }

  /** 当前有效冷却 */
  cdOf(u: UnitState): number {
    if (u.baseCd === undefined) return 0;
    const fx = this.heroes[u.side].fx;
    let pct = (fx.cdPct ?? 0) + (u.bonus.cdPct ?? 0);
    if (u.def.size === 's') pct += fx.smallCdPct ?? 0;
    if (u.def.race === 'beast') pct += fx.beastCdPct ?? 0;
    pct = Math.min(pct, 60);
    let cd = u.baseCd * (1 - pct / 100);
    if (u.def.orient === 'v' && u.def.size !== 's') cd -= fx.vertCd ?? 0;
    // 敌方的「毒雾」：我方每有 10 层剧毒，冷却变长
    const auraPct = this.units[(1 - u.side) as Side].reduce((n, e) => n + (e.dead ? 0 : e.def.enemyCdPer10Poison ?? 0), 0);
    if (auraPct) cd *= 1 + (auraPct * Math.floor(this.heroes[u.side].poison / 10)) / 100;
    return Math.max(MIN_CD, round1(cd));
  }

  unitByUid(side: Side, uid: number) {
    return this.units[side].find((u) => u.uid === uid);
  }

  private emit(e: BattleEvent) {
    this.events.push(e);
  }

  // ───────── 主循环 ─────────
  step(dt = TICK) {
    if (this.over) return;
    this.tickStance();
    this.tickSkills();
    if (this.over) return;
    this.t = Math.round((this.t + dt) * 1000) / 1000;
    const ready: UnitState[] = [];
    const expiring: UnitState[] = [];
    for (const side of [0, 1] as Side[]) {
      for (const u of this.units[side]) {
        if (u.dead) continue;
        u.slowedFx = Math.max(0, u.slowedFx - dt);
        u.hastedFx = Math.max(0, u.hastedFx - dt);
        if (u.hasteHeat) u.hasteHeat = Math.max(0, u.hasteHeat - dt / 3);
        if (u.tenacity) u.tenacity = Math.max(0, u.tenacity - dt * TENACITY_DECAY);
        u.age += dt;
        if (u.def.expire !== undefined && u.age + 1e-6 >= u.def.expire) {
          expiring.push(u);
          continue;
        }
        if (u.baseCd === undefined) continue;
        if (u.frozen > 0) {
          u.frozen = Math.max(0, u.frozen - dt);
          continue;
        }
        u.prog += dt * this.speedOf(u);
        if (u.prog + 1e-6 >= this.cdOf(u)) ready.push(u);
      }
    }
    this.rng.shuffle(ready);
    for (const u of expiring) this.destroy(u, 'expire');
    for (const u of ready) {
      if (this.over) return;
      if (u.dead) continue;
      const cd = this.cdOf(u);
      if (u.prog + 1e-6 < cd) continue;
      // 加速连锁保护：同一伙伴两次激活至少间隔 冷却的 30%（且不少于 0.6 秒），多出的加速不会囤积
      if (this.t - u.lastAct < Math.max(MIN_GAP, u.baseCd! * GAP_PCT) - 1e-6) {
        u.prog = cd;
        continue;
      }
      u.lastAct = this.t;
      u.prog = Math.max(0, Math.min(u.prog - cd, cd * 0.5));
      this.activate(u, 0, new Set());
    }
    this.tickStatuses(dt);
    this.tickTraits(dt);
    this.checkEnd();
    for (const side of [0, 1] as Side[]) if (this.units[side].some((u) => u.dead)) this.units[side] = this.units[side].filter((u) => !u.dead);
  }

  runToEnd() {
    while (!this.over) this.step();
    return this.winner!;
  }

  private tickStatuses(dt: number) {
    for (const side of [0, 1] as Side[]) {
      const h = this.heroes[side];
      const tm = this.timers[side];
      tm.poison += dt;
      tm.burn += dt;
      tm.regen += dt;
      const foeFx = this.heroes[(1 - side) as Side].fx;
      // 极速：剧毒发作间隔缩短；毒发：再快一倍
      const pIv = this.poisonIntervalOn(side);
      if (tm.poison >= pIv - 1e-9) {
        tm.poison -= pIv;
        if (h.poison > 0) {
          let dmg = h.poison;
          // 炼毒师 Lv5：毒层 ≥20 时额外按最大生命比例伤害
          if (foeFx.poisonHpPct && h.poison >= 20) dmg += Math.round((h.maxHp * foeFx.poisonHpPct) / 100);
          if (foeFx.poisonPct) dmg = Math.round(dmg * (1 + foeFx.poisonPct / 100));
          const real = this.damageHero(side, dmg, 'poison', undefined, true);
          this.creditDot(side, 'poison', real);
          // 剧毒层数多时每次发作衰减一部分（避免无限叠层）
          if (h.poison > CONFIG.poison.decayFrom + (foeFx.poisonCap ?? 0)) h.poison -= Math.max(1, Math.floor((h.poison * CONFIG.poison.decayPct) / 100));
        }
      }
      if (tm.burn >= 0.5 - 1e-9) {
        tm.burn -= 0.5;
        if (h.burn > 0) {
          const dmg = Math.round(h.burn * (1 + (foeFx.burnPct ?? 0) / 100));
          const real = this.damageHero(side, dmg, 'burn', undefined, !!foeFx.burnPierce, false, true);
          this.creditDot(side, 'burn', real);
          // 每跳掉 1 层；超过 10 层时每跳掉 10%（避免大量叠层后伤害按平方暴涨）
          if (!(foeFx.burnKeep && this.rng.next() * 100 < foeFx.burnKeep)) h.burn -= Math.max(1, Math.floor(h.burn * 0.12));
        }
      }
      if (tm.regen >= 1 - 1e-9) {
        tm.regen -= 1;
        if (h.regen > 0) {
          const missing = h.maxHp - h.hp;
          const heal = Math.round(h.regen * this.hpScaleOf(side) * this.healMul(side));
          if (this.healMul(side) < 1) this.stat((1 - side) as Side, 'grievous', Math.round(h.regen * this.hpScaleOf(side)) - heal);
          const amt = Math.min(heal, missing);
          h.hp += amt;
          this.overheal(side, heal - amt);
          this.emit({ t: this.t, type: 'heal', side, amount: heal, regen: true });
          // 恢复每跳减 1 层剧毒（恢复克制剧毒）
          if (h.poison > 0) { this.syncDot(side, 'poison'); h.poison -= 1; }
          // 每跳掉 1 层；层数多时掉 15%（避免堆满后无限滚雪球）
          h.regen -= Math.max(1, Math.floor(h.regen * REGEN_DECAY));
        }
      }
    }
    if (this.t - this.phaseT >= FATIGUE_START) {
      this.fatigueTimer += dt;
      if (this.fatigueTimer >= 1 - 1e-9) {
        this.fatigueTimer -= 1;
        this.fatigueN += 1;
        // 疲惫伤害（v2.5）：按最大生命算（每层 0.25%，至少 3 点），血厚的后期也拖不久
        for (const side of [0, 1] as Side[]) this.damageHero(side, this.fatigueN * Math.max(3, Math.round(this.heroes[side].maxHp * 0.0025)), 'fatigue', undefined, true);
      }
    }
  }

  /** 双方的阵容（第二形态用） */
  private lo: [Loadout, Loadout];
  /** 进入第二形态的时间（疲劳从这时重新计时） */
  phaseT = 0;
  phase2Used = false;
  /** 首领技能的效果统计（结算页归因用）：[技能所属方][技能 id] = 挡掉 / 清掉 / 削弱的数值 */
  traitStats: [Record<string, number>, Record<string, number>] = [{}, {}];
  private stat(side: Side, id: string, v: number) {
    if (v > 0) this.traitStats[side][id] = (this.traitStats[side][id] ?? 0) + v;
  }

  /** 首领第二形态：满血复活，换上新阵容 */
  private enterPhase2() {
    const p2 = this.lo[1].phase2!;
    this.phase2Used = true;
    this.phaseT = this.t;
    this.fatigueN = 0;
    this.fatigueTimer = 0;
    this.heroes[1] = this.makeHero(p2);
    this.cells[1] = p2.cells ? new Set(p2.cells) : unlockedSet(15);
    this.units[1] = this.makeUnits(p2, 1);
    this.roster[1].push(...this.units[1]);
    this.dotSrc[0].poison.clear();
    this.dotSrc[0].burn.clear();
    // 我方的伙伴清掉对旧敌人的减益不变；新阵容执行开战效果
    const h = this.heroes[1];
    if (h.fx.startShield) this.addShield(1, Math.round(h.fx.startShield * (1 + (h.fx.shieldPct ?? 0) / 100)), -1);
    if (h.fx.startRegen) h.regen += h.fx.startRegen;
    for (const u of this.units[1]) for (const tr of u.triggers) if (tr.on === 'battleStart' && tr.buffs && this.condOk(u, tr)) { this.applyBuffs(u, tr.buffs); if (tr.cond) this.emit({ t: this.t, type: 'note', side: u.side, uid: u.uid, text: COND_NOTE[tr.cond] }); }
    this.trTimer[1] = { regrowth: 0, frostAura: 0, purify: 0 };
    this.emit({ t: this.t, type: 'phase', side: 1, name: p2.name });
    this.stanceAt = this.t + STANCE.waitSecs;
    this.traitStart(1);
  }

  private checkEnd() {
    if (this.over) return;
    const [a, b] = this.heroes;
    // 传说秘宝「不灭灯芯」：第一次倒下时复活
    for (const sd of [0, 1] as Side[]) {
      const h = this.heroes[sd];
      if (h.hp <= 0 && h.fx.revive && !h.trUsed.has('revive') && this.heroes[(1 - sd) as Side].hp > 0) {
        h.trUsed.add('revive');
        h.hp = Math.round((h.maxHp * h.fx.revive) / 100);
        h.poison = 0;
        h.burn = 0;
        this.emit({ t: this.t, type: 'heal', side: sd, amount: h.hp });
      }
    }
    if (b.hp <= 0 && a.hp > 0 && this.lo[1].phase2 && !this.phase2Used) {
      this.enterPhase2();
      return;
    }
    let winner: Side | null = null;
    if (a.hp <= 0 || b.hp <= 0) {
      if (a.hp <= 0 && b.hp <= 0) { winner = 1; this.draw = true; } // 同归于尽：不算胜利
      else winner = a.hp <= 0 ? 1 : 0;
    } else if (this.t - this.phaseT >= MAX_TIME) {
      winner = a.hp / a.maxHp > b.hp / b.maxHp ? 0 : 1;
    }
    if (winner !== null) {
      this.over = true;
      this.winner = winner;
      this.emit({ t: this.t, type: 'end', winner, ...(this.draw ? { draw: true } : {}) });
    }
  }

  // ───────── 激活与行动 ─────────
  private activate(u: UnitState, depth: number, chain: Set<number>) {
    chain.add(u.uid);
    this.castActions(u, u.actions);
    // 「敌方伙伴出手时」（v2.5）：只算正常出手，连锁 / 连发不算
    for (const e of [...this.units[(1 - u.side) as Side]]) if (!e.dead) for (const tr of e.triggers) if (tr.on === 'enemyActivate') this.fireTrigger(e, tr, MAX_CHAIN - 1, new Set());
    // 驯兽人 Lv5：野兽每第 N 次激活连发
    const br = this.heroes[u.side].fx.beastRecast;
    if (br && u.def.race === 'beast' && u.activations % br === 0) this.castActions(u, u.actions, 'recast');
    // 龙裔 Lv5：龙族激活时引爆一部分敌方燃烧
    const dd = this.heroes[u.side].fx.dragonDetonate;
    if (dd && u.def.race === 'dragon') this.detonate(u, Math.floor((this.heroes[(1 - u.side) as Side].burn * dd) / 100), 2);
    this.afterActivate(u, depth, chain);
    this.checkDurability(u);
  }

  /** 暴击率上限：带直接攻击的伙伴 75%，其他（剧毒、护甲、治疗…）40%。命运刻盘的必暴不受限 */
  critCapOf(u: UnitState) {
    return u.actions.some((a) => a.kind === 'attack' || a.kind === 'shieldBash' || a.kind === 'rend') ? CRIT_CAP_ATTACK : CRIT_CAP_OTHER;
  }

  /** 执行一次激活：先掷暴击，暴击时本次所有数值效果翻倍（攻击按暴击伤害计算） */
  private castActions(u: UnitState, actions: Action[], via?: 'chain' | 'recast') {
    u.activations++;
    this.emit({ t: this.t, type: 'activate', side: u.side, uid: u.uid, ...(via ? { via } : {}), ...(via === 'chain' && this.linkSrc !== undefined && this.linkSrc !== u.uid ? { src: this.linkSrc } : {}) });
    const critChance = Math.min(this.critCapOf(u), (u.bonus.crit ?? 0) + (this.heroes[u.side].fx.critPlus ?? 0));
    const every = this.heroes[u.side].fx.critEvery;
    const forced = !!every && u.activations % every === 0 && actions.some((a) => !isTimeKind(a.kind));
    const crit = forced || (critChance > 0 && actions.some((a) => !isTimeKind(a.kind)) && this.rng.next() * 100 < critChance);
    for (const a of actions) this.doAction(u, a, crit);
    // 「我方伙伴暴击时」（v2.5）
    if (crit && !this.over) {
      for (const o of [...this.units[u.side]]) {
        if (o.uid === u.uid || o.dead) continue;
        for (const tr of o.triggers) if (tr.on === 'allyCrit' && (!tr.from || tr.from === 'other' || o.adj[tr.from].includes(u.uid))) this.fireTrigger(o, tr, MAX_CHAIN - 1, new Set());
      }
    }
  }

  /** 阵容条件（v2.5）：独行 / 有巨物 / 纯血 / 背水 */
  condOk(u: UnitState, tr: Trigger): boolean {
    if (!tr.cond) return true;
    const allies = this.units[u.side].filter((x) => !x.dead);
    switch (tr.cond) {
      case 'solo': return allies.filter((x) => x.isDamage).length === 1;
      case 'large': return allies.some((x) => x.uid !== u.uid && x.def.size === 'l');
      case 'pure': { const r = allies.map((x) => x.def.race).filter((r) => r !== 'neutral'); return r.length >= 2 && r.every((x) => x === r[0]); }
      case 'low': return this.heroes[u.side].hp < this.heroes[u.side].maxHp / 2;
    }
    return true;
  }

  /** 引爆：按敌方 stacks 层燃烧每层造成 per 点伤害（护甲只挡一半），只烧掉其中一半层数——剩下的继续烧，引爆不会亏掉持续伤害 */
  private detonate(u: UnitState, stacks: number, per: number) {
    const foe = (1 - u.side) as Side;
    const n = Math.min(stacks, this.heroes[foe].burn);
    if (n <= 0) return;
    this.heroes[foe].burn -= Math.ceil(n / 2);
    const pct = this.heroes[u.side].fx.detonatePct ?? 0;
    // 单次引爆最多打掉目标最大生命的 25%（保留爽感，避免一下秒掉首领）
    const dmg = Math.min(Math.round(n * per * (1 + pct / 100)), Math.round(this.heroes[foe].maxHp * 0.25));
    this.damageHero(foe, dmg, 'detonate', u, false, false, true);
  }

  private afterActivate(u: UnitState, depth: number, chain: Set<number>) {
    for (const e of u.enchants) this.doEnchant(u, e);
    for (const tr of u.triggers) {
      if (tr.on === 'selfActivate') this.fireTrigger(u, tr, depth, chain);
    }
    // 通知同侧其它伙伴
    for (const other of [...this.units[u.side]]) {
      if (other.uid === u.uid || other.dead) continue;
      for (const tr of other.triggers) {
        if (tr.on !== 'allyActivate') continue;
        const dir = tr.from ?? 'other';
        if (!other.adj[dir].includes(u.uid)) continue;
        if (tr.fromGroup === 'damage' && !u.isDamage) continue;
        if (tr.fromGroup === 'support' && u.isDamage) continue;
        if (tr.fromKind && !u.actions.some((a) => a.kind === tr.fromKind)) continue;
        if (tr.fromRace && tr.fromRace !== u.def.race) continue;
        const prev = this.linkSrc;
        this.linkSrc = u.uid;
        this.fireTrigger(other, tr, depth, chain);
        this.linkSrc = prev;
      }
    }
  }

  /** 正在处理哪个伙伴引发的联动（只用于画面上的连线） */
  private linkSrc?: number;

  /** 触发嵌套层数（加速附魔 ↔ "被加速时"触发之类的互相触发，防止无限循环） */
  private nest = 0;

  private fireTrigger(u: UnitState, tr: Trigger, depth: number, chain: Set<number>) {
    if (this.over || u.dead || this.nest >= 6) return;
    this.nest++;
    try {
      this.fireTriggerInner(u, tr, depth, chain);
    } finally {
      this.nest--;
    }
  }

  private fireTriggerInner(u: UnitState, tr: Trigger, depth: number, chain: Set<number>) {
    if (!this.condOk(u, tr)) return;
    if (tr.nth) {
      const n = (u.trigCount.get(tr) ?? 0) + 1;
      u.trigCount.set(tr, n);
      if (n % tr.nth !== 0) return;
    }
    if (tr.buffs) {
      this.applyBuffs(u, tr.buffs);
      this.emit({ t: this.t, type: 'note', side: u.side, uid: u.uid, text: '强化' });
    }
    if (tr.recast && u.actions.length) {
      // 连发：再执行一遍自身效果（不再触发连锁，避免无限循环）
      this.castActions(u, u.actions, 'recast');
    }
    if (tr.actions?.length && tr.on === 'selfActivate') {
      // 自身出手时附带的效果（如火凤每第 3 次引爆）：自己正在出手，不受「同一连锁不重复」限制，也不再往下连锁
      this.castActions(u, tr.actions, 'recast');
      return;
    }
    if (tr.actions?.length) {
      if (depth >= MAX_CHAIN || chain.has(u.uid)) return;
      chain.add(u.uid);
      this.castActions(u, tr.actions, 'chain');
      this.afterActivate(u, depth + 1, chain);
      this.checkDurability(u);
    }
  }

  private applyBuffs(u: UnitState, buffs: Buff[]) {
    for (const b of buffs) {
      let targets: UnitState[] = [];
      const allies = this.units[u.side].filter((x) => !x.dead);
      const byUids = (ids: number[]) => allies.filter((x) => ids.includes(x.uid));
      switch (b.target) {
        case 'self': targets = [u]; break;
        case 'adjacent': targets = byUids(u.adj.adjacent); break;
        case 'up-down': targets = byUids([...u.adj.up, ...u.adj.down]); break;
        case 'left-right': targets = byUids([...u.adj.left, ...u.adj.right]); break;
        case 'row': targets = byUids(u.adj.row); break;
        case 'col': targets = byUids(u.adj.col); break;
        case 'allAllies': targets = allies.filter((x) => x.uid !== u.uid); break;
        case 'raceAllies': targets = allies.filter((x) => x.def.race === b.raceFilter); break;
        case 'kindAllies': targets = allies.filter((x) => x.actions.some((a) => a.kind === b.kindFilter) || x.triggers.some((t) => t.actions?.some((a) => a.kind === b.kindFilter))); break;
      }
      // 附加筛选：只作用于某类行动 / 某种族
      if (b.kindFilter && b.target !== 'kindAllies') targets = targets.filter((x) => x.actions.some((a) => a.kind === b.kindFilter) || x.triggers.some((t) => t.actions?.some((a) => a.kind === b.kindFilter)));
      if (b.raceFilter && b.target !== 'raceAllies') targets = targets.filter((x) => x.def.race === b.raceFilter);
      let amount = b.amount;
      if (b.perRace) amount *= Math.min(b.perRaceMax ?? 4, allies.filter((x) => x.uid !== u.uid && x.def.race === b.perRace).length);
      if (b.perLine) amount *= byUids(u.adj[b.perLine]).length;
      if (!amount) continue;
      for (const t of targets) t.bonus[b.stat] = round1((t.bonus[b.stat] ?? 0) + amount);
    }
  }

  /** 计算一个行动的实际数值 */
  valueOf(u: UnitState, a: Action): number {
    const fx = this.heroes[u.side].fx;
    let v = a.value + (u.bonus[a.kind] ?? 0);
    switch (a.kind) {
      case 'attack': v = (v + (fx.attackPlus ?? 0)) * (1 + ((fx.attackPct ?? 0) + (u.bonus.atkPct ?? 0)) / 100); break;
      case 'poison': v += fx.poisonPlus ?? 0; break;
      case 'burn': v += fx.burnPlus ?? 0; break;
      case 'heal': case 'regen': v *= 1 + (fx.healPct ?? 0) / 100; break;
      case 'shield': v *= 1 + (fx.shieldPct ?? 0) / 100; break;
      case 'haste': v = (v + (fx.hastePlus ?? 0)) * (1 + (fx.hastePct ?? 0) / 100); break;
      case 'slow': v += fx.slowPlus ?? 0; break;
      case 'freeze': v += fx.freezePlus ?? 0; break;
    }
    const k = this.sk?.[u.side];
    const boost = this.heroes[u.side].boost + (k && k.warUntil > this.t ? k.warPct : 0);
    if (boost && !isTimeKind(a.kind)) v *= 1 + boost / 100;
    return isTimeKind(a.kind) ? round1(v) : Math.max(0, Math.round(v));
  }

  private doAction(u: UnitState, a: Action, crit = false) {
    const hits = a.hits ?? 1;
    for (let i = 0; i < hits; i++) {
      if (this.over) return;
      let v = this.valueOf(u, a);
      if (crit && !isTimeKind(a.kind) && a.kind !== 'detonate' && a.kind !== 'burn') v = Math.round(v * (a.kind === 'attack' ? 2 + (u.bonus.critDmg ?? 0) / 100 : 2));
      this.applyKind(u, a.kind, v, a, crit);
      this.checkEnd();
    }
  }

  private applyKind(u: UnitState, kind: ActionKind, v: number, a?: Action, crit = false) {
    const me = u.side;
    const foe = (1 - me) as Side;
    switch (kind) {
      case 'detonate':
        this.detonate(u, this.heroes[foe].burn, v);
        break;
      case 'attack': {
        const dealt = this.damageHero(foe, v, 'attack', u, false, crit);
        if (crit) this.applyGrievous(u);
        // 毒牙：直接攻击有 N% 几率附带 1 层剧毒
        const ap = this.heroes[me].fx.attackPoison;
        if (ap && !this.over && this.rng.next() * 100 < ap) {
          this.syncDot(foe, 'poison');
          this.heroes[foe].poison += 1;
          this.dotSrc[foe].poison.set(u, (this.dotSrc[foe].poison.get(u) ?? 0) + 1);
        }
        const ls = (this.heroes[me].fx.lifesteal ?? 0) + (u.def.lifesteal ?? 0);
        if (ls > 0 && dealt > 0) {
          const h = this.heroes[me];
          const amt = Math.round(((dealt * ls) / 100) * this.healMul(me));
          if (amt > 0) {
            h.hp = Math.min(h.maxHp, h.hp + amt);
            this.emit({ t: this.t, type: 'heal', side: me, from: u.uid, amount: amt });
          }
        }
        break;
      }
      case 'rend': {
        // 撕裂（v2.5）：敌方最大生命的 v‰，单下最多 10%
        const foeMax = this.heroes[foe].maxHp === TEST_DUMMY_HP ? REND_TEST_HP : this.heroes[foe].maxHp;
        const dmg = Math.min(Math.round((foeMax * v) / 1000), Math.round(foeMax * 0.1));
        if (dmg > 0) this.applyKind(u, 'attack', dmg, undefined, crit);
        break;
      }
      case 'shieldBash': {
        // 盾击：当前护甲的 v% 作为直接伤害
        const dmg = Math.round((this.heroes[me].shield * v) / 100);
        if (dmg > 0) this.applyKind(u, 'attack', dmg, undefined, crit);
        break;
      }
      case 'maxhp': {
        const h = this.heroes[me];
        h.maxHp += v;
        h.hp += v;
        u.dealt += v;
        u.sup += v;
        this.emit({ t: this.t, type: 'heal', side: me, from: u.uid, amount: v });
        break;
      }
      case 'poison':
        this.syncDot(foe, 'poison');
        this.heroes[foe].poison += v;
        this.dotSrc[foe].poison.set(u, (this.dotSrc[foe].poison.get(u) ?? 0) + v);
        this.emit({ t: this.t, type: 'apply', side: foe, from: u.uid, kind: 'poison', amount: v });
        this.cleanse(foe, 'poison');
        break;
      case 'burn':
        this.syncDot(foe, 'burn');
        this.heroes[foe].burn += v;
        this.dotSrc[foe].burn.set(u, (this.dotSrc[foe].burn.get(u) ?? 0) + v);
        this.emit({ t: this.t, type: 'apply', side: foe, from: u.uid, kind: 'burn', amount: v });
        // 传说秘宝「双生毒焰」：燃烧同时附带剧毒
        const b2p = this.heroes[me].fx.burnToPoison;
        if (b2p) {
          const pv = Math.max(1, Math.round((v * b2p) / 100));
          this.syncDot(foe, 'poison');
          this.heroes[foe].poison += pv;
          this.dotSrc[foe].poison.set(u, (this.dotSrc[foe].poison.get(u) ?? 0) + pv);
          this.emit({ t: this.t, type: 'apply', side: foe, from: u.uid, kind: 'poison', amount: pv });
          this.cleanse(foe, 'poison');
        }
        this.cleanse(foe, 'burn');
        break;
      case 'heal': {
        const hh = this.heroes[me];
        const low = u.def.healLowHp && hh.hp < hh.maxHp / 2 ? 1 + u.def.healLowHp / 100 : 1;
        if (u.def.cureBurn && hh.burn > 0) {
          const cut = Math.min(hh.burn, u.def.cureBurn * u.star);
          hh.burn -= cut;
        }
        this.healHero(me, Math.round(v * this.hpScaleOf(me) * low), u);
        break;
      }
      case 'shield':
        this.addShield(me, v, u.uid);
        u.dealt += v;
        u.sup += v;
        break;
      case 'regen':
        this.heroes[me].regen += v;
        u.dealt += v;
        u.sup += v;
        this.emit({ t: this.t, type: 'apply', side: me, from: u.uid, kind: 'regen', amount: v });
        break;
      case 'haste': {
        const sel = a?.sel ?? 'random';
        const pool = this.units[me].filter((x) => x.baseCd !== undefined && !x.dead);
        let targets: UnitState[];
        if (sel === 'self') targets = u.baseCd !== undefined ? [u] : [];
        else if (sel === 'random') targets = this.rng.sample(pool.filter((x) => x.uid !== u.uid), a?.count ?? 1);
        else if (sel === 'all') targets = pool.filter((x) => x.uid !== u.uid);
        else {
          const adj = pool.filter((x) => u.adj[sel as Dir]?.includes(x.uid));
          targets = a?.count ? this.rng.sample(adj, a.count) : adj;
        }
        for (const t of targets) {
          // 递减：最近 3 秒内被加速越多，这次加得越少
          t.prog += v / (1 + HASTE_DR * (t.hasteHeat ?? 0));
          t.hasteHeat = (t.hasteHeat ?? 0) + 1;
          t.hastedFx = 0.6;
          this.emit({ t: this.t, type: 'unitFx', side: me, from: u.uid, target: t.uid, kind: 'haste', secs: v });
          for (const tr of t.triggers) if (tr.on === 'selfHasted') this.fireTrigger(t, tr, MAX_CHAIN, new Set());
        }
        // 「我方伙伴被加速时」触发（每次加速行动触发一次）
        if (targets.length) for (const ally of this.units[me]) if (!ally.dead) for (const tr of ally.triggers) if (tr.on === 'allyHasted') this.fireTrigger(ally, tr, MAX_CHAIN - 1, new Set());
        break;
      }
      case 'slow':
      case 'freeze': {
        const pool = this.units[foe].filter((x) => x.baseCd !== undefined && !x.dead);
        const count = a?.count ?? 1;
        let candidates = pool;
        if (kind === 'freeze') {
          const notFrozen = pool.filter((x) => x.frozen <= 0);
          if (notFrozen.length >= count) candidates = notFrozen;
        }
        // 优先控制韧性低的目标（刚被控过的敌人会"适应"）
        const fresh = candidates.filter((x) => x.tenacity < TENACITY_GAIN);
        if (fresh.length >= count) candidates = fresh;
        // slowest：专挑冷却最长的敌方伙伴（克制出手慢、单次伤害高的大型伙伴）
        const targets = a?.sel === 'all' ? pool : a?.sel === 'slowest' ? [...candidates].sort((x, y) => (y.baseCd ?? 0) - (x.baseCd ?? 0)).slice(0, count) : this.rng.sample(candidates, count);
        for (const t of targets) {
          const secs = round1(v * this.controlScale(t));
          if (kind === 'slow') {
            t.prog = Math.max(-this.cdOf(t), t.prog - secs);
            t.slowedFx = 0.8;
          } else {
            t.frozen = Math.max(t.frozen, secs);
          }
          this.emit({ t: this.t, type: 'unitFx', side: foe, from: u.uid, target: t.uid, kind, secs });
          // 秘宝「霜噬」：每控制一个敌方伙伴，打敌方主角一下
          const cd = this.heroes[me].fx.ctrlDamage;
          if (cd) { const d = this.damageHero(foe, Math.round(cd * (1 + this.heroes[me].boost / 100)), 'attack', u); u.dmg += d; u.dealt += d; }
          if (kind === 'freeze') {
            for (const ally of this.units[me]) if (!ally.dead) for (const tr of ally.triggers) if (tr.on === 'enemyFrozen') this.fireTrigger(ally, tr, MAX_CHAIN, new Set());
          }
        }
        break;
      }
    }
  }

  /** 附魔：每次激活额外附带效果，强度看档次（见 core/enchant.ts） */
  private doEnchant(u: UnitState, e: Ench) {
    const main = u.actions[0] ?? u.triggers.find((t) => t.actions?.length)?.actions?.[0];
    if (!main) return;
    const lv = e.lv;
    const C = ENCHANT_CFG;
    this.emit({ t: this.t, type: 'enchant', side: u.side, uid: u.uid, kind: e.k });
    switch (e.k) {
      case 'poison': case 'burn': case 'heal': case 'shield': {
        // 主效果的"伤害当量" × 档次比例，再折算成附魔效果的数量
        const power = isTimeKind(main.kind)
          ? main.value * (main.count ?? 1) * (EFFECT_VALUE[main.kind] ?? 1) * 2
          : this.valueOf(u, main) * (main.hits ?? 1) * (EFFECT_VALUE[main.kind] ?? 1);
        const n = Math.max(1, Math.round((power * enchantValue(e)) / EFFECT_VALUE[e.k]));
        this.applyKind(u, e.k, n);
        break;
      }
      case 'haste': {
        const n = C.hasteCount[lv];
        const secs = Math.round(enchantValue(e) * 10) / 10;
        this.applyKind(u, 'haste', secs, { kind: 'haste', value: secs, sel: 'adjacent', count: n });
        break;
      }
      case 'slow':
        const sv = Math.round(enchantValue(e) * 10) / 10;
        this.applyKind(u, 'slow', sv, { kind: 'slow', value: sv });
        break;
      case 'freeze':
        const fv = Math.round(enchantValue(e) * 10) / 10;
        this.applyKind(u, 'freeze', fv, { kind: 'freeze', value: fv });
        break;
    }
  }

  // ───────── 首领技能 ─────────
  private trTimer = [
    { regrowth: 0, frostAura: 0, purify: 0 },
    { regrowth: 0, frostAura: 0, purify: 0 },
  ];

  private traitFire(side: Side, id: string) {
    this.emit({ t: this.t, type: 'trait', side, id });
  }

  /** 灭火 / 解毒：层数到阈值时全部清除，每场 2 次 */
  private cleanse(side: Side, kind: 'burn' | 'poison') {
    const h = this.heroes[side];
    const id = kind === 'burn' ? 'quench' : 'antidote';
    if (!h.traits.has(id) || h[kind] < (kind === 'burn' ? 30 : 25) || h.trUsed.has(id + '2')) return;
    h.trUsed.add(h.trUsed.has(id + '1') ? id + '2' : id + '1');
    if (h.trUsed.has(id + '2')) h.trUsed.add(id);
    this.syncDot(side, kind);
    this.stat(side, id, h[kind]);
    h[kind] = 0;
    this.dotSrc[side][kind].clear();
    this.traitFire(side, id);
  }

  private traitStart(side: Side) {
    const h = this.heroes[side];
    if (h.traits.has('warcry')) {
      for (const u of this.units[side]) if (u.baseCd !== undefined) u.prog = Math.min(this.cdOf(u) - 0.05, u.prog + 1.5);
      this.traitFire(side, 'warcry');
    }
  }

  private tickTraits(dt: number) {
    for (const side of [0, 1] as Side[]) {
      const h = this.heroes[side];
      if (!h.traits.size || h.hp <= 0) continue;
      const tm = this.trTimer[side];
      const pct = h.hp / h.maxHp;
      if (h.traits.has('enrage') && !h.trUsed.has('enrage') && pct <= 0.5) {
        h.trUsed.add('enrage');
        h.boost += 40;
        this.traitFire(side, 'enrage');
      }
      if (h.traits.has('lastStand') && !h.trUsed.has('lastStand') && pct <= 0.3) {
        h.trUsed.add('lastStand');
        this.addShield(side, Math.round(h.maxHp * 0.25), -1);
        this.stat(side, 'lastStand', Math.round(h.maxHp * 0.25));
        this.traitFire(side, 'lastStand');
      }
      if (h.traits.has('regrowth') && (tm.regrowth += dt) >= 4 - 1e-9) {
        tm.regrowth -= 4;
        const amt = Math.min(Math.round(h.maxHp * 0.03), h.maxHp - h.hp);
        if (amt > 0) {
          h.hp += amt;
          this.stat(side, 'regrowth', amt);
          this.emit({ t: this.t, type: 'heal', side, amount: amt });
        }
      }
      if (h.traits.has('frostAura') && (tm.frostAura += dt) >= 7 - 1e-9) {
        tm.frostAura -= 7;
        const foe = (1 - side) as Side;
        const pool = this.units[foe].filter((x) => x.baseCd !== undefined && !x.dead && x.frozen <= 0);
        const t = pool.length ? this.rng.pick(pool) : undefined;
        if (t) {
          const secs = round1(1.5 * this.controlScale(t));
          t.frozen = Math.max(t.frozen, secs);
          this.emit({ t: this.t, type: 'unitFx', side: foe, from: -1, target: t.uid, kind: 'freeze', secs });
          this.traitFire(side, 'frostAura');
        }
      }
      if (h.traits.has('purify') && (tm.purify += dt) >= 5 - 1e-9) {
        tm.purify -= 5;
        if (h.burn > 0 || h.poison > 0) {
          this.stat(side, 'purify', h.burn - Math.floor(h.burn * 0.6) + h.poison - Math.floor(h.poison * 0.6));
          h.burn = Math.floor(h.burn * 0.6);
          h.poison = Math.floor(h.poison * 0.6);
          this.traitFire(side, 'purify');
        }
      }
    }
  }

  // ───────── 燃烧 / 剧毒的伤害归属 ─────────
  /** 让来源权重和实际层数一致：层数被消耗 / 减半就按比例缩小，多出来的（开局秘宝、技能）记在主角名下 */
  private syncDot(side: Side, kind: 'poison' | 'burn') {
    const m = this.dotSrc[side][kind];
    const stacks = this.heroes[side][kind];
    let sum = 0;
    for (const w of m.values()) sum += w;
    if (stacks <= 0) { m.clear(); return; }
    if (sum > stacks + 1e-6) for (const [k, w] of m) m.set(k, (w * stacks) / sum);
    else if (sum < stacks - 1e-6) m.set(null, (m.get(null) ?? 0) + stacks - sum);
  }

  private creditDot(side: Side, kind: 'poison' | 'burn', amount: number) {
    if (amount <= 0) return;
    this.syncDot(side, kind);
    const m = this.dotSrc[side][kind];
    let sum = 0;
    for (const w of m.values()) sum += w;
    if (sum <= 0) return;
    for (const [src, w] of m) {
      const part = (amount * w) / sum;
      if (src) { src.dmg += part; src.dealt += part; }
      else this.heroDmg[(1 - side) as Side] += part;
    }
  }

  // ───────── 主角结算 ─────────
  private damageHero(side: Side, amount: number, kind: 'attack' | 'poison' | 'burn' | 'fatigue' | 'reflect' | 'detonate', from?: UnitState, ignoreShield = false, crit = false, halfShield = false): number {
    const h = this.heroes[side];
    // 首领技能：减伤
    const tr = h.traits;
    if (tr.size) {
      const raw = amount;
      let id = '';
      if (kind === 'burn' && tr.has('emberHide')) { amount = Math.round(amount * 0.5); id = 'emberHide'; }
      else if (kind === 'poison' && tr.has('venomHide')) { amount = Math.round(amount * 0.5); id = 'venomHide'; }
      else if (kind === 'attack' && tr.has('ironHide')) { amount = Math.round(amount * 0.8); id = 'ironHide'; }
      if (kind === 'reflect' && tr.has('mirror')) { amount = Math.round(amount * 0.4); id = 'mirror'; }
      if (id) this.stat(side, id, raw - amount);
    }
    // 抗毒 / 抗火：按百分比减少持续伤害
    if ((kind === 'poison' || kind === 'burn') && amount > 0) {
      const res = this.resistOf(side, kind);
      if (res !== 0) { const before = amount; amount = Math.round(amount * (1 - res / 100)); this.stat(side, kind === 'poison' ? 'resPoison' : 'resBurn', before - amount); }
    }
    // 石肤光环（v2.3）：固定减伤 + 按比例减伤。每下先 -N 点（×星级，随它自己的等级 / 品质成长；最少剩 1 点），
    // 再 -X%（×星级系数，总共最多 -HIT_REDUCE_CAP%）。固定的克制高频小伤害，比例的对大伤害也有用
    if (kind === 'attack' && amount > 0) {
      const before = amount;
      const red = this.units[side].reduce((n, x) => n + (x.dead ? 0 : Math.round((x.def.hitReduce ?? 0) * x.star * x.grow)), 0);
      if (red) amount = Math.max(1, amount - red);
      const pct = Math.min(HIT_REDUCE_CAP, this.units[side].reduce((n, x) => n + (x.dead ? 0 : (x.def.hitReducePct ?? 0) * auraStar(x.star)), 0));
      if (pct > 0) amount = Math.max(1, Math.round(amount * (1 - pct / 100)));
      if (before > amount) this.stat(side, 'hitReduce', before - amount);
      // 单下封顶（v2.5）：一下直接伤害最多打掉主角最大生命的 hitCapPct%——前期血薄时不会被一两下秒掉
      const cap = Math.round((h.maxHp * CONFIG.hitCapPct) / 100);
      if (amount > cap) { this.stat(side, 'hitCap', amount - cap); amount = cap; }
    }
    let blocked = 0;
    if (!ignoreShield && h.shield > 0) {
      // 燃烧 / 引爆：护甲只能挡一半；破甲攻击打在护甲上翻倍
      // 碎甲：打在护甲上的部分按倍率消耗护甲
      // 穿甲 N（v2.3 改，固定数值）：每下直接攻击额外打碎 N 点护甲，不占这一下的伤害；伙伴给的穿甲随它的等级 / 品质成长。
      // 旧规则"每下 N 点绕过护甲"：剩下的伤害照样要磨掉护甲，总共要打的量几乎不变，实测对胜率没影响。
      // 碎甲 X%（百分比）：打在护甲上的伤害 +X%。小伤害多下的伙伴吃穿甲，大伤害的吃碎甲
      const pierce = kind === 'attack' && from && amount > 0 ? Math.min(h.shield, Math.round((from.bonus.pierce ?? 0) + (this.heroes[from.side].fx.pierce ?? 0))) : 0;
      if (pierce > 0) {
        h.shield -= pierce;
        this.stat((1 - side) as Side, 'pierce', pierce);
      }
      const pen = kind === 'attack' && from ? (from.bonus.shred ?? 0) + (this.heroes[from.side].fx.shred ?? 0) : 0;
      const mult = kind === 'attack' && from ? (from.def.shieldBreak ? 2 : 1) * (1 + pen / 100) : 1;
      if (h.shield <= 0) blocked = 0;
      else if (mult > 1) {
        const want = Math.min(amount, Math.ceil(h.shield / mult));
        const used = Math.min(h.shield, Math.round(want * mult));
        if (pen > 0) this.stat((1 - side) as Side, 'shred', used - want);
        h.shield -= used;
        blocked = want;
      } else {
        blocked = Math.min(h.shield, halfShield ? Math.ceil(amount / 2) : amount);
        h.shield -= blocked;
      }
    }
    const dealt = amount - blocked;
    h.hp -= dealt;
    if (from) {
      from.dealt += dealt;
      from.dmg += dealt;
    } else if (kind === 'reflect' || kind === 'attack') this.heroDmg[(1 - side) as Side] += dealt;
    this.emit({ t: this.t, type: 'damage', side, from: from?.uid, kind, amount: dealt, blocked, crit });
    // 坚壁：大额单次伤害转一半为护甲
    if ((kind === 'attack' || kind === 'detonate') && tr.has('bulwark') && dealt >= h.maxHp * 0.06 && h.hp > 0 && !this.over) {
      this.addShield(side, Math.round(dealt * 0.5), -1);
      this.stat(side, 'bulwark', Math.round(dealt * 0.5));
      this.traitFire(side, 'bulwark');
    }
    // 荆棘：直接攻击反弹 25%
    if (kind === 'attack' && tr.has('thorns') && amount > 0 && !this.over) {
      const back = Math.round(amount * 0.25);
      if (back > 0) this.damageHero((1 - side) as Side, back, 'reflect');
    }
    return dealt;
  }

  /** 枯萎：对方带这个技能时，治疗和恢复 -40% */
  /** 治疗 / 恢复随主角最大生命变强：最大生命每 400 点 ×1（1~3 倍） */
  hpScaleOf(side: Side) {
    return Math.max(1, Math.min(HEAL_SCALE_MAX, (this.healHp[side] ?? this.heroes[side].maxHp) / HEAL_HP_REF));
  }

  /** 治疗 / 恢复倍率：对方"枯萎"-40%，自己身上的重伤 -N%（乘算） */
  private healMul(side: Side) {
    const h = this.heroes[side];
    const g = h.grievousUntil > this.t ? h.grievous : 0;
    // 疲惫（v2.5）：拖过 FATIGUE_START 秒后治疗 / 恢复逐秒变弱（每秒 -8%，最少剩 25%），奶量再高也拖不住
    const tired = this.t - this.phaseT >= FATIGUE_START ? Math.max(0.25, 1 - 0.08 * (this.fatigueN + 1)) : 1;
    return (this.heroes[(1 - side) as Side].traits.has('wither') ? 0.6 : 1) * (1 - g / 100) * tired;
  }

  /** 暴击时附带重伤（攻击伙伴自带 + 秘宝） */
  private applyGrievous(u: UnitState) {
    const v = (u.def.grievous ?? 0) * u.aura + (this.heroes[u.side].fx.grievous ?? 0);
    if (v <= 0) return;
    const foe = this.heroes[(1 - u.side) as Side];
    const cur = foe.grievousUntil > this.t ? foe.grievous : 0;
    foe.grievous = Math.min(GRIEVOUS_CAP, Math.max(cur, Math.round(v)));
    foe.grievousUntil = this.t + GRIEVOUS_SECS;
  }

  private healHero(side: Side, amount: number, from: UnitState) {
    const raw = amount;
    amount = Math.round(amount * this.healMul(side));
    this.stat((1 - side) as Side, this.heroes[(1 - side) as Side].traits.has('wither') ? 'wither' : 'grievous', raw - amount);
    const h = this.heroes[side];
    const missing = h.maxHp - h.hp;
    h.hp = Math.min(h.maxHp, h.hp + amount);
    this.overheal(side, amount - Math.max(0, missing));
    from.dealt += amount;
    from.sup += amount;
    if (h.poison > 0) h.poison = Math.floor(h.poison / 2);
    this.emit({ t: this.t, type: 'heal', side, from: from.uid, amount });
    // 通知对面"敌方主角被治疗"
    const foe = (1 - side) as Side;
    for (const u of this.units[foe]) if (!u.dead) for (const tr of u.triggers) if (tr.on === 'enemyHealed') this.fireTrigger(u, tr, MAX_CHAIN - 1, new Set());
  }

  /** 守灯人：溢出的治疗 / 恢复转为护甲 */
  private overheal(side: Side, over: number) {
    // 溢出治疗 → 最大生命上限（溢流类伙伴）
    const om = Math.max(0, ...this.units[side].filter((x) => !x.dead).map((x) => x.def.overhealMax ?? 0));
    if (om && over > 0) {
      const add = Math.round((over * om) / 100);
      if (add > 0) { this.heroes[side].maxHp += add; this.heroes[side].hp += add; }
    }
    const pct = this.heroes[side].fx.overhealShield;
    if (pct && over > 0) {
      const amt = Math.round((over * pct) / 100);
      if (amt > 0) this.addShield(side, amt, -1);
    }
  }

  private inShieldTrig = false;

  private addShield(side: Side, amount: number, from: number) {
    if (this.heroes[(1 - side) as Side].traits.has('sunder')) {
      const cut = amount - Math.round(amount * 0.7);
      amount -= cut;
      this.stat((1 - side) as Side, 'sunder', cut);
    }
    if (amount <= 0) return;
    this.heroes[side].shield += amount;
    this.emit({ t: this.t, type: 'apply', side, from, kind: 'shield', amount });
    // 「我方获得护甲时」（v2.5）：自己触发的护甲不再触发自己（防止无限循环）
    if (!this.inShieldTrig) {
      this.inShieldTrig = true;
      try {
        for (const u of [...this.units[side]]) if (!u.dead && u.uid !== from) for (const tr of u.triggers) if (tr.on === 'shieldGained') this.fireTrigger(u, tr, MAX_CHAIN - 1, new Set());
      } finally {
        this.inShieldTrig = false;
      }
    }
    // 反伤：荆棘类伙伴每 10 护甲、守灯人 Lv5 每 20 护甲
    const before = this.shieldAcc[side];
    this.shieldAcc[side] += amount;
    const foe = (1 - side) as Side;
    const tens = Math.floor(this.shieldAcc[side] / 10) - Math.floor(before / 10);
    if (tens > 0) {
      for (const u of this.units[side]) {
        if (u.dead || !u.def.reflectPer10Shield) continue;
        const per = Math.round(u.def.reflectPer10Shield * (u.star === 1 ? 1 : u.star === 2 ? 1.5 : 2.2));
        this.damageHero(foe, per * tens, 'reflect', u);
      }
    }
    const twenties = Math.floor(this.shieldAcc[side] / 20) - Math.floor(before / 20);
    const hr = this.heroes[side].fx.shieldReflect;
    if (hr && twenties > 0) this.damageHero(foe, hr * twenties, 'reflect');
  }
}
