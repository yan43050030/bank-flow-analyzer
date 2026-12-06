// 灯灵：DeepSeek 在局内能做的事（调难度、定制伙伴、制作道具、提升品质、送伙伴 / 秘宝 / 金币）
// 大模型只给出 JSON 指令，这里负责检查格式、真正改动存档。灯灵定位是"作弊器"：数值不设平衡上限，只防明显的坏数据。
import type { Game } from './run';
import { TRAIT_KEYS, TRAIT_NAME, type PartnerDef, type Placed, type Star, type Stat, type UnitTraits } from './types';
import { SKILL_MAP } from '../data/skills';
import { isTimeKind, scaleAction } from './stats';
import { EXTRA_DEFS, LEGENDS, PARTNER_MAP, partnerDef, registerExtraDef } from '../data/partners';
import { CONFIG } from './config';
import { RELIC_MAP } from '../data/relics';
import { GM_ITEMS, BAG_SIZE, type GmItemDef, type GmItemFx, type ItemId } from '../data/items';
import { sanitizePartner } from './mods';
import { rate } from './rating';
import { rollAffixes, QUALITY_NAME, AFFIX_CFG, type AffixKind, type Quality } from './affix';
import { GEAR_BASES, gearName, type Gear, type GearBaseId } from './gear';
import { ENCHANT_BASE } from './enchant';
import type { EnchantKind } from './types';

export type GmOp =
  | { op: 'difficulty'; hp?: number; atk?: number }
  | { op: 'card'; card: Partial<PartnerDef> & { look?: string }; star?: number }
  | { op: 'item'; item: { name?: string; icon?: string; desc?: string; fx?: GmItemFx } }
  | { op: 'upgrade'; unit: number }
  | { op: 'give'; partner: string; star?: number }
  | { op: 'relic'; id: string }
  | { op: 'gold'; amount: number }
  | { op: 'hero'; maxHp?: number; confidence?: number; exp?: number; cells?: number; stones?: number; lanterns?: number; freeUps?: number }
  | { op: 'boost'; unit: number | 'all'; pct: number }
  | ({ op: 'trait'; unit: number | 'all' } & UnitTraits)
  | { op: 'skill'; id: string }
  | { op: 'gear'; unit?: number; name?: string; base?: string; q?: number; lv?: number; affixes?: { k?: string; v?: number }[] }
  | { op: 'enchant'; kind?: string; lv?: number }
  | { op: 'star'; unit: number; star: number }
  | { op: 'shard'; id: string; n?: number };

export interface GmResult { ok: boolean; text: string }

/** 定制伙伴的强度上限（相对「标准」强度的倍数）：灯灵是作弊器，不限（Infinity） */
export const GM_CARD_MAX_RATIO = Infinity;
/** 数值防呆上限（只挡坏数据，不挡玩法） */
const BIG = 99999;
const clamp = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : lo; };

function gift(g: Game, text: string) {
  const m = (g.s.gm ??= { gifts: 0, log: [] });
  m.gifts++;
  m.log = [...m.log, text].slice(-20);
}

/** 定制伙伴：检查字段、按强度标准限幅 */
export function makeGmCard(g: Game, raw: Partial<PartnerDef> & { look?: string }): { def: PartnerDef; scaled: number } | null {
  const n = (g.s.gmDefs?.length ?? 0) + 1;
  const id = `gm_${(g.s.foeSeed ?? 0).toString(36)}_${n}`;
  const look = typeof raw.look === 'string' && PARTNER_MAP[raw.look] ? raw.look : undefined;
  const base = look ? PARTNER_MAP[look] : undefined;
  const d = sanitizePartner({ ...raw, id, look, art: base?.art ?? '', icon: raw.icon ?? base?.icon ?? '✨', name: String(raw.name ?? '灯灵之礼') } as PartnerDef);
  if (!d) return null;
  // 不让大模型乱填的字段
  delete d.price; delete d.token; delete d.retired; delete d.deathSpawn; delete d.expire;
  if (d.cd !== undefined) d.cd = Math.max(2, d.cd);
  d.flavor = (d.flavor ? d.flavor + ' ' : '') + '（灯灵为这一局定制）';
  // 先登记才能算强度；太强就按比例把数值压下来（最多压 4 次）
  if (look) d.look = look;
  registerExtraDef(d);
  let scaled = 1;
  for (let i = 0; i < 4; i++) {
    let r;
    try { r = rate(d.id, 1); } catch { break; }
    if (!(r.ratio > GM_CARD_MAX_RATIO)) break;
    const k = (GM_CARD_MAX_RATIO * 0.95) / r.ratio;
    scaled *= k;
    for (const a of d.actions) a.value = Math.max(1, Math.round(a.value * k));
    for (const t of d.triggers ?? []) {
      for (const a of t.actions ?? []) a.value = Math.max(1, Math.round(a.value * k));
      for (const b of t.buffs ?? []) if (b.amount > 0) b.amount = Math.max(1, Math.round(b.amount * k));
    }
  }
  return { def: d, scaled };
}

