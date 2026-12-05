// 模组：玩家自己新增 / 修改的伙伴和秘宝，保存在本机，启动时套用（数值调整之前）
import { LEGENDS, PARTNERS, PARTNER_MAP, SHOP_PARTNERS } from '../data/partners';
import { RELICS, RELIC_MAP } from '../data/relics';
import { IMAGES } from '../data/images';
import type { PartnerDef, RelicDef } from './types';

export interface ModPack {
  v: 1;
  /** 新伙伴（id 以 mod_ 开头）或对已有伙伴的整卡替换（id 相同） */
  partners: PartnerDef[];
  relics: RelicDef[];
  /** 伙伴 / 秘宝 id → 图片（data URL） */
  images: Record<string, string>;
  /** 自制卡的声音：伙伴 id → 点开 / 上场时播放的音频（data URL） */
  sounds?: Record<string, CardSounds>;
}
export interface CardSounds { open?: string; deploy?: string }

/** 当前生效的自制卡声音 */
export const MOD_SOUNDS: Record<string, CardSounds> = {};
const okSound = (v: unknown) => typeof v === 'string' && v.startsWith('data:audio/') && v.length < 400_000;

export const emptyMod = (): ModPack => ({ v: 1, partners: [], relics: [], images: {} });
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** 内置的原始数据（修改过的卡可以恢复） */
const ORIG_PARTNERS = new Map(PARTNERS.map((p) => [p.id, clone(p)]));
const ORIG_RELICS = new Map(RELICS.map((r) => [r.id, clone(r)]));
export const originalPartner = (id: string) => ORIG_PARTNERS.get(id);
export const originalRelic = (id: string) => ORIG_RELICS.get(id);
export const isBuiltin = (id: string) => ORIG_PARTNERS.has(id) || ORIG_RELICS.has(id);

const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

/** 自制卡可选边框：[id, 名字] */
export const CARD_FRAMES: [string, string][] = [['gold', '鎏金'], ['jade', '翡翠'], ['flame', '烈焰'], ['frost', '霜晶'], ['shadow', '暗影'], ['rainbow', '虹光'], ['blossom', '桃花'], ['abyss', '深渊']];

