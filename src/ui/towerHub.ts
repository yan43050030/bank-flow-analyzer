// 高塔远征：跨局的成长（星砂、星砂天赋、塔中仓库、伙伴熟练度、营地、轮回、扫荡、试炼）
import type { Gear } from '../core/gear';
import type { RunState } from '../core/run';
import { HERO_MAP } from '../data/relics';
import { CONFIG } from '../core/config';
import { GEAR_BASES, GEAR_MAX_LV, GEAR_QUALITY_NAME, gearLines, gearName, gearRerollCost, gearSalvage, gearUpgradeCost, rollGear } from '../core/gear';
import { QUALITY_COLOR } from '../core/affix';
import { TOWER_TALENTS, BASE_PACK, masteryLevel, MASTERY_PCT } from '../data/towerTalents';
import { TOWER_ZONES, ZONE_SIZE, TOWER_FLOORS } from '../data/towerZones';
import { partnerDef } from '../data/partners';
import { Rng } from '../core/rng';
import { artOrIcon, svgIcon } from './icons';
import { esc } from './components';
import { weeklyTower } from '../data/weekly';

export interface TowerMeta {
  sand: number;
  talents: Record<string, number>;
  /** 塔中仓库：跨局保留的器物 */
  stash: Gear[];
  /** 下次进塔要带的器物 id */
  pack: string[];
  /** 伙伴熟练度经验 */
  mastery: Record<string, number>;
  /** 到过的最高营地（10、20……） */
  camp: number;
  /** 登顶次数 */
  summits: number;
  /** 本次选择：从第几层出发、第几轮 */
  startFloor?: number;
  cycle?: number;
  sweepDay?: string;
  trialDay?: string;
  /** 高塔名人堂：登顶（或打到 30 层以上）的阵容 */
  hall?: HallEntry[];
  /** 营地存档：打倒区首领时的整局快照（层数 → 快照），从营地出发就是从这里继续 */
  camps?: Record<number, RunState>;
  /** 选了每周塔战 */
  weeklyMode?: boolean;
  /** 每周塔战：本周战绩 */
  weeklyRec?: { week: string; best: number; cleared: boolean; tries: number };
  /** 每周塔战排行（自己的 + 朋友发来的分享码） */
  weeklyBoard?: HallEntry[];
}

export const newTowerMeta = (): TowerMeta => ({ sand: 0, talents: {}, stash: [], pack: [], mastery: {}, camp: 0, summits: 0 });
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const packLimit = (tm: TowerMeta) => BASE_PACK + (tm.talents.pack ?? 0);
/** 可以选的出发层：第 1 层，和到过的每个营地的下一层 */
export const startFloors = (tm: TowerMeta) => [1, ...Object.keys(tm.camps ?? {}).map(Number).filter((f) => f < TOWER_FLOORS).sort((a, b) => a - b).map((f) => f + 1)];
/** 营地存档的说明（主角 · 难度） */
export const campLabel = (tm: TowerMeta, floor: number) => {
  const c = tm.camps?.[floor - 1];
  return c ? `${HERO_MAP[c.heroId]?.name ?? ''} · ${CONFIG.difficulty[c.difficulty]?.name ?? ''}` : '';
};

/** 扫荡：每天一次，按到过的营地给星砂和一件器物 */
export function sweep(tm: TowerMeta): { sand: number; gear: Gear } | null {
  if (tm.camp < ZONE_SIZE || tm.sweepDay === todayKey()) return null;
  const rng = new Rng(Date.now() >>> 0);
  const sand = Math.round((10 + tm.camp * 1.5) * (1 + 0.15 * (tm.talents.sand ?? 0)));
  const gear = rollGear(rng, tm.camp, { prefer: TOWER_ZONES[Math.min(5, tm.camp / ZONE_SIZE - 1)].gear });
  tm.sand += sand;
  tm.stash.push(gear);
  tm.sweepDay = todayKey();
  return { sand, gear };
}

export function gearIcon(g: Gear) {
  return `<span class="gear-ic q${g.q}" style="--q:${QUALITY_COLOR[g.q]}">${artOrIcon('equip_' + g.base, GEAR_BASES[g.base].art, '', '◆')}</span>`;
}