/** 伙伴所有数值效果（伤害 / 剧毒 / 燃烧 / 护甲 / 治疗 / 恢复…）永久 +pct%，写进局内永久成长 */
export function boostUnit(u: Placed, pct: number) {
  const d = partnerDef(u.defId);
  const acts = [...d.actions, ...(d.triggers ?? []).flatMap((t) => t.actions ?? [])].filter((a) => !isTimeKind(a.kind));
  const seen = new Set<string>();
  for (const a of acts) {
    if (seen.has(a.kind)) continue;
    seen.add(a.kind);
    const add = Math.max(1, Math.round((scaleAction(a, u.star, 0, d.starMult).value * pct) / 100));
    (u.perm ??= {})[a.kind as Stat] = (u.perm[a.kind as Stat] ?? 0) + add;
  }
}

/** 秘籍 hope：现有伙伴数值 +20%、金币 +100、主角最大生命 +100（给小朋友用，不需要 DeepSeek） */
export function cheatHope(g: Game): GmResult[] {
  const s = g.s;
  const units = [...s.board, ...s.bench];
  for (const u of units) boostUnit(u, 20);
  s.gold += 100;
  s.bonusHp = (s.bonusHp ?? 0) + 100;
  gift(g, '秘籍 hope');
  return [
    { ok: true, text: `现有 ${units.length} 个伙伴数值永久 +20%` },
    { ok: true, text: '金币 +100' },
    { ok: true, text: '主角最大生命 +100' },
  ];
}