/** 检查并修正一张伙伴卡，防止坏数据弄崩游戏 */
export function sanitizePartner(p: PartnerDef): PartnerDef | null {
  if (!p || typeof p.id !== 'string' || !p.id || typeof p.name !== 'string') return null;
  const races = ['beast', 'dragon', 'mech', 'plant', 'spirit', 'neutral'];
  const kinds = ['attack', 'poison', 'burn', 'heal', 'shield', 'regen', 'haste', 'slow', 'freeze', 'detonate', 'shieldBash', 'maxhp', 'rend'];
  const q = clone(p);
  q.name = q.name.slice(0, 12);
  if (!races.includes(q.race)) q.race = 'neutral';
  if (!['s', 'm', 'l'].includes(q.size)) q.size = 's';
  if (!['h', 'v'].includes(q.orient)) q.orient = 'h';
  q.tier = num(q.tier, 1, 3, 1) as 1 | 2 | 3;
  q.icon = String(q.icon ?? '✨').slice(0, 4);
  q.art = String(q.art ?? '');
  q.actions = (Array.isArray(q.actions) ? q.actions : []).filter((a) => kinds.includes(a?.kind)).slice(0, 4).map((a) => ({ ...a, value: num(a.value, 0, 999, 1), hits: a.hits ? num(a.hits, 1, 10, 1) : undefined }));
  if (q.cd !== undefined && q.cd !== null) q.cd = num(q.cd, 0.5, 30, 5);
  else delete q.cd;
  if (q.price !== undefined) q.price = num(q.price, 1, 30, 5);
  if (q.crit !== undefined) q.crit = num(q.crit, 0, 100, 0);
  for (const k of ['critDmg', 'grievous', 'lifesteal', 'resPoison', 'resBurn', 'controlResist'] as const) if (q[k] !== undefined) (q as unknown as Record<string, number>)[k] = num(q[k], 0, k === 'critDmg' ? 500 : 100, 0);
  if (q.durability !== undefined) q.durability = num(q.durability, 1, 50, 5);
  if (q.flavor) q.flavor = String(q.flavor).slice(0, 200);
  if (q.line) q.line = String(q.line).slice(0, 30); else delete q.line;
  if (q.frame && !CARD_FRAMES.some((f) => f[0] === q.frame)) delete q.frame;
  if (q.levelUp) q.levelUp = { max: num(q.levelUp.max, 1, 10, 3), pct: num(q.levelUp.pct, 1, 15, 8) };
  if (q.forge && !isBuiltin(q.id)) delete q.forge;
  // 触发效果：只保留认得的字段（AI 设计的伙伴也能安全使用）
  if (q.triggers !== undefined) {
    const ons = ['battleStart', 'allyActivate', 'enemyFrozen', 'selfHasted', 'enemyHealed', 'selfActivate', 'allyDestroyed', 'allyHasted', 'battleWin', 'buy', 'sell', 'starUp', 'arenaWin', 'allyCrit', 'shieldGained', 'enemyActivate'];
    const dirs = ['adjacent', 'left', 'right', 'up', 'down', 'row', 'col', 'other'];
    const stats = [...kinds, 'crit', 'critDmg', 'cdPct'];
    const targets = ['self', 'adjacent', 'up-down', 'left-right', 'row', 'col', 'allAllies', 'kindAllies', 'raceAllies'];
    q.triggers = (Array.isArray(q.triggers) ? q.triggers : []).filter((t) => t && ons.includes(t.on)).slice(0, 3).map((t) => {
      const out: NonNullable<PartnerDef['triggers']>[number] = { on: t.on };
      if (t.from && dirs.includes(t.from)) out.from = t.from;
      if (t.fromGroup === 'damage' || t.fromGroup === 'support') out.fromGroup = t.fromGroup;
      if (t.fromKind && kinds.includes(t.fromKind)) out.fromKind = t.fromKind;
      if (t.fromRace && races.includes(t.fromRace)) out.fromRace = t.fromRace;
      if (Array.isArray(t.actions)) out.actions = t.actions.filter((a) => kinds.includes(a?.kind)).slice(0, 3).map((a) => ({ kind: a.kind, value: num(a.value, 0, 999, 1), ...(a.hits ? { hits: num(a.hits, 1, 10, 1) } : {}), ...(a.sel ? { sel: a.sel } : {}), ...(a.count ? { count: num(a.count, 1, 10, 1) } : {}) }));
      if (Array.isArray(t.buffs)) out.buffs = t.buffs.filter((b) => b && stats.includes(b.stat) && targets.includes(b.target)).slice(0, 3).map((b) => ({ stat: b.stat, amount: num(b.amount, -100, 300, 1), target: b.target, ...(b.permanent ? { permanent: true } : {}) }));
      if (t.nth) out.nth = num(t.nth, 2, 10, 2);
      if (t.recast) out.recast = true;
      if (t.cond && ['solo', 'large', 'pure', 'low'].includes(t.cond)) out.cond = t.cond;
      if (t.gold) out.gold = num(t.gold, 0, 5, 0);
      return out;
    }).filter((t) => t.actions?.length || t.buffs?.length || t.recast || t.gold);
    if (!q.triggers.length) delete q.triggers;
  }
  if (!q.actions.length && !q.triggers?.length) return null;
  return q;
}

export function sanitizeRelic(r: RelicDef): RelicDef | null {
  if (!r || typeof r.id !== 'string' || !r.id || typeof r.name !== 'string') return null;
  const q = clone(r);
  q.name = q.name.slice(0, 12);
  q.tier = num(q.tier, 1, 3, 1) as 1 | 2 | 3;
  q.icon = String(q.icon ?? '💎').slice(0, 4);
  q.art = String(q.art ?? '');
  q.desc = String(q.desc ?? '').slice(0, 120);
  const fx: Record<string, number> = {};
  for (const [k, v] of Object.entries(q.effect ?? {})) if (Number.isFinite(Number(v))) fx[k] = num(v, -100, 999, 0);
  q.effect = fx;
  return q;
}