export function gearCardHTML(g: Gear, buttons = '', extra = '') {
  return `<div class="gear-card q${g.q}" style="--q:${QUALITY_COLOR[g.q]}">${gearIcon(g)}<div class="gc-body"><b>${esc(gearName(g))}</b> <small class="gc-q">${GEAR_QUALITY_NAME[g.q]}</small>
    <ul>${gearLines(g).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${extra}</div>${buttons ? `<div class="gc-btns">${buttons}</div>` : ''}</div>`;
}

/** 首页选好爬塔后的「高塔营地」面板 */
export function towerSetupHTML(tm: TowerMeta, chip: (k: string, v: string, on: boolean, label: string) => string) {
  const floors = startFloors(tm);
  const sf = floors.includes(tm.startFloor ?? 1) ? tm.startFloor ?? 1 : 1;
  const canSweep = tm.camp >= ZONE_SIZE && tm.sweepDay !== todayKey();
  const wt = weeklyTower();
  const wr = tm.weeklyRec?.week === wt.week ? tm.weeklyRec : undefined;
  const weeklyRow = tm.summits ? `<div class="hs-row"><span>玩法</span>${chip('twmode', 'normal', !tm.weeklyMode, '高塔远征')}${chip('twmode', 'weekly', !!tm.weeklyMode, '每周塔战')}</div>` : '';
  if (tm.summits && tm.weeklyMode) {
    return `${weeklyRow}
    <div class="hs-row"><span></span><small class="muted"><b>本周：${esc(wt.name)}</b>——${esc(wt.desc)}。所有人同一座塔：固定的随机种子、主角「${esc(HERO_MAP[wt.heroId]?.name ?? '')}」、困难难度，<b>不带器物、不用天赋</b>，从第 1 层打到第 ${wt.cap} 层算通关；没有营地，输光信心就结束。${wr ? `<br>本周最好：第 ${wr.best} 层${wr.cleared ? ' 🏆 通关' : ''}（挑战 ${wr.tries} 次）` : ''}</small></div>
    <div class="hs-row"><span></span><button class="btn sm" data-act="tw-hall">本周排行</button></div>`;
  }
  return `${weeklyRow}<div class="hs-row"><span>星砂</span><b class="gold">${tm.sand}</b>
      <button class="btn sm" data-act="tw-talents">星砂天赋</button>
      <button class="btn sm" data-act="tw-stash">塔中仓库 ${tm.stash.length}</button>
      <button class="btn sm" data-act="tw-hall">名人堂 ${(tm.hall ?? []).length}</button>
      ${tm.camp >= ZONE_SIZE ? `<button class="btn sm${canSweep ? ' pri' : ''}" data-act="tw-sweep"${canSweep ? '' : ' disabled'}>${canSweep ? '扫荡' : '今天已扫荡'}</button>` : ''}</div>
    <div class="hs-row"><span>出发</span>${floors.map((f) => chip('twstart', String(f), f === sf, f === 1 ? '第 1 层' : `第 ${f} 层营地`)).join('')}</div>
    ${sf > 1 ? `<div class="hs-row"><span></span><small class="muted">营地存档：${esc(campLabel(tm, sf))}。从营地出发会用当时的队伍、主角和难度继续（上面选的主角和难度不生效），信心回满，器物按这次带的重新装备。</small></div>` : ''}
    ${tm.summits ? `<div class="hs-row"><span>轮回</span>${Array.from({ length: tm.summits + 1 }, (_, i) => chip('twcycle', String(i), (tm.cycle ?? 0) === i, i ? `第 ${i + 1} 轮` : '第 1 轮')).join('')}</div>` : ''}
    <div class="hs-row"><span></span><small class="muted">60 层分 6 个区，每 10 层一个区首领和营地。带进塔 ${tm.pack.filter((id) => tm.stash.some((g) => g.id === id)).length}/${packLimit(tm)} 件器物；${tm.trialDay === todayKey() ? '今天的试炼已完成' : '今天的试炼层还没打（第 3 层起的第一个塔主，奖励翻倍）'}${(tm.cycle ?? 0) ? `；第 ${(tm.cycle ?? 0) + 1} 轮：敌人更强、星砂 ×${1 + 0.5 * (tm.cycle ?? 0)}` : ''}</small></div>`;
}

