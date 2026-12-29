import { EVOS } from '../core/evolve';
import { bondsOf } from '../data/bonds';
import type { Placed, Star, Unit } from '../core/types';
import { RACE_INFO, partnerDef } from '../data/partners';
import { RELIC_MAP, relicDescAt } from '../data/relics';
import { COLS, ROWS, cellKey, defSpan } from '../core/grid';
import { isTimeKind, mainKind, scaleAction, scaledCd } from '../core/stats';
import { AFFIX_CFG, QUALITY_COLOR, QUALITY_NAME, unitMaxLv, affixRoll, affixText, unitLevelPct, unitXpNeed, type Affix, type Quality } from '../core/affix';
import { ENCHANT_BASE, enchantDesc, enchantName, enchantQualityPct, enchantSlots, enchantsOf, type Ench } from '../core/enchant';
import { KIND_CLASS, describe, sizeLabel, typeLabel } from './describe';
import { artOrIcon, svgIcon, UI_ICON } from './icons';
import { IMAGES } from '../data/images';
import { liveStatsOf } from '../core/preview';
import { rate, styleOf, TYPE_INFO } from '../core/rating';
import { CARD_RATINGS } from '../data/cardRatings';
const STYLE_NAME: Record<string, string> = { attack: '攻击', burn: '燃烧', poison: '剧毒', regen: '护甲恢复', tempo: '节奏', mixed: '混合' };

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** 关键词上色（像卡牌游戏的描述文字）：先转义，再给关键词和数字加颜色 */
const KW: [RegExp, string][] = [
  [/(暴击率?|暴击伤害)/g, 'kw-crit'],
  [/(剧毒|中毒)/g, 'kw-poison'],
  [/(燃烧|引爆|烈焰)/g, 'kw-burn'],
  [/(护甲|护盾)/g, 'kw-shield'],
  [/(治疗|恢复|生命)/g, 'kw-heal'],
  [/(加速|冷却)/g, 'kw-haste'],
  [/(减速|迟缓)/g, 'kw-slow'],
  [/(冰冻|冻结|寒霜)/g, 'kw-freeze'],
  [/(伤害|攻击)/g, 'kw-dmg'],
  [/(激活时|被激活时|触发|联动|连发|亡语|自毁|孵化|开战时?|永久)/g, 'kw-trig'],
];
/** v2.5 新关键词：带说明（长按 / 悬停可看） */
const KW_TIP: [RegExp, string, string][] = [
  [/(【独行】)/g, 'kw-cond', '独行：我方只有一个伤害伙伴（其余都是辅助）时才生效——集中养一个主力'],
  [/(【有巨物】)/g, 'kw-cond', '有巨物：我方还有其他大型伙伴时才生效'],
  [/(【纯血】)/g, 'kw-cond', '纯血：我方伙伴全是同一种族（中立不算，至少 2 个）时才生效'],
  [/(【背水】)/g, 'kw-cond', '背水：我方主角生命低于一半时才生效'],
  [/(⚡充能)/g, 'kw-charge', '充能：自己的冷却进度立刻前进 N 秒，可能马上再出手'],
  [/(撕裂)/g, 'kw-rend', '撕裂：按敌方主角最大生命的百分比造成伤害，敌人越肥打得越疼（单下最多 10%）'],
];
export function richText(s: string): string {
  let out = esc(s);
  for (const [re, cls] of KW) out = out.replace(re, `<b class="kw ${cls}">$1</b>`);
  // 数字（含 +、%、秒）高亮；跳过标签属性里的内容
  out = out.replace(/(^|[^\w#"=-])([+-]?\d+(?:\.\d+)?%?)(?![^<]*>)/g, '$1<b class="kw-num">$2</b>');
  // 最后再套带说明的关键词（说明文字放在属性里，不能再被上面的高亮拆开）
  for (const [re, cls, tip] of KW_TIP) out = out.replace(re, `<b class="kw ${cls}" title="${tip}">$1</b>`);
  return out;
}

/** 普通模式的品质（内部 star 1/2/3）：普通 / 精良 / 史诗，颜色和爬塔品质一致 */
export const TIER_NAME = ['', '普通', '精良', '史诗'];
export const TIER_COLOR = ['', '#c9b89a', '#5aa8ff', '#c06bff'];
export const stars = (n: number) => `<span class="tier-name" style="color:${TIER_COLOR[n]}">${TIER_NAME[n]}</span>`;
/** 品质名：传说伙伴显示「传说」 */
const starsOf = (defId: string, n: number) => (partnerDef(defId).legend ? '<span class="tier-name legend-name">传说</span>' : stars(n));

/** 伙伴头像（种族底色 + 图标） */
export function artHTML(defId: string, cls = '') {
  const def = partnerDef(defId);
  return `<span class="art r-${def.race} t${def.tier} ${cls}">${artOrIcon(def.id, def.art, '', def.icon)}</span>`;
}

/** 实际数值（算上同阵伙伴、主角、秘宝的加成；战斗中还会实时变化） */
export interface LiveStats {
  cd?: number;
  /** 按 actions 顺序 */
  vals?: number[];
}

/** 卡牌角标：主要能力的图标 + 数字（冷却型的主动效果；没有的话显示触发效果，带闪电标记）。有 live 时显示实际数值 */
export function statChips(def: ReturnType<typeof partnerDef>, star: Star, max = 3, live?: LiveStats): string {
  const own = def.actions.map((a, i) => {
    const base = scaleAction(a, star, 0, def.starMult);
    const now = live?.vals?.[i];
    return { a: now === undefined ? base : { ...base, value: now }, trig: false, i, delta: now === undefined ? 0 : now - base.value };
  });
  const trig = own.length ? [] : (def.triggers ?? []).flatMap((t) => (t.actions ?? []).map((a) => ({ a: scaleAction(a, star, 0, def.starMult), trig: true, i: -1, delta: 0 })));
  const list = [...own, ...trig].slice(0, max);
  const chips = list.map(({ a, trig: tg, i, delta }) => {
    const ic = UI_ICON[('st_' + a.kind) as keyof typeof UI_ICON] ?? UI_ICON.st_attack;
    return `<span class="chip-st k-${a.kind}${tg ? ' trig' : ''}${delta > 0 ? ' up' : delta < 0 ? ' down' : ''}"${i >= 0 ? ` data-i="${i}"` : ''}>${svgIcon(ic, 'cs-ic')}<b>${chipText(a.kind, a.value, a.hits)}</b></span>`;
  });
  if (def.durability) chips.push(`<span class="chip-st k-dur">${svgIcon(UI_ICON.st_dur, 'cs-ic')}<b>${def.durability}</b></span>`);
  return chips.length ? `<span class="t-stats">${chips.join('')}</span>` : '';
}

export const chipText = (kind: string, value: number, hits?: number) =>
  isTimeKind(kind as Parameters<typeof isTimeKind>[0]) ? `${value}s` : kind === 'shieldBash' ? `${value}%` : kind === 'rend' ? `${Math.round(value) / 10}%` : `${value}${hits && hits > 1 ? '×' + hits : ''}`;

/** 冷却宝石（右上角）：冷却型显示秒数（有加成时显示实际冷却，变快为绿色），孵化 / 触发 / 被动显示文字 */
export function cdGem(def: ReturnType<typeof partnerDef>, star: Star, live?: LiveStats): string {
  const base = def.cd !== undefined ? scaledCd(def, star) : undefined;
  const cd = base !== undefined && live?.cd !== undefined ? live.cd : base;
  const txt = cd !== undefined ? String(cd) : def.expire ? '孵' : def.triggers?.some((t) => t.actions?.length) ? '触' : '被';
  const mod = base !== undefined && cd !== undefined && cd !== base ? (cd < base ? ' up' : ' down') : '';
  return `<span class="t-gem${cd === undefined ? ' txt' : ''}${mod}" title="${cd !== undefined ? `冷却 ${cd} 秒${mod ? `（基础 ${base} 秒）` : ''}` : ''}">${txt}</span>`;
}

/** 棋子方块（编队 / 战斗共用） */
export function tileHTML(u: Unit, opts: { selected?: boolean; battle?: boolean; side?: number; live?: LiveStats } = {}) {
  const def = partnerDef(u.defId);
  const k = KIND_CLASS[mainKind(def)];
  const d = describe(def, u.star);
  const p = u as Placed;
  const { w, h } = defSpan(def);
  const pos = p.r !== undefined ? `grid-row:${p.r + 1}/span ${h};grid-column:${p.c + 1}/span ${w};` : '';
  const cdText = d.cd !== undefined ? d.cd + 's' : def.expire ? '孵化' : def.triggers?.some((t) => t.actions?.length) ? '触发' : '被动';
  const es = enchantsOf(u);
  const top = es[0];
  const ench = top ? ` ench ench-${top.k} elv-${top.lv}${es.length > 1 ? ' multi' : ''}` : '';
  const vars = es.map((e, i) => `--ench${i ? i + 1 : ''}:${ENCHANT_BASE[e.k].color};`).join('');
  return `<div class="tile r-${def.race} sz-${def.size} or-${def.orient} t${def.tier} s${u.star}${def.legend ? ' legend' : ''}${def.frame ? ' fr-' + def.frame : ''}${opts.selected ? ' sel' : ''}${ench}${u.qual !== undefined ? ' qual-' + u.qual : u.star > 1 ? ' qual-' + (u.star - 1) : ''}" style="${vars}${pos}" data-uid="${u.uid}" data-def="${def.id}" data-side="${opts.side ?? 0}">
    ${artOrIcon(def.id, def.art, 't-art', def.icon)}<i class="t-frame"></i>
    <span class="t-name">${esc(def.name)}</span>
    ${u.qual === undefined && u.star > 1 ? `<span class="t-qc" title="${def.legend ? '传说' : TIER_NAME[u.star]}"></span>` : ''}
    ${u.qual ? `<span class="t-qc" title="${['', '精良', '史诗', '传说'][u.qual]}"></span>` : ''}
    ${(u.lv ?? 1) > 1 ? `<span class="t-lv2"><small>Lv</small>${u.lv}</span>` : ''}
    ${u.evo ? `<span class="t-evo" title="进化 · ${EVOS[u.evo].name}">${EVOS[u.evo].icon}</span>` : ''}
    ${es.length ? `<span class="t-ench2">${es.map((e) => `<span title="${enchantName(e.k, e.lv)}" class="elv${e.lv}">${ENCHANT_BASE[e.k].icon}</span>`).join('')}</span>` : ''}
    <span class="t-kind ${k}"></span>
    ${cdGem(def, u.star, opts.live)}
    ${statChips(def, u.star, def.size === 's' ? 1 : 2, opts.live)}
    ${opts.battle ? '<i class="cdscan"><b class="cds-dim"></b><b class="cds-line"></b></i><i class="cdtrack"></i><i class="cdbar"></i><i class="frost"></i>' : ''}
  </div>`;
}

/** 3×5 格子 */
export function gridHTML(board: Placed[], unlocked: Set<number>, opts: { selected?: number; battle?: boolean; side?: number; hints?: Set<number>; id?: string; unlockable?: boolean; live?: Map<number, LiveStats> } = {}) {
  let cells = '';
  const lock = svgIcon(UI_ICON.lock, 'lock-ic');
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const k = cellKey(r, c);
      const open = unlocked.has(k);
      const cls = open ? (opts.hints?.has(k) ? 'cell open hint' : 'cell open') : `cell lock${opts.unlockable ? ' unlockable' : ''}`;
      cells += `<div class="${cls}" data-r="${r}" data-c="${c}" style="grid-row:${r + 1};grid-column:${c + 1}">${open || opts.battle ? '' : lock}</div>`;
    }
  const tiles = board.map((u) => tileHTML(u, { selected: opts.selected === u.uid, battle: opts.battle, side: opts.side, live: opts.live?.get(u.uid) })).join('');
  return `<div class="grid${opts.battle ? ' in-battle' : ''}" ${opts.id ? `id="${opts.id}"` : ''}>${cells}${tiles}</div>`;
}

export function shapeHTML(def: ReturnType<typeof partnerDef>, px = 7) {
  const { w, h } = defSpan(def);
  return `<span class="shape" style="grid-template-columns:repeat(${w},${px}px);grid-template-rows:repeat(${h},${px}px)">${'<i></i>'.repeat(w * h)}</span>`;
}

/** 占格徽章：大一点的形状 + "3格"，一眼看出占多少格、横竖 */
export function sizeBadgeHTML(def: ReturnType<typeof partnerDef>) {
  const { w, h } = defSpan(def);
  return `<span class="mc-size sz-${def.size}">${shapeHTML(def, 10)}<b>${w * h}格${w * h > 1 ? (w > h ? '·横' : '·竖') : ''}</b></span>`;
}

function tagsHTML(defId: string, star: Star) {
  const def = partnerDef(defId);
  const d = describe(def, star);
  return `<span class="tag race r-${def.race}">${svgIcon(UI_ICON[def.race], 'tag-ic')}${RACE_INFO[def.race].name}</span><span class="tag">${sizeLabel(def)} ${shapeHTML(def)}</span><span class="tag">${typeLabel(def)}</span>${d.cd !== undefined ? `<span class="tag">⏱ ${d.cd}s</span>` : ''}`;
}

/** 伙伴卡（商店 / 奖励）：点头像看详情 */
export function partnerCardHTML(defId: string, star: Star = 1, extra = '') {
  const def = partnerDef(defId);
  const d = describe(def, star);
  return `<div class="pcard t${def.tier}${def.legend ? ' legend' : ''}">
    <div class="pc-head"><button class="pc-art" data-act="detail" data-def="${defId}" data-star="${star}" aria-label="查看${esc(def.name)}详情">${artHTML(defId)}</button>
    <div class="pc-title"><b>${esc(def.name)}</b>${star > 1 ? ` <span class="pc-star">${starsOf(defId, star)}</span>` : ''}<div class="pc-tags">${tagsHTML(defId, star)}</div></div></div>
    <ul class="pc-lines">${d.lines.map((l) => `<li>${richText(l)}</li>`).join('')}</ul>
    ${extra}
  </div>`;
}

/** 伙伴详情页：大图、背景、各星级属性对比 */
let detailSeq = 0;

/** 伙伴详情（紧凑版：左图右文，星级用标签页切换，不需要滚动） */
/** 伙伴稀有度（商店出现频率 / 价格档），和品质是两回事，用不同的字避免混淆 */
export const RARITY_NAME = ['', '常见', '稀有', '珍稀'];

export function detailHTML(defId: string, star: Star, opts: { enchant?: string; actions?: string; owned?: boolean; qual?: number } = {}) {
  const def = partnerDef(defId);
  const n = ++detailSeq;
  const full = IMAGES[defId + '_full'];
  const radios = ([1, 2, 3] as Star[]).map((s) => `<input type="radio" class="r${s}" name="dts${n}" id="dts${n}-${s}"${s === star ? ' checked' : ''}>`).join('');
  const tabs = ([1, 2, 3] as Star[]).map((s) => `<label for="dts${n}-${s}" class="t${s}">${stars(s)}${s === star && opts.owned ? '<small>当前</small>' : ''}</label>`).join('');
  const panels = ([1, 2, 3] as Star[]).map((s) => {
    const d = describe(def, s);
    return `<div class="p${s}">${d.cd !== undefined ? `<div class="dt-cd">⏱ 冷却 ${d.cd} 秒</div>` : ''}<ul>${d.lines.map((l) => `<li>${richText(l)}</li>`).join('')}</ul>${ratingHTML(defId, s)}</div>`;
  }).join('');
  return `<div class="detail compact">
    <div class="dt-top">
      <div class="dt-pic r-${def.race} t${def.tier}${def.legend ? ' legend' : ''}${def.frame ? ' fr-' + def.frame : ''}${full ? ' full' : ''}">${full ? `<img src="${full}" alt="${esc(def.name)}" draggable="false">` : artHTML(defId, 'big')}</div>
      <div class="dt-info">
        <h2>${esc(def.name)}</h2>
        <div class="pc-star big">${opts.qual !== undefined ? `<span class="tier-name" style="color:${QUALITY_COLOR[opts.qual]}">${QUALITY_NAME[opts.qual]}品质</span>` : `${starsOf(defId, star)}<small class="muted">品质</small>`}</div>
        <div class="pc-tags">${tagsHTML(defId, star)}<span class="tag tier t${def.tier}" title="稀有度：决定商店出现频率和价格，和品质无关">${RARITY_NAME[def.tier]}</span></div>
        <div class="dt-shape">${sizeBadgeHTML(def)}</div>
        ${def.flavor ? `<p class="flavor">“${esc(def.flavor)}”</p>` : ''}
        ${def.line ? `<p class="flavor">💬 ${esc(def.line)}</p>` : ''}
        ${def.levelUp ? `<p class="race-note">📈 成长卡：在阵上每打赢一场升 1 级，每级所有效果 +${def.levelUp.pct}%，最高 ${def.levelUp.max} 级（+${def.levelUp.max * def.levelUp.pct}%）</p>` : ''}
        <p class="race-note">${RACE_INFO[def.race].name}：${RACE_INFO[def.race].desc}</p>
        ${bondsOf(defId).map(({ bond, partner }) => `<p class="bond-note">🔗 羁绊·${esc(bond.name)}：和<b>${esc(partnerDef(partner).name)}</b>相邻时，双方主效果 +20%</p>`).join('')}
      </div>
    </div>
    ${opts.enchant ?? ''}
    ${opts.qual !== undefined ? `<div class="dt-panels solo">${(() => { const d = describe(def, 1); return `${d.cd !== undefined ? `<div class="dt-cd">⏱ 基础冷却 ${d.cd} 秒</div>` : ''}<ul>${d.lines.map((l) => `<li>${richText(l)}</li>`).join('')}</ul>`; })()}</div>
    <p class="muted small">高塔：没有星级，品质就是成长。普通 / 精良 / 史诗 / 传说的所有效果 +0% / +30% / +70% / +130%、冷却更短，词条 0 / 1 / 2 / 3 条（上面是基础数值）。2 张同名同品质合成升一档。右上角的「${RARITY_NAME[def.tier]}」是稀有度，只影响商店出现频率和价格。</p>`
    : def.legend ? `<div class="dt-panels solo">${(() => { const d = describe(def, 3); return `${d.cd !== undefined ? `<div class="dt-cd">⏱ 冷却 ${d.cd} 秒</div>` : ''}<ul>${d.lines.map((l) => `<li>${richText(l)}</li>`).join('')}</ul>`; })()}</div>
    <p class="muted small legend-note">传说伙伴：只有偶尔出现的<b>特殊商人</b>卖，买来就是最高品质，不能合成、不会在商店出现。</p>`
    : `<div class="dt-tabs">${radios}<div class="dt-tabbar">${tabs}</div><div class="dt-panels">${panels}</div></div>
    <p class="muted small">2 个同名普通合成精良；2 个同名精良 + 1 块升华石合成史诗。右上角的「${RARITY_NAME[def.tier]}」是稀有度，只影响商店出现频率和价格，和品质无关。</p>`}
    ${opts.actions ?? ''}
  </div>`;
}

/** 秘宝等级名 */
export const RELIC_TIER_NAME = ['', '普通', '稀有', '传说'];
const relicTag = (t: number) => `<span class="rtag t${t}">${RELIC_TIER_NAME[t]}</span>`;

export function relicArt(id: string, cls = '') {
  const r = RELIC_MAP[id];
  return `<span class="relic-art t${r.tier} ${cls}">${artOrIcon('relic_' + r.id, r.art, '', r.icon)}</span>`;
}

export function relicCardHTML(id: string, extra = '') {
  const r = RELIC_MAP[id];
  return `<div class="rcard t${r.tier}">${relicArt(id)}<div><b>${esc(r.name)}</b> ${relicTag(r.tier)}<div class="rc-desc">${richText(r.desc)}</div></div>${extra}</div>`;
}

export function relicSlotsHTML(relics: string[], slots: number, cls = '', lv: Record<string, number> = {}) {
  let out = '';
  for (let i = 0; i < slots; i++) {
    const id = relics[i];
    const l = lv[id] ?? 1;
    out += id ? `<button class="rslot on t${RELIC_MAP[id].tier} ${cls}${l > 1 ? ' lv' + l : ''}" data-act="relic-info" data-id="${id}" title="${esc(RELIC_MAP[id].name)}">${svgIcon(RELIC_MAP[id].art, '', RELIC_MAP[id].icon)}${l > 1 ? `<i class="rs-lv">${l}</i>` : ''}</button>` : `<span class="rslot ${cls}"></span>`;
  }
  return out;
}

/** 状态小图标（public/art/em_*.webp），代替手机自带的彩色表情 */
export const emIcon = (name: 'lamp' | 'shield' | 'fire' | 'skull' | 'antitox' | 'antifire' | 'antictrl') => `<img class="em" src="art/em_${name}.webp" alt="">`;

/** 主角 / 敌人头像 */
export function avatarHTML(art: string | undefined, fallback: string, cls = '', imageId = '') {
  return `<span class="avatar ${cls}">${artOrIcon(imageId, art, '', fallback)}</span>`;
}

/** 背景图（public/art/bg_*.png 存在时生效） */
/** 同一背景有备选图（bg_xxx1、bg_xxx2…）时，每次启动随机选一张，本次运行内保持不变 */
const bgPick: Record<string, string | undefined> = {};
function pickBg(name: string) {
  if (!(name in bgPick)) {
    const all = ['bg_' + name, ...[1, 2, 3].map((i) => `bg_${name}${i}`)].filter((k) => IMAGES[k]);
    bgPick[name] = all.length ? IMAGES[all[Math.floor(Math.random() * all.length)]] : undefined;
  }
  return bgPick[name];
}

export function bgStyle(name: string) {
  const src = pickBg(name);
  // 用完整地址：CSS 变量里的相对路径会按样式表目录解析，导致找不到图
  return src ? ` style="--bg-img:url('${new URL(src, location.href).href}')" data-bg="1"` : '';
}

/** 强度分（1 = 每秒 1 点伤害）：详情页显示 */
export function ratingHTML(defId: string, star: Star): string {
  const def = partnerDef(defId);
  if (def.token) return '';
  try {
    const r = rate(defId, star);
    const T = TYPE_INFO[r.type];
    const cls = r.verdict === '标准' ? 'ok' : r.verdict === '偏强' ? 'hi' : 'lo';
    const cr = CARD_RATINGS[defId];
    const whole = cr ? `<div class="rt-whole"><b>整局评价：${cr.d >= 0.6 ? '强' : cr.d <= -0.6 ? '弱' : '标准'}</b> <small>带上它、优先凑它的整局，${Math.abs(cr.d) < 0.1 ? '和平均差不多' : `比平均${cr.d >= 0 ? '多' : '少'}拿 ${Math.abs(cr.d).toFixed(1)} 座奖杯`}（困难经典，${cr.n} 局模拟）</small></div>` : '';
    return `${whole}<div class="dt-rate"><b>单卡强度 ${r.score}</b><small>（每秒伤害当量 ${r.raw} × ${STYLE_NAME[styleOf(def)] ?? ''}流派系数 ${r.syn}）</small> <span class="rt-type" title="${esc(T.note)}">${T.icon} ${T.name}</span>${r.peak !== undefined ? ` <span class="rt-peak">${r.type === 'cross' ? '成长后' : '长战斗'} ${r.peak}</span>` : ''}<div class="rt-sub">${r.price} 金 · 每金 ${r.perGold}（目标 ${r.target}）<span class="rt-v ${cls}">${r.verdict}</span></div></div>`;
  } catch {
    return '';
  }
}

/** 紧凑伙伴卡（商店 / 奖励并排显示），点图看详情 */
export function miniCardHTML(defId: string, star: Star = 1, footer = '', owned = 0, aff?: { qual?: number; affixes?: Affix[] }, plain = false) {
  const def = partnerDef(defId);
  const d = describe(def, star);
  // 爬塔：合成提示放在卡片下方的词条行里，不再盖住图片
  const towerMerge = aff && owned > 0 ? `<b class="mc-tmerge">${(aff.qual ?? 0) >= 3 ? '可合成 +2级' : '可合成升品质'}</b>` : '';
  // 普通模式：2 个同品质合成高一档（普通 → 精良 → 史诗）
  const need = 2;
  const ready = owned >= need - 1;
  const merge = aff ? '' : owned > 0 && star < 3 ? `<span class="mc-merge" title="已有同品质的，买下自动合成">${ready ? `⇧合成${TIER_NAME[star + 1]}` : `已有 ${owned}/${need}`}</span>` : '';
  const q = aff?.qual;
  // 爬塔：角标按品质和词条显示实际数值
  const live = aff ? liveStatsOf({ name: '', icon: '', maxHp: 100, effects: [], relicIds: [], board: [{ uid: 1, defId, star, r: 0, c: 0, qual: aff.qual, affixes: aff.affixes }] }).get(1) : undefined;
  return `<div class="mcard t${def.tier} r-${def.race}${def.legend ? ' legend' : ''}${(star < 3 && owned >= 1) || towerMerge ? ' will-merge' : ''}${q !== undefined ? ' qual-' + q : star > 1 ? ' qual-' + (star - 1) : ''}" data-act="detail" data-def="${defId}" data-star="${star}">
    <button class="mc-art" data-act="detail" data-def="${defId}" data-star="${star}" aria-label="查看${esc(def.name)}详情">${artOrIcon(def.id, def.art, '', def.icon)}${plain ? '' : `${sizeBadgeHTML(def)}${cdGem(def, star, live)}${statChips(def, star, 3, live)}${merge}`}</button>
    <b class="mc-name">${esc(def.name)}${star > 1 ? ` <span class="pc-star">${starsOf(defId, star)}</span>` : ''}</b>
    ${plain ? `<span class="mc-stats">${cdGem(def, star, live)}${statChips(def, star, 3, live)}${owned > 0 && star < 3 ? `<i class="mc-mtxt">${ready ? `⇧${TIER_NAME[star + 1]}` : `${owned}/${need}`}</i>` : ''}</span>` : ''}
    <span class="mc-tags">${RACE_INFO[def.race].name} · ${sizeLabel(def)}${d.cd !== undefined ? ` · ${d.cd}s` : ''}</span>
    <span class="mc-text">${richText(d.lines.join('；'))}</span>
    ${footer}
    ${q !== undefined ? `<span class="mc-affix">${towerMerge}<b class="qn">${QUALITY_NAME[q]}</b>${(aff?.affixes ?? []).map((a) => `<i>${esc(AFFIX_CFG[a.k].fmt(a.v))}</i>`).join('') || '<i class="none">无词条</i>'}</span>` : ''}
  </div>`;
}

/** 伙伴身上的词条（爬塔），详情页用 */
export function affixLinesHTML(u: { qual?: number; affixes?: Affix[]; star: number; lv?: number; xp?: number }): string {
  if (u.qual === undefined) return '';
  const q = u.qual as Quality;
  const lv = u.lv ?? 1;
  const lvLine = `<div class="af-lv"><b>Lv${lv}</b><span>所有效果 +${unitLevelPct(lv)}%</span>${lv < unitMaxLv() ? `<i class="af-xp" style="--r:${Math.round(((u.xp ?? 0) / unitXpNeed(lv)) * 100)}%"></i><small>经验 ${u.xp ?? 0}/${unitXpNeed(lv)}</small>` : '<small>满级</small>'}</div>`;
  return `<div class="dt-affix qual-${q}">${lvLine}<b>${QUALITY_NAME[q]}品质</b>${(u.affixes ?? []).map((a) => `<div class="af-line"><span>${esc(affixText(a))}</span><i class="af-roll" style="--r:${Math.round(affixRoll(a, q) * 100)}%"></i></div>`).join('') || '<div class="muted small">没有词条（在词条工坊提升品质可获得）</div>'}</div>`;
}

/** 已拥有秘宝的等级（由界面在渲染前设置），用来在卡片上显示「升级后」的效果 */
let ownedRelicLv: (id: string) => number = () => 0;
export function setOwnedRelicLv(f: (id: string) => number) { ownedRelicLv = f; }

export function miniRelicHTML(id: string, footer = '') {
  const r = RELIC_MAP[id];
  const lv = ownedRelicLv(id);
  const text = lv > 0 && lv < 3
    ? `<span class="mc-up">已有 Lv${lv} → <b>Lv${lv + 1}</b></span>${richText(relicDescAt(r, lv + 1))}`
    : richText(r.desc);
  return `<div class="mcard relic t${r.tier}${lv > 0 ? ' owned' : ''}" data-act="relic-info" data-id="${id}">
    <button class="mc-art" data-act="relic-info" data-id="${id}">${relicArt(id)}</button>
    <b class="mc-name">${esc(r.name)}</b>
    <span class="mc-tags">${RELIC_TIER_NAME[r.tier]}秘宝</span>
    <span class="mc-text">${text}</span>
    ${footer}
  </div>`;
}

export function miniItemHTML(icon: string, name: string, desc: string, footer = '', imageId = '', cls = '', color = '') {
  return `<div class="mcard relic t2 ${cls}"${color ? ` style="--ench:${color}"` : ''} data-act="item-info" data-name="${esc(name)}" data-desc="${esc(desc)}" data-img="${esc(imageId)}" data-icon="${esc(icon)}"><span class="mc-art"><span class="relic-art t2">${artOrIcon(imageId, icon)}</span></span><b class="mc-name">${esc(name)}</b><span class="mc-tags">道具</span><span class="mc-text">${richText(desc)}</span>${footer}</div>`;
}

/** 伙伴身上附魔的说明（详情页 / 战斗查看用） */
export function enchantLinesHTML(u: Parameters<typeof enchantsOf>[0], star: number): string {
  const es: Ench[] = enchantsOf(u);
  const slots = enchantSlots(star);
  void slots; void star;
  if (!es.length) return `<div class="ench-line muted">还没有附魔（每个伙伴 1 个附魔位，新附魔覆盖旧的）</div>`;
  return `<div class="ench-lines"><b>附魔</b>${es.map((e) => `<div class="ench-line" style="--ench:${ENCHANT_BASE[e.k].color}">${ENCHANT_BASE[e.k].icon} ${enchantName(e.k, e.lv)}（品质 ${enchantQualityPct(e)}%）：${enchantDesc(e.k, e.lv, e.q ?? 0.5)}</div>`).join('')}</div>`;
}
