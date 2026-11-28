import type { Action, ActionKind, BattleEvent, Buff, Dir, EnchantKind, Loadout, PartnerDef, Placed, Race, RelicEffect, Side, Star, Stat, Trigger } from './types';
import { partnerDef } from '../data/partners';
import { buildAdjacency } from './grid';
import { Rng } from './rng';
import { isDamageDef, isTimeKind, round1, scaleAction, scaledCd, scaleTrigger } from './stats';

export const TICK = 0.05;
export const FATIGUE_START = 30;
export const MAX_TIME = 120;
const MIN_CD = 1.5;
const MAX_CHAIN = 4;

export interface UnitState {
  uid: number;
  side: Side;
  def: PartnerDef;
  star: Star;
  enchant?: EnchantKind;
  baseCd?: number;
  prog: number;
  frozen: number;
  slowedFx: number; // 仅用于显示
  hastedFx: number;
  actions: Action[];
  triggers: Trigger[];
  bonus: Partial<Record<Stat, number>>;
  isDamage: boolean;
  activations: number;
  dealt: number; // 统计：造成的伤害 / 治疗 / 护甲
  adj: Record<Dir, number[]>;
  r: number;
  c: number;
  dead: boolean;
  age: number;
  durability?: number; // 剩余可激活次数
  spawned?: boolean;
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
}

function mergeEffects(list: RelicEffect[]): RelicEffect {
  const out: Record<string, number> = {};
  for (const e of list) for (const [k, v] of Object.entries(e)) out[k] = (out[k] ?? 0) + (v as number);
  return out as RelicEffect;
}

export class Battle {
  t = 0;
  heroes: [HeroState, HeroState];
  units: [UnitState[], UnitState[]];
  events: BattleEvent[] = [];
  over = false;
  winner: Side | null = null;
  private rng: Rng;
  private timers = [
    { poison: 0, burn: 0, regen: 0 },
    { poison: 0, burn: 0, regen: 0 },
  ];
  private fatigueN = 0;
  private fatigueTimer = 0;
  private nextUid = 90000;

  constructor(a: Loadout, b: Loadout, seed: number) {
    this.rng = new Rng(seed);
    this.heroes = [this.makeHero(a), this.makeHero(b)];
    this.units = [this.makeUnits(a, 0), this.makeUnits(b, 1)];
    this.start();
  }

  private makeHero(l: Loadout): HeroState {
    const fx = mergeEffects(l.effects);
    const maxHp = l.maxHp + (fx.hpPlus ?? 0);
    return { name: l.name, icon: l.icon, maxHp, hp: maxHp, shield: 0, poison: 0, burn: 0, regen: 0, fx };
  }

  private makeUnits(l: Loadout, side: Side): UnitState[] {
    const adj = buildAdjacency(l.board);
    return l.board.map((p: Placed) => this.makeUnit(p, side, adj.get(p.uid)!));
  }