export function towerTalentsHTML(tm: TowerMeta) {
  return `<h3>星砂天赋</h3><p>现有星砂 <b class="gold">${tm.sand}</b>（每通过一层得星砂，区首领和试炼层更多；只在爬塔生效）</p>
    <ul class="talent-list">${TOWER_TALENTS.map((t) => {
      const lv = tm.talents[t.id] ?? 0;
      const max = lv >= t.cost.length;
      return `<li>${svgIcon(t.icon, 'ui-ic gold')}<span><b>${esc(t.name)}</b> <small>Lv${lv}/${t.cost.length}</small><small>${esc(lv ? t.desc(lv) : '未学习')}${max ? '' : ` → ${esc(t.desc(lv + 1))}`}</small></span>${max ? '<small class="muted">已满</small>' : `<button class="btn sm ${tm.sand >= t.cost[lv] ? 'pri' : ''}" data-act="tw-talent-buy" data-id="${t.id}"${tm.sand >= t.cost[lv] ? '' : ' disabled'}>${t.cost[lv]} 星砂</button>`}</li>`;
    }).join('')}</ul>${masteryHTML(tm)}`;
}

function masteryHTML(tm: TowerMeta) {
  const top = Object.entries(tm.mastery).filter(([id]) => partnerDef(id)).sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (!top.length) return '<p class="muted small">伙伴熟练度：在塔里每通过一层，阵上的伙伴熟练 +1；每级所有效果 +3%（最多 5 级）。</p>';
  return `<h4>伙伴熟练度</h4><p class="muted small">在塔里每通过一层，阵上的伙伴熟练 +1；每级所有效果 +${MASTERY_PCT}%（最多 5 级，只在爬塔生效）。</p>
    <ul class="mastery-list">${top.map(([id, xp]) => `<li><b>${esc(partnerDef(id).name)}</b> Lv${masteryLevel(xp)}<small>${xp} 熟练</small></li>`).join('')}</ul>`;
}

export function towerStashHTML(tm: TowerMeta) {
  const lim = packLimit(tm);
  const packed = tm.pack.filter((id) => tm.stash.some((g) => g.id === id));
  const list = [...tm.stash].sort((a, b) => Number(packed.includes(b.id)) - Number(packed.includes(a.id)) || b.q - a.q || b.lv - a.lv);
  return `<h3>塔中仓库</h3><p class="small">器物跨局保留。勾选「带上」的器物（最多 ${lim} 件）会在下次进塔时放进背包，在塔里点伙伴就能装备。现有星砂 <b class="gold">${tm.sand}</b>。</p>
    ${list.length ? `<div class="gear-list">${list.map((g) => {
      const on = packed.includes(g.id);
      const btns = `<button class="btn sm ${on ? 'pri' : ''}" data-act="tw-pack" data-id="${g.id}">${on ? '已带上' : '带上'}</button>
        ${g.lv < GEAR_MAX_LV ? `<button class="btn sm" data-act="tw-up" data-id="${g.id}"${tm.sand >= gearUpgradeCost(g) ? '' : ' disabled'}>强化 ${gearUpgradeCost(g)}</button>` : ''}
        ${g.affixes.length ? `<button class="btn sm" data-act="tw-reroll" data-id="${g.id}"${tm.sand >= gearRerollCost(g) ? '' : ' disabled'}>洗练 ${gearRerollCost(g)}</button>` : ''}
        <button class="btn sm warn" data-act="tw-salvage" data-id="${g.id}">拆解 +${gearSalvage(g)}</button>`;
      return gearCardHTML(g, btns);
    }).join('')}</div>` : '<p class="muted">还没有器物。在塔里打怪会掉落，精英和塔主掉得更多，区首领必掉史诗以上。</p>'}`;
}

export interface HallEntry {
  date: string;
  heroId: string;
  difficulty: string;
  floor: number;
  cycle: number;
  summit: boolean;
  board: { defId: string; qual: number; lv: number; gear: string[] }[];
  relics: string[];
  /** 每周塔战的成绩（ISO 周） */
  weekly?: string;
  /** 自己打的（朋友的分享码导入时为 false） */
  me?: boolean;
  /** 朋友的称呼（导入时填） */
  who?: string;
  /** 这一局灯灵帮过忙 */
  gm?: boolean;
}