/** 执行灯灵的一条指令 */
export function applyGmOp(g: Game, op: GmOp): GmResult {
  const s = g.s;
  try {
    /** 找伙伴：#编号、编号，也接受伙伴 id 或名字（灯灵同一批刚送的伙伴还不知道编号时会写 id），同名取最新的那个 */
    const find = (ref: unknown): { unit: Placed } | undefined => {
      const str = String(ref ?? '').trim().replace(/^#/, '');
      if (/^\d+$/.test(str)) { const f = g.findUnit(Number(str)); if (f) return { unit: f.unit }; }
      const all = [...s.board, ...s.bench].filter((u) => u.defId === str || partnerDef(u.defId).name === str);
      const u = all.sort((a, b) => b.uid - a.uid)[0];
      return u ? { unit: u } : undefined;
    };
    switch (op.op) {
      case 'difficulty': {
        const hp = clamp(op.hp ?? s.adjust?.hp ?? 0, -90, 1000), atk = clamp(op.atk ?? s.adjust?.atk ?? 0, -90, 1000);
        g.setAdjust(hp, atk, '灯灵调整');
        return { ok: true, text: `难度调整：之后的敌人生命 ${hp >= 0 ? '+' : ''}${hp}%、效果 ${atk >= 0 ? '+' : ''}${atk}%` };
      }
      case 'card': {
        const made = makeGmCard(g, op.card ?? {});
        if (!made) return { ok: false, text: '定制伙伴失败：设计不完整（至少要有一个效果）' };
        const star = clamp(op.star ?? 1, 1, 3) as Star;
        if (!g.acquire(made.def.id, star)) { delete EXTRA_DEFS[made.def.id]; return { ok: false, text: '定制伙伴失败：阵上和仓库都满了，先卖掉或腾出位置' }; }
        s.gmDefs = [...(s.gmDefs ?? []), made.def];
        gift(g, '定制伙伴 ' + made.def.name);
        return { ok: true, text: `获得定制伙伴「${made.def.name}」${star > 1 ? `（${['', '', '精良', '史诗'][star]}）` : ''}${made.scaled < 0.98 ? `（太强了，数值按标准压到原来的 ${Math.round(made.scaled * 100)}%）` : ''}` };
      }
      case 'item': {
        if ((s.items?.length ?? 0) >= BAG_SIZE) return { ok: false, text: `制作道具失败：背包满了（最多 ${BAG_SIZE} 个）` };
        const f = op.item?.fx ?? {};
        const fx: GmItemFx = {};
        if (f.gold) fx.gold = clamp(f.gold, 0, BIG);
        if (f.maxHp) fx.maxHp = clamp(f.maxHp, 0, BIG);
        if (f.shield) fx.shield = clamp(f.shield, 0, BIG);
        if (f.enemyBurn) fx.enemyBurn = clamp(f.enemyBurn, 0, 9999);
        if (f.enemyPoison) fx.enemyPoison = clamp(f.enemyPoison, 0, 9999);
        if (f.boostPct) fx.boostPct = clamp(f.boostPct, 1, 10000);
        if (f.exp) fx.exp = clamp(f.exp, 0, 9999);
        if (f.refresh) fx.refresh = clamp(f.refresh, 0, 99);
        if (f.lives) fx.lives = clamp(f.lives, 0, 99);
        for (const k of Object.keys(fx) as (keyof GmItemFx)[]) if (!fx[k]) delete fx[k];
        if (!Object.keys(fx).length) return { ok: false, text: '制作道具失败：没有可用的效果' };
        const id = `gm_${(s.foeSeed ?? 0).toString(36)}_i${(s.gmItems?.length ?? 0) + 1}` as ItemId;
        const name = String(op.item?.name ?? '灯灵锦囊').slice(0, 10);
        const auto = [fx.boostPct && `选一个伙伴，主效果永久 +${fx.boostPct}%`, fx.gold && `金币 +${fx.gold}`, fx.maxHp && `最大生命永久 +${fx.maxHp}`, fx.shield && `下一场开局护甲 ${fx.shield}`, fx.enemyBurn && `下一场敌人开局燃烧 ${fx.enemyBurn}`, fx.enemyPoison && `下一场敌人开局剧毒 ${fx.enemyPoison}`, fx.exp && `经验 +${fx.exp}`, fx.refresh && `商店免费刷新 ${fx.refresh} 次（商店里用）`, fx.lives && '信心 +1'].filter(Boolean).join('；');
        const def: GmItemDef = { id, name, icon: 'magic-lamp', emoji: String(op.item?.icon ?? '🏮').slice(0, 4), price: 4, where: fx.refresh ? 'shop' : 'any', target: fx.boostPct ? 'unit' : undefined, desc: `${op.item?.desc ? String(op.item.desc).slice(0, 40) + '。' : ''}${auto}`, fx };
        GM_ITEMS[id] = def;
        s.gmItems = [...(s.gmItems ?? []), def];
        s.items = [...(s.items ?? []), id];
        gift(g, '制作道具 ' + name);
        return { ok: true, text: `获得道具「${name}」：${auto}（放进背包了）` };
      }
      case 'upgrade': {
        const f = find(op.unit);
        if (!f) return { ok: false, text: `提升品质失败：找不到 #${op.unit}` };
        const u = f.unit, name = partnerDef(u.defId).name;
        if (g.isTower) {
          if ((u.qual ?? 0) >= 3) return { ok: false, text: `${name}已经是传说品质了` };
          const q = ((u.qual ?? 0) + 1) as Quality;
          u.qual = q;
          u.affixes = rollAffixes(g.rng, q);
          gift(g, '提升品质 ' + name);
          return { ok: true, text: `${name}升为${QUALITY_NAME[u.qual]}品质（词条重新随机）` };
        }
        if (u.star >= 3) return { ok: false, text: `${name}已经是史诗了` };
        u.star = (u.star + 1) as Star;
        gift(g, '升星 ' + name);
        return { ok: true, text: `${name}升为${['', '普通', '精良', '史诗'][u.star]}` };
      }
      case 'give': {
        const d = PARTNER_MAP[op.partner];
        if (!d || d.token) return { ok: false, text: `没有叫 ${op.partner} 的伙伴` };
        const star = clamp(op.star ?? 1, 1, 3) as Star;
        if (!g.acquire(d.id, star)) return { ok: false, text: '送伙伴失败：阵上和仓库都满了' };
        gift(g, '赠送伙伴 ' + d.name);
        return { ok: true, text: `获得伙伴「${d.name}」${star > 1 ? `（${['', '', '精良', '史诗'][star]}）` : ''}` };
      }
      case 'relic': {
        const r = RELIC_MAP[op.id];
        if (!r) return { ok: false, text: `没有这个秘宝：${op.id}` };
        let res = g.addRelic(r.id);
        // 作弊器：秘宝栏满了也硬塞进去
        if (res === 'full') { s.relics.push(r.id); res = 'ok'; }
        if (res === 'max') return { ok: false, text: `${r.name}已经满级` };
        gift(g, '赠送秘宝 ' + r.name);
        return { ok: true, text: res === 'up' ? `${r.name}升了一级` : `获得秘宝「${r.name}」` };
      }
      case 'gold': {
        const n = clamp(op.amount, -BIG, BIG);
        if (!n) return { ok: false, text: '没有金币' };
        s.gold = Math.max(0, s.gold + n);
        gift(g, `金币 ${n}`);
        return { ok: true, text: `金币 ${n > 0 ? '+' : ''}${n}` };
      }
      case 'hero': {
        const out: string[] = [];
        if (op.maxHp) { const n = clamp(op.maxHp, -BIG, BIG); s.bonusHp = (s.bonusHp ?? 0) + n; out.push(`最大生命 ${n > 0 ? '+' : ''}${n}`); }
        if (op.confidence) { const n = clamp(op.confidence, -99, 99); s.confidence = Math.max(1, s.confidence + n); out.push(`信心 ${n > 0 ? '+' : ''}${n}`); }
        if (op.exp) { const n = clamp(op.exp, 0, 9999); const up = g.gainExp(n); out.push(`经验 +${n}${up ? `（升了 ${up} 级）` : ''}`); }
        if (op.cells) { const n = clamp(op.cells, 0, 15); s.pendingUnlocks += n; out.push(`可以再解锁 ${n} 个格子`); }
        if (op.stones) { const n = clamp(op.stones, 0, 99); s.stones = (s.stones ?? 0) + n; out.push(`升华石 +${n}`); }
        if (op.lanterns) { const n = clamp(op.lanterns, 0, 99); s.lanterns = (s.lanterns ?? 0) + n; out.push(`引魂灯 +${n}`); }
        if (op.freeUps) { const n = clamp(op.freeUps, 0, 99); s.freeUps = (s.freeUps ?? 0) + n; out.push(`免费升级 +${n} 次`); }
        if (!out.length) return { ok: false, text: '没有要改的主角数值' };
        gift(g, '主角 ' + out.join('、'));
        return { ok: true, text: out.join('；') };
      }
      case 'shard': {
        const d = LEGENDS.find((x) => x.id === op.id || x.name === op.id);
        if (!d) return { ok: false, text: `没有叫「${op.id}」的传说` };
        const n = clamp(op.n ?? 1, -99, 99) || 1;
        g.gainShard(d.id, n);
        gift(g, `「${d.name}」碎片 ${n > 0 ? '+' : ''}${n}`);
        return { ok: true, text: `「${d.name}」传说碎片 ${n > 0 ? '+' : ''}${n}（现有 ${s.shards?.[d.id] ?? 0} / ${CONFIG.shard.need}，去工坊合成）` };
      }
      case 'gear': {
        // 灯灵定制器物：任何模式都能用（故事 / 经典也行），可以直接装到伙伴身上，不受器物槽限制
        const base = (typeof op.base === 'string' && op.base in GEAR_BASES ? op.base : 'might') as GearBaseId;
        const affixes = (Array.isArray(op.affixes) ? op.affixes : []).filter((a) => a && typeof a.k === 'string' && a.k in AFFIX_CFG).slice(0, 4)
          .map((a) => ({ k: a.k as AffixKind, v: clamp(a.v, 1, a.k === 'vigor' || a.k === 'guard' || a.k === 'critDmg' ? 999 : 200) }));
        const n = (s.gm?.gifts ?? 0) + 1;
        const gear: Gear = { id: `gmg_${Date.now().toString(36)}_${n}`, base, q: clamp(op.q ?? 2, 0, 3) as Quality, lv: clamp(op.lv ?? 0, 0, 5), affixes, ...(op.name ? { name: String(op.name).slice(0, 10) } : {}) };
        const u = op.unit !== undefined ? find(op.unit)?.unit : undefined;
        if (op.unit !== undefined && !u) return { ok: false, text: `做器物失败：找不到 #${op.unit}` };
        if (u) (u.gear ??= []).push(gear);
        else (s.gearBag ??= []).push(gear);
        gift(g, '器物 ' + gearName(gear));
        return { ok: true, text: `做好器物「${gearName(gear)}」${u ? `，装在了 ${partnerDef(u.defId).name} 身上` : '，放进了器物背包'}` };
      }
      case 'enchant': {
        const kind = (typeof op.kind === 'string' && op.kind in ENCHANT_BASE ? op.kind : Object.keys(ENCHANT_BASE)[0]) as EnchantKind;
        g.s.pendingEnchant = kind;
        g.s.pendingEnchantLv = clamp(op.lv ?? 3, 1, 3) as 1 | 2 | 3;
        gift(g, '附魔 ' + ENCHANT_BASE[kind].name);
        return { ok: true, text: `准备好附魔「${ENCHANT_BASE[kind].name}」，点一个伙伴施加` };
      }
      case 'star': {
        const u = find(op.unit)?.unit;
        if (!u) return { ok: false, text: `改品质失败：找不到 #${op.unit}` };
        if (g.isTower) return { ok: false, text: '高塔里用 upgrade 提升品质' };
        u.star = clamp(op.star, 1, 3) as Star;
        gift(g, `${partnerDef(u.defId).name} 改为 ${['', '普通', '精良', '史诗'][u.star]}`);
        return { ok: true, text: `${partnerDef(u.defId).name} 现在是${['', '普通', '精良', '史诗'][u.star]}` };
      }
      case 'trait': {
        const units = op.unit === 'all' ? [...s.board, ...s.bench] : [find(op.unit)?.unit].filter((u): u is NonNullable<typeof u> => !!u);
        if (!units.length) return { ok: false, text: `加特性失败：找不到 #${op.unit}` };
        const add: string[] = [];
        for (const k of TRAIT_KEYS) {
          const v = clamp((op as unknown as Record<string, unknown>)[k], 0, k === 'critDmg' ? 500 : 100);
          if (!v) continue;
          for (const u of units) { u.tr ??= {}; u.tr[k] = Math.min(k === 'critDmg' ? 500 : 100, (u.tr[k] ?? 0) + v); }
          add.push(`${TRAIT_NAME[k]} +${v}${k === 'grievous' || k === 'lifesteal' || k.startsWith('res') || k === 'controlResist' || k.startsWith('crit') ? '%' : ''}`);
        }
        if (!add.length) return { ok: false, text: '没有要加的特性' };
        gift(g, `特性 ${add.join('、')}`);
        return { ok: true, text: `${op.unit === 'all' ? `全部 ${units.length} 个伙伴` : partnerDef(units[0].defId).name}：${add.join('、')}` };
      }
      case 'skill': {
        const d = SKILL_MAP[op.id];
        if (!d || d.hero) return { ok: false, text: `没有这个技能：${op.id}` };
        const list = d.kind === 'active' ? (s.learnA ??= []) : (s.learnP ??= []);
        if (list.includes(d.id)) return { ok: false, text: `已经学会「${d.name}」了` };
        // 作弊器：栏位满了也直接学会（不挤掉原来的）
        list.push(d.id);
        gift(g, '技能 ' + d.name);
        return { ok: true, text: `学会${d.kind === 'active' ? '主动' : '被动'}技能「${d.name}」` };
      }
      case 'boost': {
        const pct = clamp(op.pct, 1, 10000);
        const units = op.unit === 'all' ? [...s.board, ...s.bench] : [find(op.unit)?.unit].filter((u): u is NonNullable<typeof u> => !!u);
        if (!units.length) return { ok: false, text: `增强失败：找不到 #${op.unit}` };
        for (const u of units) boostUnit(u, pct);
        gift(g, `增强 ${units.length} 个伙伴 +${pct}%`);
        return { ok: true, text: op.unit === 'all' ? `全部 ${units.length} 个伙伴数值永久 +${pct}%` : `${partnerDef(units[0].defId).name}数值永久 +${pct}%` };
      }
    }
  } catch (e) {
    return { ok: false, text: '执行失败：' + (e instanceof Error ? e.message : String(e)) };
  }
  return { ok: false, text: '看不懂的指令' };
}