  private makeUnit(p: Placed, side: Side, adj: Record<Dir, number[]>): UnitState {
      const fx = this.heroes[side].fx;
      const def = partnerDef(p.defId);
      const racePct: Partial<Record<Race, number>> = { dragon: fx.dragonPct, plant: fx.plantPct, spirit: fx.spiritPct };
      const extra = (def.cd === undefined ? fx.triggerPct ?? 0 : 0) + (def.size === 'l' ? fx.bigValuePct ?? 0 : 0) + (racePct[def.race] ?? 0);
      return {
        uid: p.uid,
        side,
        def,
        star: p.star,
        enchant: p.enchant,
        baseCd: scaledCd(def, p.star),
        prog: 0,
        frozen: 0,
        slowedFx: 0,
        hastedFx: 0,
        actions: def.actions.map((a) => scaleAction(a, p.star, extra)),
        triggers: (def.triggers ?? []).map((t) => scaleTrigger(t, p.star, extra)),
        bonus: { crit: def.crit ?? 0, critDmg: def.critDmg ?? 0 },
        isDamage: isDamageDef(def),
        activations: 0,
        dealt: 0,
        adj,
        r: p.r,
        c: p.c,
        dead: false,
        age: 0,
        durability: def.durability !== undefined ? def.durability + (def.race === 'mech' ? fx.mechDurability ?? 0 : 0) : undefined,
      };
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
      const p: Placed = { uid: this.nextUid++, defId: u.def.deathSpawn, star, r: u.r, c: u.c };
      const nu = this.makeUnit(p, u.side, { adjacent: [], left: [], right: [], up: [], down: [], other: [] });
      nu.spawned = true;
      this.units[u.side].push(nu);
      this.emit({ t: this.t, type: 'spawn', side: u.side, uid: nu.uid, defId: p.defId, star, r: p.r, c: p.c });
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
      if (h.fx.startRegen) this.heroes[side].regen += h.fx.startRegen;
      if (h.fx.startEnemyPoison) this.heroes[(1 - side) as Side].poison += h.fx.startEnemyPoison;
      for (const u of this.units[side]) {
        for (const tr of u.triggers) if (tr.on === 'battleStart' && tr.buffs) this.applyBuffs(u, tr.buffs);
      }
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
    this.t = Math.round((this.t + dt) * 1000) / 1000;
    const ready: UnitState[] = [];
    const expiring: UnitState[] = [];
    for (const side of [0, 1] as Side[]) {
      for (const u of this.units[side]) {
        if (u.dead) continue;
        u.slowedFx = Math.max(0, u.slowedFx - dt);
        u.hastedFx = Math.max(0, u.hastedFx - dt);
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
        u.prog += dt;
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
      u.prog = Math.max(0, Math.min(u.prog - cd, cd * 0.5));
      this.activate(u, 0, new Set());
    }
    this.tickStatuses(dt);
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
      if (tm.poison >= 1 - 1e-9) {
        tm.poison -= 1;
        if (h.poison > 0) this.damageHero(side, h.poison, 'poison', undefined, true);
      }
      if (tm.burn >= 0.5 - 1e-9) {
        tm.burn -= 0.5;
        if (h.burn > 0) {
          this.damageHero(side, h.burn, 'burn', undefined, false);
          h.burn -= 1;
        }
      }
      if (tm.regen >= 1 - 1e-9) {
        tm.regen -= 1;
        if (h.regen > 0) {
          const amt = Math.min(h.regen, h.maxHp - h.hp);
          h.hp += amt;
          this.emit({ t: this.t, type: 'heal', side, amount: h.regen, regen: true });
          h.regen -= 1;
        }
      }
    }
    if (this.t >= FATIGUE_START) {
      this.fatigueTimer += dt;
      if (this.fatigueTimer >= 1 - 1e-9) {
        this.fatigueTimer -= 1;
        this.fatigueN += 1;
        for (const side of [0, 1] as Side[]) this.damageHero(side, this.fatigueN * 3, 'fatigue', undefined, true);
      }
    }
  }

  private checkEnd() {
    if (this.over) return;
    const [a, b] = this.heroes;
    let winner: Side | null = null;
    if (a.hp <= 0 || b.hp <= 0) {
      if (a.hp <= 0 && b.hp <= 0) winner = a.hp > b.hp ? 0 : 1;
      else winner = a.hp <= 0 ? 1 : 0;
    } else if (this.t >= MAX_TIME) {
      winner = a.hp / a.maxHp > b.hp / b.maxHp ? 0 : 1;
    }
    if (winner !== null) {
      this.over = true;
      this.winner = winner;
      this.emit({ t: this.t, type: 'end', winner });
    }
  }

  // ───────── 激活与行动 ─────────
  private activate(u: UnitState, depth: number, chain: Set<number>) {
    chain.add(u.uid);
    u.activations++;
    this.emit({ t: this.t, type: 'activate', side: u.side, uid: u.uid });
    for (const a of u.actions) this.doAction(u, a);
    this.afterActivate(u, depth, chain);
    this.checkDurability(u);
  }