/** 套用模组：先恢复内置数据，再加上 / 覆盖模组内容 */
export function applyMods(m: ModPack | null | undefined) {
  // 恢复：去掉上次加的新卡，把被改的卡复原
  for (let i = PARTNERS.length - 1; i >= 0; i--) if (!ORIG_PARTNERS.has(PARTNERS[i].id)) PARTNERS.splice(i, 1);
  for (let i = RELICS.length - 1; i >= 0; i--) if (!ORIG_RELICS.has(RELICS[i].id)) RELICS.splice(i, 1);
  for (const p of PARTNERS) replaceObj(p, clone(ORIG_PARTNERS.get(p.id)!));
  for (const r of RELICS) replaceObj(r, clone(ORIG_RELICS.get(r.id)!));
  // 传说伙伴不在 PARTNERS 里，别当成模组卡删掉（否则神秘商人一出现就报“未知伙伴”，整个界面卡住）
  const legend = new Set(LEGENDS.map((p) => p.id));
  for (const k of Object.keys(PARTNER_MAP)) if (!ORIG_PARTNERS.has(k) && !legend.has(k)) delete PARTNER_MAP[k];
  for (const k of Object.keys(RELIC_MAP)) if (!ORIG_RELICS.has(k)) delete RELIC_MAP[k];
  for (const k of Object.keys(modImages)) {
    if (modImages[k] === undefined) delete IMAGES[k];
    else IMAGES[k] = modImages[k]!;
    delete modImages[k];
  }
  if (!m) return syncShop();
  for (const raw of m.partners ?? []) {
    const p = sanitizePartner(raw);
    if (!p) continue;
    const cur = PARTNER_MAP[p.id];
    if (cur) replaceObj(cur, p);
    else {
      PARTNERS.push(p);
      PARTNER_MAP[p.id] = p;
    }
  }
  for (const raw of m.relics ?? []) {
    const r = sanitizeRelic(raw);
    if (!r) continue;
    const cur = RELIC_MAP[r.id];
    if (cur) replaceObj(cur, r);
    else {
      RELICS.push(r);
      RELIC_MAP[r.id] = r;
    }
  }
  for (const [k, v] of Object.entries(m.images ?? {})) {
    if (typeof v !== 'string' || !(v.startsWith('data:image/') || /^art\/[a-z0-9_]+\.webp$/.test(v))) continue; // 自己上传的图片，或游戏自带图片（AI 复用素材）
    if (!(k in modImages)) modImages[k] = IMAGES[k];
    IMAGES[k] = v;
  }
  for (const k of Object.keys(MOD_SOUNDS)) delete MOD_SOUNDS[k];
  for (const [k, v] of Object.entries(m.sounds ?? {})) {
    if (!v || typeof v !== 'object') continue;
    const o: CardSounds = {};
    if (okSound(v.open)) o.open = v.open;
    if (okSound(v.deploy)) o.deploy = v.deploy;
    if (o.open || o.deploy) MOD_SOUNDS[k] = o;
  }
  syncShop();
}

/** 被模组替换前的图片（恢复用） */
const modImages: Record<string, string | undefined> = {};

function replaceObj(target: object, src: object) {
  for (const k of Object.keys(target)) delete (target as Record<string, unknown>)[k];
  Object.assign(target, src);
}

function syncShop() {
  SHOP_PARTNERS.length = 0;
  SHOP_PARTNERS.push(...PARTNERS.filter((p) => !p.token && !p.retired));
}

// ───────── 分享码 ─────────
const PREFIX = 'HDQXMOD1:';
export function encodeMod(m: ModPack): string {
  const bytes = new TextEncoder().encode(JSON.stringify(m));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return PREFIX + btoa(bin);
}
export function decodeMod(text: string): ModPack | null {
  try {
    const t = text.trim();
    const json = t.startsWith(PREFIX) ? new TextDecoder().decode(Uint8Array.from(atob(t.slice(PREFIX.length).replace(/\s+/g, '')), (c) => c.charCodeAt(0))) : t;
    const m = JSON.parse(json) as Partial<ModPack>;
    if (!m || typeof m !== 'object') return null;
    return { v: 1, partners: Array.isArray(m.partners) ? m.partners : [], relics: Array.isArray(m.relics) ? m.relics : [], images: m.images && typeof m.images === 'object' ? m.images : {}, ...(m.sounds && typeof m.sounds === 'object' ? { sounds: m.sounds } : {}) };
  } catch {
    return null;
  }
}
