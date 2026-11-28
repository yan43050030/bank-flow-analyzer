import type { Placed, Unit } from '../core/types';
import { partnerDef } from '../data/partners';
import { RELIC_MAP } from '../data/relics';
import { COLS, ROWS, cellKey, defSpan } from '../core/grid';
import { mainKind } from '../core/stats';
import { ENCHANTS } from '../core/run';
import { KIND_CLASS, describe, sizeLabel, typeLabel } from './describe';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const stars = (n: number) => '★'.repeat(n);

/** 棋子方块（编队 / 战斗共用） */
export function tileHTML(u: Unit, opts: { selected?: boolean; battle?: boolean; side?: number } = {}) {
  const def = partnerDef(u.defId);
  const k = KIND_CLASS[mainKind(def)];
  const d = describe(def, u.star);
  const p = u as Placed;
  const { w, h } = defSpan(def);
  const pos = p.r !== undefined ? `grid-row:${p.r + 1}/span ${h};grid-column:${p.c + 1}/span ${w};` : '';
  return `<div class="tile ${k} sz-${def.size} or-${def.orient} t${def.tier}${opts.selected ? ' sel' : ''}" data-uid="${u.uid}" data-side="${opts.side ?? 0}" style="${pos}">
    <span class="t-icon">${def.icon}</span>
    <span class="t-name">${esc(def.name)}</span>
    ${u.star > 1 ? `<span class="t-star">${stars(u.star)}</span>` : ''}
    ${u.enchant ? `<span class="t-ench" title="${ENCHANTS[u.enchant].name}">${ENCHANTS[u.enchant].icon}</span>` : ''}
    <span class="t-cd">${d.cd !== undefined ? d.cd + 's' : def.triggers?.some((t) => t.actions?.length) ? '触发' : '被动'}</span>
    ${opts.battle ? '<i class="cdbar"></i><i class="frost"></i>' : ''}
  </div>`;
}

/** 3×5 格子 */
export function gridHTML(board: Placed[], unlocked: Set<number>, opts: { selected?: number; battle?: boolean; side?: number; hints?: Set<number>; id?: string } = {}) {
  let cells = '';
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const k = cellKey(r, c);
      const cls = unlocked.has(k) ? (opts.hints?.has(k) ? 'cell open hint' : 'cell open') : 'cell lock';
      cells += `<div class="${cls}" data-r="${r}" data-c="${c}" style="grid-row:${r + 1};grid-column:${c + 1}"></div>`;
    }
  const tiles = board.map((u) => tileHTML(u, { selected: opts.selected === u.uid, battle: opts.battle, side: opts.side })).join('');
  return `<div class="grid${opts.battle ? ' in-battle' : ''}" ${opts.id ? `id="${opts.id}"` : ''}>${cells}${tiles}</div>`;
}

export function shapeHTML(def: ReturnType<typeof partnerDef>) {
  const { w, h } = defSpan(def);
  return `<span class="shape" style="grid-template-columns:repeat(${w},8px);grid-template-rows:repeat(${h},8px)">${'<i></i>'.repeat(w * h)}</span>`;
}

/** 伙伴卡（商店 / 奖励 / 详情） */
export function partnerCardHTML(defId: string, star: 1 | 2 | 3 = 1, extra = '') {
  const def = partnerDef(defId);
  const d = describe(def, star);
  const k = KIND_CLASS[mainKind(def)];
  return `<div class="pcard ${k} t${def.tier}">
    <div class="pc-head"><span class="pc-icon">${def.icon}</span><div><b>${esc(def.name)}</b>${star > 1 ? ` <span class="pc-star">${stars(star)}</span>` : ''}<div class="pc-tags"><span>${sizeLabel(def)}</span>${shapeHTML(def)}<span>${typeLabel(def)}</span>${d.cd !== undefined ? `<span>⏱ ${d.cd}s</span>` : ''}</div></div></div>
    <ul class="pc-lines">${d.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    ${extra}
  </div>`;
}

export function relicCardHTML(id: string, extra = '') {
  const r = RELIC_MAP[id];
  return `<div class="rcard t${r.tier}"><span class="rc-icon">${r.icon}</span><div><b>${esc(r.name)}</b><div class="rc-desc">${esc(r.desc)}</div></div>${extra}</div>`;
}

export function relicSlotsHTML(relics: string[], slots: number, cls = '') {
  let out = '';
  for (let i = 0; i < slots; i++) {
    const id = relics[i];
    out += id ? `<span class="rslot on ${cls}" data-relic="${i}" title="${esc(RELIC_MAP[id].name)}">${RELIC_MAP[id].icon}</span>` : `<span class="rslot ${cls}"></span>`;
  }
  return out;
}