  private afterActivate(u: UnitState, depth: number, chain: Set<number>) {
    if (u.enchant) this.doEnchant(u);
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
        this.fireTrigger(other, tr, depth, chain);
      }
    }
  }

  private fireTrigger(u: UnitState, tr: Trigger, depth: number, chain: Set<number>) {
    if (this.over || u.dead) return;
    if (tr.buffs) this.applyBuffs(u, tr.buffs);
    if (tr.actions?.length) {
      if (depth >= MAX_CHAIN || chain.has(u.uid)) return;
      chain.add(u.uid);
      u.activations++;
      this.emit({ t: this.t, type: 'activate', side: u.side, uid: u.uid });
      for (const a of tr.actions) this.doAction(u, a);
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
        case 'allAllies': targets = allies.filter((x) => x.uid !== u.uid); break;
        case 'raceAllies': targets = allies.filter((x) => x.def.race === b.raceFilter); break;
        case 'kindAllies': targets = allies.filter((x) => x.actions.some((a) => a.kind === b.kindFilter) || x.triggers.some((t) => t.actions?.some((a) => a.kind === b.kindFilter))); break;
      }
      const amount = b.perRace ? b.amount * allies.filter((x) => x.uid !== u.uid && x.def.race === b.perRace).length : b.amount;
      if (!amount) continue;
      for (const t of targets) t.bonus[b.stat] = round1((t.bonus[b.stat] ?? 0) + amount);
    }
  }

  /** 计算一个行动的实际数值 */
  valueOf(u: UnitState, a: Action): number {
    const fx = this.heroes[u.side].fx;
    let v = a.value + (u.bonus[a.kind] ?? 0);
    switch (a.kind) {
      case 'attack': v += fx.attackPlus ?? 0; break;
      case 'poison': v += fx.poisonPlus ?? 0; break;
      case 'burn': v += fx.burnPlus ?? 0; break;
      case 'heal': case 'regen': v *= 1 + (fx.healPct ?? 0) / 100; break;
      case 'shield': v *= 1 + (fx.shieldPct ?? 0) / 100; break;
      case 'haste': v += fx.hastePlus ?? 0; break;
      case 'slow': v += fx.slowPlus ?? 0; break;
      case 'freeze': v += fx.freezePlus ?? 0; break;
    }
    return isTimeKind(a.kind) ? round1(v) : Math.max(0, Math.round(v));
  }

  private doAction(u: UnitState, a: Action) {
    const hits = a.hits ?? 1;
    for (let i = 0; i < hits; i++) {
      if (this.over) return;
      const v = this.valueOf(u, a);
      this.applyKind(u, a.kind, v, a);
      this.checkEnd();
    }
  }

  private applyKind(u: UnitState, kind: ActionKind, v: number, a?: Action) {
    const me = u.side;
    const foe = (1 - me) as Side;
    switch (kind) {
      case 'attack': {
        let dmg = v;
        const critChance = (u.bonus.crit ?? 0) + (this.heroes[me].fx.critPlus ?? 0);
        let crit = false;
        if (critChance > 0 && this.rng.next() * 100 < critChance) {
          crit = true;
          dmg = Math.round(dmg * (2 + (u.bonus.critDmg ?? 0) / 100));
        }
        const dealt = this.damageHero(foe, dmg, 'attack', u, false, crit);
        const ls = this.heroes[me].fx.lifesteal ?? 0;
        if (ls > 0 && dealt > 0) {
          const h = this.heroes[me];
          const amt = Math.round((dealt * ls) / 100);
          if (amt > 0) {
            h.hp = Math.min(h.maxHp, h.hp + amt);
            this.emit({ t: this.t, type: 'heal', side: me, from: u.uid, amount: amt });
          }
        }
        break;
      }
      case 'poison':
        this.heroes[foe].poison += v;
        u.dealt += v;
        this.emit({ t: this.t, type: 'apply', side: foe, from: u.uid, kind: 'poison', amount: v });
        break;
      case 'burn':
        this.heroes[foe].burn += v;
        u.dealt += v;
        this.emit({ t: this.t, type: 'apply', side: foe, from: u.uid, kind: 'burn', amount: v });
        break;
      case 'heal':
        this.healHero(me, v, u);
        break;
      case 'shield':
        this.addShield(me, v, u.uid);
        u.dealt += v;
        break;
      case 'regen':
        this.heroes[me].regen += v;
        u.dealt += v;
        this.emit({ t: this.t, type: 'apply', side: me, from: u.uid, kind: 'regen', amount: v });
        break;
      case 'haste': {
        const sel = a?.sel ?? 'random';
        const pool = this.units[me].filter((x) => x.baseCd !== undefined && !x.dead);
        let targets: UnitState[];
        if (sel === 'self') targets = u.baseCd !== undefined ? [u] : [];
        else if (sel === 'random') targets = this.rng.sample(pool.filter((x) => x.uid !== u.uid), a?.count ?? 1);
        else if (sel === 'all') targets = pool.filter((x) => x.uid !== u.uid);
        else targets = pool.filter((x) => u.adj[sel as Dir]?.includes(x.uid));
        for (const t of targets) {
          t.prog += v;
          t.hastedFx = 0.6;
          this.emit({ t: this.t, type: 'unitFx', side: me, from: u.uid, target: t.uid, kind: 'haste', secs: v });
          for (const tr of t.triggers) if (tr.on === 'selfHasted') this.fireTrigger(t, tr, MAX_CHAIN, new Set());
        }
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
        const targets = a?.sel === 'all' ? pool : this.rng.sample(candidates, count);
        for (const t of targets) {
          if (kind === 'slow') {
            t.prog = Math.max(-this.cdOf(t), t.prog - v);
            t.slowedFx = 0.8;
          } else {
            t.frozen = Math.max(t.frozen, v);
          }
          this.emit({ t: this.t, type: 'unitFx', side: foe, from: u.uid, target: t.uid, kind, secs: v });
          if (kind === 'freeze') {
            for (const ally of this.units[me]) if (!ally.dead) for (const tr of ally.triggers) if (tr.on === 'enemyFrozen') this.fireTrigger(ally, tr, MAX_CHAIN, new Set());
          }
        }
        break;
      }
    }
  }

  /** 附魔：每次激活额外附带主数值 50% 的效果 */
  private doEnchant(u: UnitState) {
    const main = u.actions[0] ?? u.triggers.find((t) => t.actions?.length)?.actions?.[0];
    if (!main || !u.enchant) return;
    const base = isTimeKind(main.kind) ? 6 : this.valueOf(u, main) * (main.hits ?? 1);
    const half = Math.max(1, Math.round(base * 0.5));
    switch (u.enchant) {
      case 'poison': case 'burn': case 'heal': case 'shield':
        this.applyKind(u, u.enchant, half);
        break;
      case 'haste':
        this.applyKind(u, 'haste', 0.6, { kind: 'haste', value: 0.6, sel: 'adjacent' });
        break;
      case 'slow':
        this.applyKind(u, 'slow', 0.8, { kind: 'slow', value: 0.8 });
        break;
      case 'freeze':
        this.applyKind(u, 'freeze', 0.5, { kind: 'freeze', value: 0.5 });
        break;
    }
  }

  // ───────── 主角结算 ─────────
  private damageHero(side: Side, amount: number, kind: 'attack' | 'poison' | 'burn' | 'fatigue', from?: UnitState, ignoreShield = false, crit = false): number {
    const h = this.heroes[side];
    let blocked = 0;
    if (!ignoreShield && h.shield > 0) {
      blocked = Math.min(h.shield, amount);
      h.shield -= blocked;
    }
    const dealt = amount - blocked;
    h.hp -= dealt;
    if (from) from.dealt += amount;
    this.emit({ t: this.t, type: 'damage', side, from: from?.uid, kind, amount: dealt, blocked, crit });
    return dealt;
  }

  private healHero(side: Side, amount: number, from: UnitState) {
    const h = this.heroes[side];
    h.hp = Math.min(h.maxHp, h.hp + amount);
    from.dealt += amount;
    if (h.poison > 0) h.poison = Math.floor(h.poison / 2);
    this.emit({ t: this.t, type: 'heal', side, from: from.uid, amount });
    // 通知对面"敌方主角被治疗"
    const foe = (1 - side) as Side;
    for (const u of this.units[foe]) if (!u.dead) for (const tr of u.triggers) if (tr.on === 'enemyHealed') this.fireTrigger(u, tr, MAX_CHAIN - 1, new Set());
  }

  private addShield(side: Side, amount: number, from: number) {
    this.heroes[side].shield += amount;
    this.emit({ t: this.t, type: 'apply', side, from, kind: 'shield', amount });
  }
}