const HALL_PREFIX = 'HDQXT1:';
// 灯灵定制的伙伴别人那里没有：分享时去掉
export const hallCode = (e: HallEntry) => HALL_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify({ ...e, board: e.board.filter((u) => !u.defId.startsWith('gm_')) }))));
export function decodeHall(code: string): HallEntry | null {
  try {
    const t = code.trim();
    if (!t.startsWith(HALL_PREFIX)) return null;
    const e = JSON.parse(decodeURIComponent(escape(atob(t.slice(HALL_PREFIX.length))))) as HallEntry;
    return Array.isArray(e.board) && e.heroId ? e : null;
  } catch {
    return null;
  }
}

export function hallHTML(tm: TowerMeta) {
  const list = [...(tm.hall ?? [])].sort((a, b) => Number(b.summit) - Number(a.summit) || b.cycle - a.cycle || b.floor - a.floor);
  const row = (e: HallEntry, i: number) => `<li class="hall-row"><div><b>${e.gm ? '🏮 ' : ''}${e.summit ? '🏆 登顶' : `第 ${e.floor} 层`}${e.cycle ? ` · 第 ${e.cycle + 1} 轮` : ''} · ${esc(HERO_MAP[e.heroId]?.name ?? '')} · ${CONFIG.difficulty[e.difficulty as keyof typeof CONFIG.difficulty]?.name ?? ''}</b><small>${e.date}</small></div>
    <div class="hall-units">${e.board.map((u) => `<span class="hall-u" style="--q:${QUALITY_COLOR[u.qual]}">${esc(partnerDef(u.defId)?.name ?? u.defId)} Lv${u.lv}${u.gear.length ? ` · ${esc(u.gear.join('、'))}` : ''}</span>`).join('')}</div>
    <button class="btn sm" data-act="hall-share" data-i="${(tm.hall ?? []).indexOf(e)}">复制分享码</button></li>`;
  const wt = weeklyTower();
  const wb = (tm.weeklyBoard ?? []).filter((e) => e.weekly === wt.week).sort((a, b) => b.floor - a.floor);
  const wrow = (e: HallEntry, i: number) => `<li class="hall-row${e.me ? ' me' : ''}"><div><b>${i + 1}. ${e.me ? '你' : esc(e.who || '朋友')}${e.gm ? ' 🏮' : ''} · ${e.floor >= wt.cap ? `🏆 通关 ${wt.cap} 层` : `第 ${e.floor} 层`}</b><small>${e.date}</small></div>
    <div class="hall-units">${e.board.map((u) => `<span class="hall-u" style="--q:${QUALITY_COLOR[u.qual]}">${esc(partnerDef(u.defId)?.name ?? u.defId)} Lv${u.lv}</span>`).join('')}</div>
    ${e.me ? `<button class="btn sm" data-act="hall-share" data-w="${(tm.weeklyBoard ?? []).indexOf(e)}">复制分享码</button>` : ''}</li>`;
  const weekly = tm.summits ? `<h3>每周塔战 · ${esc(wt.name)}</h3><p class="small muted">${esc(wt.week)} · 同一周大家打的是同一座塔。把分享码发给朋友，对方粘贴到下面就会加进这份排行。</p>
    ${wb.length ? `<ol class="hall-list weekly">${wb.map(wrow).join('')}</ol>` : '<p class="muted small">本周还没有成绩。</p>'}` : '';
  return `${weekly}<h3>高塔名人堂</h3><p class="small">登顶或打到第 30 层以上的阵容会自动记在这里（最多 20 条）。分享码可以发给别人，在这里粘贴就能看到对方的阵容。</p>
    ${list.length ? `<ul class="hall-list">${list.map(row).join('')}</ul>` : '<p class="muted">还没有记录。打到第 30 层或登顶就会出现在这里。</p>'}
    <textarea id="hall-code" rows="2" placeholder="粘贴别人的高塔分享码（HDQXT1: 开头）"></textarea><input id="hall-who" placeholder="朋友的称呼（可选，加进每周排行时显示）"><button class="btn wide" data-act="hall-import">查看这个阵容</button>`;
}
