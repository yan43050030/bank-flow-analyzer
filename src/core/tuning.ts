// 数值调整：玩家自己改经济 / 难度 / 附魔 / 伙伴数值，保存在本机，启动时套用
import { CONFIG, DEFAULT_CONFIG, applyConfig, type GameConfig } from './config';
import { ENCHANT_CFG } from './enchant';
import { PARTNERS } from '../data/partners';

export interface PartnerTune {
  cd?: number;
  /** 按 actions 顺序的数值 */
  values?: number[];
  durability?: number;
  crit?: number;
}

export interface Tuning {
  config?: Record<string, unknown>;
  enchant?: Record<string, unknown>;
  partners?: Record<string, PartnerTune>;
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const PRISTINE_ENCHANT = clone(ENCHANT_CFG);
const snapPartners = () => new Map(PARTNERS.map((p) => [p.id, { cd: p.cd, values: p.actions.map((a) => a.value), durability: p.durability, crit: p.crit }]));
let PRISTINE_PARTNERS = snapPartners();
/** 套用模组后调用：以模组后的数值作为"默认值" */
export function refreshTuneBase() {
  PRISTINE_PARTNERS = snapPartners();
}

export const DEFAULTS = { config: DEFAULT_CONFIG, enchant: PRISTINE_ENCHANT };

function deepAssign(target: Record<string, unknown>, src: Record<string, unknown>) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') deepAssign(target[k] as Record<string, unknown>, v as Record<string, unknown>);
    else if (k in target) target[k] = clone(v);
  }
}

/** 先恢复全部默认值，再套用调整 */
export function applyTuning(t: Tuning | null | undefined) {
  applyConfig((t?.config ?? null) as Partial<GameConfig> | null);
  for (const k of Object.keys(ENCHANT_CFG)) (ENCHANT_CFG as Record<string, unknown>)[k] = clone((PRISTINE_ENCHANT as Record<string, unknown>)[k]);
  if (t?.enchant) deepAssign(ENCHANT_CFG as unknown as Record<string, unknown>, t.enchant);
  for (const p of PARTNERS) {
    const base = PRISTINE_PARTNERS.get(p.id);
    if (!base) continue;
    const o = t?.partners?.[p.id];
    p.cd = o?.cd ?? base.cd;
    p.actions.forEach((a, i) => (a.value = o?.values?.[i] ?? base.values[i]));
    p.durability = o?.durability ?? base.durability;
    p.crit = o?.crit ?? base.crit;
  }
}

/** 读取路径上的值，例如 'config.reward.wildGold' */
export function getPath(path: string): unknown {
  const [root, ...rest] = path.split('.');
  let cur: unknown = root === 'config' ? CONFIG : root === 'enchant' ? ENCHANT_CFG : undefined;
  for (const k of rest) cur = (cur as Record<string, unknown>)?.[k];
  return cur;
}

export function defaultPath(path: string): unknown {
  const [root, ...rest] = path.split('.');
  let cur: unknown = root === 'config' ? DEFAULT_CONFIG : root === 'enchant' ? PRISTINE_ENCHANT : undefined;
  for (const k of rest) cur = (cur as Record<string, unknown>)?.[k];
  return cur;
}

/** 修改一个数值：直接改运行中的配置，再把整份配置存进调整对象 */
export function setPath(t: Tuning, path: string, value: number) {
  const [root, ...rest] = path.split('.');
  let cur = (root === 'config' ? CONFIG : ENCHANT_CFG) as unknown as Record<string, unknown>;
  for (let i = 0; i < rest.length - 1; i++) cur = cur[rest[i]] as Record<string, unknown>;
  cur[rest[rest.length - 1]] = value;
  if (root === 'config') t.config = clone(CONFIG) as unknown as Record<string, unknown>;
  else t.enchant = clone(ENCHANT_CFG) as unknown as Record<string, unknown>;
}

export function partnerBase(id: string) {
  return PRISTINE_PARTNERS.get(id);
}

/** 列出一个对象里所有数字叶子的路径 */
export function numericLeaves(obj: unknown, prefix: string): string[] {
  const out: string[] = [];
  const walk = (o: unknown, p: string) => {
    if (typeof o === 'number') out.push(p);
    else if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${p}.${i}`));
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v !== 'string') walk(v, `${p}.${k}`);
  };
  walk(obj, prefix);
  return out;
}
