import { bindSwipe } from './swipe';
import { Battle, TENACITY_GAIN, TENACITY_MAX, FATIGUE_START, TICK, STANCE, type UnitState } from '../core/battle';
import type { BattleEvent, Loadout, Side } from '../core/types';
import { unlockedSet } from '../core/grid';
import { partnerDef } from '../data/partners';
import { RELIC_MAP, relicDescAt } from '../data/relics';
import { avatarHTML, bgStyle, emIcon, detailHTML, esc, gridHTML, relicSlotsHTML, tileHTML, chipText } from './components';
import { ENCHANT_BASE, enchantDesc, enchantName } from '../core/enchant';
import { KIND_NAME } from './describe';
import { uiK } from './scale';
import { audio } from './audio';
import { cardSay, isCustomCard } from './cardVoice';
import { IMAGES } from '../data/images';
import { artOrIcon } from './icons';
import { SKILL_MAP, skillIconHTML } from '../data/skills';
import { TRAITS, isTrait } from '../data/bossTraits';
import { ParticleLayer } from './particles';
import { FxGL, preloadFxGL, type FxKey, type FxTex } from './fxGL';

// 进入游戏几秒后提前加载 WebGL 特效库，第一场战斗不用等
if (typeof window !== 'undefined') setTimeout(() => void preloadFxGL().catch(() => undefined), 3000);

export interface BattleViewOpts {
  /** 首领 / 冠军战用首领音乐 */
  boss?: boolean;
  player: Loadout;
  enemy: Loadout;
  playerUnlocked: Set<number>;
  enemyLevel: number;
  playerLevel: number;
  seed: number;
  title: string;
  replay?: boolean; // 回放模式：不影响存档和奖励
  onReplay?: (won: boolean) => void; // 结算页"回放"按钮（带上本场真实结果）
  speed: number;
  onSpeed: (s: number) => void;
  onDone: (won: boolean) => void;
  /** 战斗中点「退出」：exit 回首页（这场不结算，存档停在开战前），board 回到整理阵容 */
  onExit?: (to: 'home' | 'board') => void;
  /** 主角台词：start 开战 / win / lose */
  /** 史诗伙伴大立绘演出，false 关闭 */
  cutIn?: boolean;
  onVoice?: (kind: 'start' | 'win' | 'lose') => void;
  /** 战斗背景图 id（章节 / 高塔区域），没有图就用默认战斗背景 */
  bg?: string;
  /** 这场战斗的金币奖励：分 5 份挂在敌人血条上，打到就点亮（输了也能拿到） */
  loot?: number;
}

const SPEEDS = [0.25, 0.5, 1, 2, 4];
const SPD_LABEL: Record<number, string> = { 0.25: '¼', 0.5: '½' };
/** 同时存在的特效元素上限：伙伴多、出手密集时自动省略多余的飘字 / 弹道，避免卡顿 */
const FX_MAX = 40;

/** 关键帧 → 网页动画（WebGL 不可用时） */
const cssKey = (k: FxKey): Keyframe => ({
  transform: `translate(calc(-50% + ${k.x ?? 0}px), calc(-50% + ${k.y ?? 0}px)) rotate(${k.r ?? 0}deg) scale(${k.sx ?? k.s ?? 1}, ${k.sy ?? k.s ?? 1})`,
  opacity: k.o ?? 1,
  ...(k.at !== undefined ? { offset: k.at } : {}),
});
/** 粒子种类 → WebGL 贴图：[贴图, 颜色, 宽度, 叠加发光] */
const PART_GL: Record<string, [FxTex, number | undefined, number, boolean]> = {
  slash: ['slash', 0xfff3d0, 74, true],
  'slash crit': ['slash', 0xffe7a0, 112, true],
  spark: ['spark', 0xfff3c8, 16, true],
  'spark gold': ['spark', 0xffd040, 18, true],
  'spark ember': ['spark', 0xff9a40, 18, true],
  'ring gold': ['ring', 0xffd34d, 74, true],
  'ring green': ['ring', 0x6fe06a, 74, true],
  'ring fire': ['ringFat', 0xff7a1a, 82, true],
  'ring ice': ['ring', 0xbff4ff, 74, true],
  'ring heal': ['ring', 0x7dffb0, 74, true],
  bubble: ['bubble', undefined, 16, false],
  flame: ['flame', undefined, 20, true],
  shard: ['shard', undefined, 10, false],
  vortex: ['vortex', 0xb07dff, 76, true],
  streak: ['streak', undefined, 4, true],
  plus: ['plus', 0x7dffb0, 18, false],
  dome: ['dome', undefined, 104, false],
  'trail ember-trail': ['spark', 0xff8a2a, 18, true],
  'trail drip': ['drip', undefined, 8, false],
  'trail frost-trail': ['diamond', 0xe8fbff, 9, true],
  'trail slow-trail': ['glow', 0xd8b8ff, 14, true],
  'trail wind-trail': ['line', 0xffe680, 14, true],
};
/** 弹道 → WebGL 贴图：[贴图, 颜色, 宽度, 叠加发光, 光晕颜色] */
const PJ_GL: Record<string, [FxTex, number | undefined, number, boolean, number?]> = {
  'pj-attack': ['bolt', 0xffe9b0, 38, true],
  'pj-crit': ['bolt', 0xffd34d, 56, true, 0xffb000],
  'pj-burn': ['fireball', undefined, 44, false, 0xff6a00],
  'pj-poison': ['venom', undefined, 30, false, 0x5fe05a],
  'pj-freeze': ['icebolt', undefined, 40, false, 0x6fd6ff],
  'pj-slow': ['orb', undefined, 30, false, 0x8a4ad0],
  'pj-haste': ['wind', undefined, 36, true],
  'pj-heal': ['spark', 0x7cf2b0, 22, true],
  'pj-regen': ['spark', 0x7cf2b0, 22, true],
  'pj-shield': ['spark', 0x8ec2ff, 22, true],
};
const BURST_PAL: Record<string, number[]> = { fire: [0xffb347, 0xff6a2a, 0xffd66b], poison: [0x7dff8a, 0x3fbf5a, 0xc9ff9e], explode: [0xfff1b8, 0xff9a3c, 0xff4d2e], gold: [0xffe28a, 0xf0b54d, 0xfff6d2], frost: [0xbfefff, 0x7fd4ff, 0xffffff], heal: [0x9dffb0, 0xe8fff0, 0x5fd88a] };
const BURST_GL: Record<string, number> = { 'pj-attack': 0xffe0a0, 'pj-crit': 0xffe0a0, 'pj-poison': 0x6fe06a, 'pj-burn': 0xff8a2a, 'pj-heal': 0x7cf2b0, 'pj-regen': 0x7cf2b0, 'pj-shield': 0x8ec2ff, 'pj-freeze': 0xb0f0ff, 'pj-slow': 0xa87ae0, 'pj-haste': 0xffe066 };

/** 首领技能小标签 */
export function traitChipsHTML(ids?: string[]) {
  return (ids ?? []).filter(isTrait).map((id) => `<span class="h-trait" title="${esc(TRAITS[id].name + '：' + TRAITS[id].desc)}">${TRAITS[id].icon}${esc(TRAITS[id].name)}</span>`).join('');
}

/** 战斗技能按钮（我方主角下方）：技能点 + 每个主动技能一个按钮 */
function skillBarHTML(l: Loadout, replay: boolean) {
  if (!l.skills?.length) return '';
  return `<div class="sk-bar${replay ? ' replay' : ''}"><span class="sk-pts" title="技能点：开场 1 个，第 6 秒再攒 1 个"><i></i><i></i><i></i></span>${l.skills
    .map(({ id, lv }) => { const d = SKILL_MAP[id]; return d ? `<button class="sk-btn" data-sk="${id}" style="--skc:${d.color}" title="${esc(d.name + '：' + d.desc(lv))}"><span>${skillIconHTML(d, IMAGES)}</span><b>${esc(d.name)}</b></button>` : ''; })
    .join('')}${l.skillAuto !== undefined && !replay ? '<small class="sk-auto">自动</small>' : ''}<button class="sk-info" aria-label="技能说明">?</button></div>`;
}

/** 技能说明列表（战斗中点 ? 或点主角头像时显示） */
function skillListHTML(l: Loadout) {
  if (!l.skills?.length) return '';
  return `<ul class="fi-skills">${l.skills.map(({ id, lv }) => { const d = SKILL_MAP[id]; return d ? `<li style="--skc:${d.color}"><span class="fs-ic">${skillIconHTML(d, IMAGES)}</span><span><b>${esc(d.name)}</b> <small>${d.kind === 'active' ? '主动 · 消耗 1 技能点' : '被动 · 一直生效'}</small><br>${esc(d.desc(lv))}</span></li>` : ''; }).join('')}</ul>`;
}
const SKILL_RULES = '技能点：开场 1 个，第 6 秒再攒 1 个（秘宝「双芯灯」、被动「凝神」能多攒 / 攒得更快）。点技能按钮施放；设置里可改成自动施放。施放时有半秒演出，演出期间整场战斗暂停计时（不是技能效果）。';

function heroBarHTML(l: Loadout, side: Side, level: number) {
  return `<div class="hbar side${side}" data-side="${side}">
    <span class="h-ava">${avatarHTML(l.art, l.icon, '', l.img)}</span>
    <div class="h-main">
      <div class="h-name">${esc(l.name)} <small>Lv${level}</small></div>
      <div class="hp"><i class="hp-chip"></i><i class="hp-fill"></i><span class="hp-txt"></span></div>
      <div class="h-status"></div>
    </div>
    <div class="h-relics">${relicSlotsHTML(l.relicIds, Math.max(l.relicIds.length, 0), 'mini')}</div>
  </div>`;
}

export function mountBattle(root: HTMLElement, o: BattleViewOpts) {
  const b = new Battle(o.player, o.enemy, o.seed);
  // 角标显示实际数值：开战时先算一次，战斗中随加成实时刷新
  const liveOf = (side: Side) => new Map(b.units[side].map((u) => [u.uid, { cd: u.baseCd === undefined ? undefined : b.cdOf(u), vals: u.actions.map((a) => b.valueOf(u, a)) }]));
  const liveShown = new Map<HTMLElement, string>();
  // 重启 CSS 动画：先去掉 class，下一帧统一加回（代替 offsetWidth 强制排版）
  const pulseQ: [Element, string[]][] = [];
  let pulseRaf = 0;
  const restartLater = (e: Element, list: string[]) => {
    e.classList.remove(...list);
    pulseQ.push([e, list]);
    if (!pulseRaf) pulseRaf = requestAnimationFrame(() => { pulseRaf = 0; for (const [x, l] of pulseQ.splice(0)) x.classList.add(...l); });
  };
  const setText = (el: HTMLElement, txt: string) => {
    if (liveShown.get(el) === txt) return;
    const prev = liveShown.get(el);
    liveShown.set(el, txt);
    if (el.textContent === txt) return;
    el.textContent = txt;
    if (prev !== undefined) {
      const chip = el.closest('.chip-st, .t-gem') as HTMLElement | null;
      if (chip) restartLater(chip, ['bump']);
    }
  };
  const enemyUnlocked = unlockedSet(2 + o.enemyLevel);
  // 金币挂在敌人血条上：20% / 40% / 60% / 80% / 100%
  const lootPer = o.loot ? Math.round(o.loot / 5) : 0;
  let lootLit = 0;
  const bgKey = o.bg && (IMAGES['bg_' + o.bg] || IMAGES['bg_' + o.bg + '1']) ? o.bg : 'battle';
  root.innerHTML = `<div class="battle"${bgStyle(bgKey)}>
    ${heroBarHTML(o.enemy, 1, o.enemyLevel)}
    ${gridHTML(o.enemy.board, enemyUnlocked, { battle: true, side: 1, id: 'g1', live: liveOf(1) })}
    <div class="bmid">
      <span class="b-title">${esc(o.title)}</span>
      <span class="mid-hp" aria-hidden="true"><span class="mh p"><i></i><b></b></span><em>VS</em><span class="mh e"><i></i><b></b></span></span>
      <span class="b-time">0.0s</span>
      <span class="b-ctrl">${SPEEDS.map((s) => `<button class="spd${s === o.speed ? ' on' : ''}" data-spd="${s}">×${SPD_LABEL[s] ?? s}</button>`).join('')}<button class="b-pause" aria-label="暂停">⏸</button><button class="skip">跳过</button>${o.onExit ? '<button class="b-exit" aria-label="退出战斗">✕</button>' : ''}</span>
    </div>
    ${gridHTML(o.player.board, o.playerUnlocked, { battle: true, side: 0, id: 'g0', live: liveOf(0) })}
    ${skillBarHTML(o.player, !!o.replay)}
    ${heroBarHTML(o.player, 0, o.playerLevel)}
    <div class="fx-layer"></div>
    <div class="sweep-layer"></div>
    <div class="banner">战斗开始</div>
    <div class="combo" hidden><b></b><small>连击</small></div>
    <div class="bresult" hidden></div>
    <div class="modal binspect" hidden></div>
    <button class="b-pause-tip">⏸ 已暂停 · 点这里继续（暂停时可以点伙伴看详情）</button>
  </div>`;
  const el = root.querySelector('.battle') as HTMLElement;
  const fx = el.querySelector('.fx-layer') as HTMLElement;
  // 粒子层：爆炸、暴击、首领变身等大场面
  const parts = new ParticleLayer(fx.parentElement as HTMLElement, 40);
  // WebGL 特效画布（PixiJS）：弹道、命中粒子、光圈、闪光；不可用时退回网页元素
  const gl = new FxGL(fx.parentElement as HTMLElement, 6);
  /** 特效太多时省略：WebGL 能画得多得多 */
  const busy = (n: number) => (gl.ready ? gl.count > n * 10 : fx.childElementCount > n);
  const pburst = (t: Element, k: Parameters<ParticleLayer['burst']>[2], n = 26) => {
    const p = rel(t);
    n = speed >= 4 ? Math.ceil(n / 2) : n;
    if (!gl.ready) return parts.burst(p.x, p.y, k, n);
    if (reduced) return;
    // 和原来的粒子层一样：向四周炸开、受重力下落（治疗向上飘），用三个关键帧近似抛物线
    const pal = BURST_PAL[k];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (k === 'explode' ? 140 : 80) * (0.4 + Math.random());
      const vx = Math.cos(a) * v, vy = Math.sin(a) * v - 30, g = k === 'heal' ? -60 : 160;
      const T = 0.5 + Math.random() * 0.5;
      const at = (q: number) => ({ x: vx * T * q, y: vy * T * q + 0.5 * g * (T * q) ** 2 });
      const size = 1.5 + Math.random() * 2.5;
      gl.emit({ tex: 'spark', tint: pal[i % pal.length], w: size * 2 * 2.6, add: true, x: p.x, y: p.y, ease: 'linear', dur: T * 1000,
        keys: [{ ...at(0) }, { ...at(0.5), s: 0.7, o: 0.8 }, { ...at(1), s: 0.4, o: 0 }] });
    }
    if (k === 'explode') gl.emit({ tex: 'ring', tint: 0xffcf7a, w: 74, add: true, x: p.x, y: p.y, keys: [{ s: 0.3 }, { s: 1.8, o: 0 }], dur: 450 });
  };
  const timeEl = el.querySelector('.b-time') as HTMLElement;
  const tiles: [Map<number, HTMLElement>, Map<number, HTMLElement>] = [new Map(), new Map()];
  el.querySelectorAll<HTMLElement>('.tile').forEach((t) => tiles[Number(t.dataset.side) as Side].set(Number(t.dataset.uid), t));
  const bars = [0, 1].map((s) => el.querySelector(`.hbar.side${s}`) as HTMLElement);
  let speed = o.speed;
  let evIdx = 0;
  let done = false;
  let started = false;
  let paused = false;
  const traitSeen = new Set<string>(); // 本场已经弹过横幅的首领技能
  let userPaused = false; // ⏸ 按钮：只暂停不弹窗，看清场面再继续
  let raf = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 命中停顿：暴击 / 大伤害时画面停一下，打击感更强（快进时不停）
  let stopUntil = 0;
  // 打击停顿：原来每次暴击 / 大伤害都停 0.09~0.2 秒，后期暴击一多就一顿一顿像卡住（开 4 倍速时不停，所以“不开倍数反而卡”）。
  // 现在最多每 2 秒停一次、每次不超过 0.1 秒
  let lastHitStop = -1e9;
  const hitStop = (ms: number) => {
    const now = performance.now();
    if (reduced || speed > 2 || now - lastHitStop < 2000) return;
    lastHitStop = now;
    stopUntil = Math.max(stopUntil, now + Math.min(100, ms));
  };
  // 连击：我方 1 秒内连续命中计数
  let comboN = 0, comboT = -9, comboShown = 0;
  const comboEl = () => el.querySelector('.combo') as HTMLElement;
  function comboHit() {
    comboN = b.t - comboT <= 1 ? comboN + 1 : 1;
    comboT = b.t;
    if (comboN < 3 || reduced) return;
    const c = comboEl();
    c.hidden = false;
    (c.querySelector('b') as HTMLElement).textContent = '×' + comboN;
    c.classList.toggle('hot', comboN >= 10);
    restartLater(c, ['pop']);
    comboShown = comboN;
  }
  /** 伤害数字分档：占对方最大生命越多字越大 */
  const numTier = (amount: number, side: Side) => { const r = amount / Math.max(1, b.heroes[side].maxHp); return r >= 0.15 ? ' n-xl' : r >= 0.08 ? ' n-l' : r >= 0.03 ? ' n-m' : ''; };
  const grids = [el.querySelector('#g0') as HTMLElement, el.querySelector('#g1') as HTMLElement];
  if (lootPer) {
    const hp = bars[1].querySelector('.hp') as HTMLElement;
    hp.insertAdjacentHTML('beforeend', `<span class="loot-pips">${[80, 60, 40, 20, 0].map((x, i) => `<i class="lp" data-i="${i}" style="left:${x}%" title="打到这里拿 ${lootPer} 金"></i>`).join('')}</span>`);
  }
  audio.music(o.boss ? 'boss' : 'battle');

  el.querySelectorAll<HTMLButtonElement>('.spd').forEach((btn) =>
    btn.addEventListener('click', () => {
      speed = Number(btn.dataset.spd);
      o.onSpeed(speed);
      el.querySelectorAll('.spd').forEach((x) => x.classList.toggle('on', x === btn));
    }),
  );
  // 战斗中点棋子：暂停并查看详情（含本场实时数据）
  const inspect = el.querySelector('.binspect') as HTMLElement;
  el.addEventListener('click', (e) => {
    // 点主角头像 / 名字：查看这一方的详情（血量、秘宝、阵容）
    const hb = (e.target as HTMLElement).closest('.hbar .h-ava, .hbar .h-name') as HTMLElement | null;
    if (hb && !done) {
      const side = Number((hb.closest('.hbar') as HTMLElement).dataset.side) as Side;
      const l = side === 0 ? o.player : o.enemy;
      const h = b.heroes[side];
      const units = b.units[side].filter((u) => !u.dead);
      paused = true;
      inspect.hidden = false;
      inspect.innerHTML = `<div class="modal-card"><div class="foe-info">
        <div class="fi-head">${avatarHTML(l.art, l.icon, 'fi-ava', l.img)}<div><h2>${esc(l.name)}</h2><small>Lv${side === 0 ? o.playerLevel : o.enemyLevel} · 生命 ${Math.max(0, h.hp)} / ${h.maxHp}${h.shield ? ` · 护甲 ${h.shield}` : ''}${h.poison ? ` · 剧毒 ${h.poison}` : ''}${h.burn ? ` · 燃烧 ${h.burn}` : ''}</small></div></div>
        ${(l.traits ?? []).length ? `<h4>首领技能</h4><ul class="fi-traits">${(l.traits ?? []).filter(isTrait).map((id) => `<li><b>${TRAITS[id].icon} ${esc(TRAITS[id].name)}</b>：${esc(TRAITS[id].desc)}${b.heroes[side].trUsed.has(id) ? '（已发动）' : ''}</li>`).join('')}</ul>` : ''}
        ${l.skills?.length ? `<h4>战斗技能</h4>${skillListHTML(l)}` : ''}
        <h4>秘宝（${l.relicIds.length}）</h4>
        ${l.relicIds.length ? `<ul class="fi-relics">${l.relicIds.map((id) => { const r = RELIC_MAP[id]; return r ? `<li>${relicSlotsHTML([id], 1, 'mini')}<span><b>${esc(r.name)}</b><small>${esc(relicDescAt(r, l.relicLv?.[id] ?? 1))}${(l.relicLv?.[id] ?? 1) > 1 ? ` <b>Lv${l.relicLv?.[id]}</b>` : ''}</small></span></li>` : ''; }).join('')}</ul>` : '<p class="muted small">没有秘宝</p>'}
        <h4>阵容（${units.length}）</h4>
        <ul class="fi-units">${units.map((u) => `<li>${artOrIcon(u.def.id, u.def.art, 'fi-u', u.def.icon)}<span><b>${esc(u.def.name)}${u.star > 1 ? ' · ' + ['', '普通', '精良', '史诗'][u.star] : ''}</b><small>已出手 ${u.activations} 次 · 伤害 ${Math.round(u.dmg)}${u.sup ? ` · 治疗/护甲 ${Math.round(u.sup)}` : ''}</small></span></li>`).join('')}</ul>
        <p class="muted small">点阵上的伙伴可以看每个伙伴的详细数值。</p>
      </div><button class="btn pri wide" data-close-inspect>继续战斗</button></div>`;
      return;
    }
    const t = (e.target as HTMLElement).closest('.tile') as HTMLElement | null;
    if (!t || done) return;
    const side = Number(t.dataset.side) as Side;
    const u = b.unitByUid(side, Number(t.dataset.uid));
    if (!u) return;
    paused = true;
    const bonus = Object.entries(u.bonus)
      .filter(([k, v]) => v && !(k === 'crit' && v === (u.def.crit ?? 0)) && !(k === 'critDmg' && v === (u.def.critDmg ?? 0)))
      .map(([k, v]) => (k === 'crit' ? `暴击率 ${v}%` : k === 'critDmg' ? `暴击伤害 +${v}%` : k === 'cdPct' ? `冷却 -${v}%` : `${KIND_NAME[k as keyof typeof KIND_NAME]} +${v}`));
    const live = `<div class="live"><b>${side === 0 ? '我方' : '敌方'} · 本场战斗</b><ul>
      <li>当前冷却 ${u.baseCd === undefined ? '无（触发 / 被动）' : b.cdOf(u) + ' 秒'}${u.frozen > 0 ? '，冰冻中' : ''}</li>
      <li>已激活 ${u.activations} 次，造成伤害 ${Math.round(u.dmg)}（含燃烧/剧毒跳伤）${u.sup ? `，治疗/护甲 ${Math.round(u.sup)}` : ''}</li>
      ${bonus.length ? `<li>战斗中获得：${bonus.join('，')}</li>` : ''}
      ${u.durability !== undefined ? `<li>剩余耐久 ${u.durability}</li>` : ''}
      ${u.enchants.map((e) => `<li>${ENCHANT_BASE[e.k].icon} ${enchantName(e.k, e.lv)}：${enchantDesc(e.k, e.lv, e.q ?? 0.5)}</li>`).join('')}
    </ul></div>`;
    inspect.hidden = false;
    inspect.innerHTML = `<div class="modal-card">${detailHTML(u.def.id, u.star, { enchant: live })}<button class="btn pri wide" data-close-inspect>继续战斗</button></div>`;
  });
  const pauseBtn = el.querySelector('.b-pause') as HTMLButtonElement | null;
  const setUserPause = (v: boolean) => {
    userPaused = v;
    el.classList.toggle('b-paused', v);
    if (pauseBtn) { pauseBtn.textContent = v ? '▶' : '⏸'; pauseBtn.setAttribute('aria-label', v ? '继续' : '暂停'); }
    if (!v) last = performance.now();
  };
  pauseBtn?.addEventListener('click', (e) => { e.stopPropagation(); if (!done) setUserPause(!userPaused); });
  el.querySelector('.b-pause-tip')?.addEventListener('click', (e) => { e.stopPropagation(); setUserPause(false); });
  el.querySelector('.b-exit')?.addEventListener('click', () => {
    if (done) return;
    paused = true;
    inspect.hidden = false;
    inspect.innerHTML = `<div class="modal-card b-exit-card"><h3>暂停</h3>
      <p class="muted small">${o.replay ? '退出回放，不影响存档。' : '这场战斗还没结算，进度停在开战前，随时可以回来接着打。'}</p>
      <button class="btn pri wide" data-close-inspect>继续战斗</button>
      ${o.replay ? '' : '<button class="btn wide" data-exit="board">回到阵容界面（调整后重新开战）</button>'}
      <button class="btn wide" data-exit="home">${o.replay ? '退出回放' : '回到首页（自动保存）'}</button></div>`;
  });
  inspect.addEventListener('click', (e) => {
    const tgt = e.target as HTMLElement;
    const ex = tgt.closest('[data-exit]') as HTMLElement | null;
    if (ex && o.onExit) {
      done = true;
      o.onExit(ex.dataset.exit as 'home' | 'board');
      return;
    }
    if (tgt.closest('[data-close-inspect]') || tgt === inspect) {
      inspect.hidden = true;
      paused = false;
      last = performance.now();
    }
  });

  // 战斗技能：手动施放
  el.querySelector('.sk-bar')?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.sk-info')) {
      if (done) return;
      paused = true;
      inspect.hidden = false;
      inspect.innerHTML = `<div class="modal-card foe-info"><h3>战斗技能</h3>${skillListHTML(o.player)}<p class="muted small">${SKILL_RULES}</p><button class="btn pri wide" data-close-inspect>继续战斗</button></div>`;
      return;
    }
    const btn = (e.target as HTMLElement).closest('.sk-btn') as HTMLElement | null;
    if (!btn || o.replay || done || b.over) return;
    if (!started) { started = true; }
    if (!b.cast(btn.dataset.sk!)) {
      btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope');
      return;
    }
    flush();
    update();
  });

  // 第二形态应对：迎击 / 固守
  function askStance() {
    paused = true;
    inspect.hidden = false;
    inspect.innerHTML = `<div class="modal-card stance-card"><h3>首领进入第二形态！</h3><p class="muted small">选一个应对（只能选一次）：</p>
      <button class="btn wide stance-opt atk" data-stance="stance_atk"><b>⚔️ 迎击</b><small>${STANCE.atkSecs} 秒内我方全体效果 +${STANCE.atkPct}%，趁它立足未稳猛攻</small></button>
      <button class="btn wide stance-opt def" data-stance="stance_def"><b>🛡️ 固守</b><small>立刻获得最大生命 ${STANCE.defShieldPct}% 的护甲，身上的剧毒 / 燃烧减半</small></button></div>`;
  }
  inspect.addEventListener('click', (e) => {
    const bt = (e.target as HTMLElement).closest('[data-stance]') as HTMLElement | null;
    if (!bt) return;
    e.stopPropagation();
    b.chooseStance(bt.dataset.stance as 'stance_atk' | 'stance_def');
    inspect.hidden = true;
    paused = false;
    last = performance.now();
    flush();
    update();
  }, true);

  el.querySelector('.skip')!.addEventListener('click', () => {
    if (done) return;
    if (!inspect.hidden && inspect.querySelector('.stance-card')) { inspect.hidden = true; paused = false; }
    // 手动模式跳过：剩下的技能点自动施放（记下从哪一秒开始自动，结算重算一致）
    if (!o.replay && o.player.skills?.length && o.player.skillAuto === undefined) o.player.skillAuto = b.t;
    started = true;
    b.runToEnd();
    evIdx = b.events.length;
    update();
    finish();
  });

  // ───────── 特效 ─────────
  // 位置缓存：每次特效都读 getBoundingClientRect 会强制浏览器重新排版（战斗卡顿的主要来源之一）。
  // 卡位在战斗中基本不动，缓存起来；窗口变化、滚动、换阵（第二形态 / 召唤）时清掉
  const rectCache = new Map<Element, DOMRect>();
  const clearRects = () => rectCache.clear();
  window.addEventListener('scroll', clearRects, true);
  const rectOf = (e: Element) => {
    let r = rectCache.get(e);
    if (!r) { r = e.getBoundingClientRect(); rectCache.set(e, r); }
    return r;
  };
  const rectRO = new ResizeObserver(() => rectCache.clear());
  rectRO.observe(el);
  const rel = (e: Element) => {
    const a = rectOf(e);
    const r = rectOf(el);
    const k = uiK();
    return { x: (a.left - r.left + a.width / 2) / k, y: (a.top - r.top + a.height / 2) / k };
  };
  const heroAva = (side: Side) => bars[side].querySelector('.h-ava')!;
  // 分隔线中间的双方血条（我方在左、敌方在右）
  const midHp = ([0, 1] as Side[]).map((sd) => {
    const box = el.querySelector(`.mid-hp .mh.${sd === 0 ? 'p' : 'e'}`) as HTMLElement | null;
    return box ? { box, i: box.querySelector('i') as HTMLElement, b: box.querySelector('b') as HTMLElement } : null;
  });

  function floatText(target: Element, text: string, cls: string) {
    if (fx.childElementCount > FX_MAX) return;
    const p = rel(target);
    const d = document.createElement('div');
    d.className = 'ftxt ' + cls;
    d.textContent = text;
    d.style.left = p.x + (Math.random() * 30 - 15) + 'px';
    d.style.top = p.y + 'px';
    fx.appendChild(d);
    d.animate([{ transform: 'translate(-50%,0) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-42px) scale(1)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => d.remove();
  }

  /** 飞行物：按种类有不同造型，朝飞行方向旋转，飞行途中留下拖尾粒子 */
  const TRAIL: Record<string, string> = { 'pj-burn': 'ember-trail', 'pj-poison': 'drip', 'pj-freeze': 'frost-trail', 'pj-slow': 'slow-trail', 'pj-haste': 'wind-trail', 'pj-attack': '', 'pj-crit': '' };
  function projectile(from: Element, to: Element, cls: string, then?: () => void) {
    if (reduced || speed >= 4 || busy(FX_MAX)) {
      then?.();
      return;
    }
    const a = rel(from), z = rel(to);
    const n = cls === 'pj-poison' ? 2 : 1;
    if (cls === 'pj-attack' || cls === 'pj-crit') trail(a, z, cls);
    const dx = z.x - a.x, dy = z.y - a.y;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const tcls = TRAIL[cls];
    const fall = cls === 'pj-poison' ? 26 : cls === 'pj-burn' ? -16 : 0;
    const land = () => { then?.(); impact(to, cls.replace('pj-', '')); };
    for (let i = 0; i < n; i++) {
      const arc = cls === 'pj-poison' ? -46 - i * 16 : cls === 'pj-burn' ? -26 : 0;
      // 弧线飞行时，中点的朝向偏上
      const angMid = (Math.atan2(dy / 2 + arc, dx / 2) * 180) / Math.PI;
      const dur = (cls === 'pj-burn' || cls === 'pj-poison' ? 480 : 360) / speed + i * 70;
      const keys: FxKey[] = [
        { r: angMid, s: 0.5, o: 0.9 },
        { x: dx / 2, y: dy / 2 + arc, r: (angMid + ang) / 2, s: 1.15 },
        { x: dx, y: dy, r: ang + (ang - angMid), s: 0.9, o: 0.9 },
      ];
      if (gl.ready) {
        const m = PJ_GL[cls] ?? PJ_GL['pj-attack'];
        // 弹道外面套一层光晕
        if (m[4]) gl.emit({ tex: 'glow', tint: m[4], w: m[2] * 1.05, add: true, x: a.x, y: a.y, keys: keys.map((k) => ({ ...k, o: 0.4 })), dur, delay: i * 60, ease: 'flight' });
        const lightTrail = cls === 'pj-attack' || cls === 'pj-crit';
        const lt = cls === 'pj-crit' ? 0xffb000 : 0xffd27a;
        gl.emit({
          tex: m[0], tint: m[1], w: m[2], add: m[3], x: a.x, y: a.y, keys, dur, delay: i * 60, ease: 'flight',
          // 拖尾光：攻击弹道每帧留下一团渐隐的光，连起来是一条光带
          trail: lightTrail ? (x, y) => gl.emit({ tex: 'glow', tint: lt, w: cls === 'pj-crit' ? 22 : 15, add: true, x, y, keys: [{ s: 1, o: 0.75 }, { s: 0.25, o: 0 }], dur: 240 })
            : tcls && !busy(FX_MAX / 2) ? (x, y) => part(x + rnd(-4, 4), y + rnd(-4, 4), 'trail ' + tcls, [{ s: 1, o: 0.9 }, { y: fall, s: 0.3, o: 0 }], 420) : undefined,
          trailMs: lightTrail ? 16 : undefined,
          done: i === n - 1 ? land : undefined,
        });
        continue;
      }
      const d = document.createElement('div');
      d.className = 'pj ' + cls;
      d.style.left = a.x + 'px';
      d.style.top = a.y + 'px';
      fx.appendChild(d);
      const anim = d.animate(keys.map(cssKey), { duration: dur, easing: 'cubic-bezier(.4,.1,.7,1)', delay: i * 60 });
      // 拖尾：飞行中每隔一小段时间，在当前位置留下一颗粒子（位置按飞行进度计算，不读取布局）
      if (tcls && fx.childElementCount < FX_MAX / 3) {
        const t0 = performance.now() + i * 60;
        const timer = setInterval(() => {
          const q = (performance.now() - t0) / dur;
          if (q <= 0 || q >= 1) return;
          const mx = dx / 2, my = dy / 2 + arc;
          const x = a.x + (q < 0.5 ? mx * q * 2 : mx + (dx - mx) * (q - 0.5) * 2);
          const y = a.y + (q < 0.5 ? my * q * 2 : my + (dy - my) * (q - 0.5) * 2);
          part(x + rnd(-4, 4), y + rnd(-4, 4), 'trail ' + tcls, [{ s: 1, o: 0.9 }, { y: fall, s: 0.3, o: 0 }], 420);
        }, 34);
        anim.finished.then(() => clearInterval(timer), () => clearInterval(timer));
      }
      anim.addEventListener('finish', () => {
        d.remove();
        if (i === n - 1) land();
      });
    }
  }

  function burst(target: Element, cls: string) {
    if (reduced || speed >= 4 || busy(FX_MAX)) return;
    const p = rel(target);
    if (gl.ready) {
      const c = BURST_GL[cls] ?? 0xffe0a0;
      gl.emit({ tex: 'ring', tint: c, w: 54, add: true, x: p.x, y: p.y, keys: [{ s: 0.3 }, { s: 1.6, o: 0 }], dur: 380 });
      if (cls === 'pj-poison' || cls === 'pj-burn' || cls === 'pj-shield') gl.emit({ tex: 'glow', tint: c, w: 44, add: true, x: p.x, y: p.y, keys: [{ s: 0.3, o: 0.7 }, { s: 1.5, o: 0 }], dur: 380 });
      return;
    }
    const d = document.createElement('div');
    d.className = 'burst ' + cls;
    d.style.left = p.x + 'px';
    d.style.top = p.y + 'px';
    fx.appendChild(d);
    d.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 380, easing: 'ease-out' }).onfinish = () => d.remove();
  }

  const sweepLayer = el.querySelector('.sweep-layer') as HTMLElement;
  let lastSweep = -1e9;
  const shown = new Set<string>();
  let lastShake = 0;

  /** 屏幕震动（大伤害 / 大型伙伴冲锋），有冷却避免一直抖 */
  function shake(power = 1) {
    if (reduced || speed >= 4) return;
    const now = performance.now();
    if (now - lastShake < 400 && power <= 1) return;
    lastShake = now;
    const k = power;
    el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-4 * k}px,${2 * k}px)` }, { transform: `translate(${4 * k}px,${-2 * k}px)` }, { transform: `translate(${-3 * k}px,${-1 * k}px)` }, { transform: `translate(${2 * k}px,${1 * k}px)` }, { transform: 'translate(0,0)' }], { duration: 220 + 80 * k });
  }

  /** 色差：受重击时画面红蓝错开一下（只在很短时间里加滤镜） */
  let lastChroma = 0;
  function chroma(targets: HTMLElement[], px = 3, ms = 180) {
    const now = performance.now();
    if (reduced || speed >= 4 || now - lastChroma < 400) return;
    lastChroma = now;
    for (const t of targets) {
      t.style.setProperty('--ca', px + 'px');
      t.classList.add('chroma');
      setTimeout(() => t.classList.remove('chroma'), ms);
    }
  }

  /** 全屏大招：压暗 → 放射光芒 + 两道冲击波 + 爆发粒子 → 白闪、重震、色差（真实时间限频） */
  let lastUlt = -1e9;
  function ultimate(target: Element, side: Side, color: number) {
    const now = performance.now();
    if (reduced || speed >= 4 || now - lastUlt < 2500) return false;
    lastUlt = now;
    const p = rel(target);
    const dim = document.createElement('div');
    dim.className = 'ult-dim';
    el.appendChild(dim);
    dim.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => dim.remove();
    if (gl.ready) {
      gl.emit({ tex: 'rays', tint: color, w: 300, add: true, x: p.x, y: p.y, keys: [{ s: 0.3, r: 0, o: 0 }, { s: 1.15, r: 35, o: 0.95, at: 0.25 }, { s: 1.7, r: 90, o: 0 }], dur: 950, ease: 'linear' });
      for (let i = 0; i < 2; i++) gl.emit({ tex: 'shock', tint: i ? 0xffffff : color, w: 120, add: true, x: p.x, y: p.y, keys: [{ s: 0.2, o: 1 }, { s: 3.4 - i * 0.8, o: 0 }], dur: 620, delay: 90 + i * 140 });
      gl.emit({ tex: 'flare', tint: 0xffffff, w: 420, add: true, x: p.x, y: p.y, keys: [{ sx: 0.2, sy: 1.4, o: 1 }, { sx: 1.2, sy: 0.5, o: 0 }], dur: 420, delay: 90 });
    }
    setTimeout(() => {
      pburst(target, 'explode', 46);
      if (!gl.flash(0xfff4dc, 0.32, 200)) flash('rgba(255,245,220,.7)');
      shake(2.4);
      chroma([el], 5, 220);
    }, 110);
    hitStop(200);
    audio.play('explode');
    void side;
    return true;
  }

  /** 特写的速度线：横穿立绘那一条 */
  function speedLines(side: Side) {
    if (!gl.ready) return;
    const { w, h } = gl.size;
    const dir = side === 0 ? -1 : 1;
    for (let i = 0; i < 22; i++) {
      const y = h * (0.37 + Math.random() * 0.26);
      const len = 140 + Math.random() * 160;
      const x0 = dir > 0 ? -len : w + len;
      gl.emit({ tex: 'ray', tint: side === 0 ? 0xffe7a0 : 0xffb8a8, w: len, add: true, x: x0, y, keys: [{ o: 0.9 }, { x: dir * (w + len * 2), o: 0.6 }], dur: 260 + Math.random() * 220, delay: Math.random() * 380, ease: 'linear' });
    }
  }

  /** 高光时刻：伙伴全身像横扫过战场（T3 激活 / 暴击 / 引爆），每 3 秒最多一次 */
  function sweep(defId: string, side: Side, label: string) {
    // 按真实时间限频（不随倍速变密），任何倍速都能看到
    const now = performance.now();
    if (reduced || now - lastSweep < 1600) return;
    const src = IMAGES[defId + '_full'] ?? IMAGES[defId];
    if (!src) return;
    lastSweep = now;
    const d = document.createElement('div');
    d.className = 'sweep side' + side;
    d.innerHTML = `<img src="${src}" alt="" draggable="false"><b>${label}</b>`;
    sweepLayer.appendChild(d);
    const dir = side === 0 ? -1 : 1;
    // 出手特写：速度线 + 立绘推近
    speedLines(side);
    d.querySelector('img')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }], { duration: speed >= 4 ? 700 : 900, easing: 'ease-out' });
    d.animate(
      [
        { transform: `translateX(${dir * 110}%) skewX(-8deg)`, opacity: 0 },
        { transform: 'translateX(0) skewX(-8deg)', opacity: 1, offset: 0.25 },
        { transform: `translateX(${-dir * 6}%) skewX(-8deg)`, opacity: 1, offset: 0.7 },
        { transform: `translateX(${-dir * 110}%) skewX(-8deg)`, opacity: 0 },
      ],
      { duration: speed >= 4 ? 700 : 900, easing: 'cubic-bezier(.2,.8,.3,1)' },
    ).onfinish = () => d.remove();
  }

  /** 暴击：全屏金色闪一下（真实时间 260ms，任何倍速都看得到） */
  let lastFlash = 0;
  function critFlash(side: Side) {
    const now = performance.now();
    if (reduced || now - lastFlash < 350) return;
    lastFlash = now;
    const d = document.createElement('div');
    d.className = 'crit-flash side' + side;
    sweepLayer.appendChild(d);
    d.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' }).onfinish = () => d.remove();
  }

  /** 攻击弹道的拖尾残影 */
  function trail(a: { x: number; y: number }, z: { x: number; y: number }, cls: string) {
    const keysOf = (i: number): FxKey[] => [{ s: 0.5, o: 0.5 / i }, { x: z.x - a.x, y: z.y - a.y, s: 0.4, o: 0 }];
    const ang = (Math.atan2(z.y - a.y, z.x - a.x) * 180) / Math.PI;
    for (let i = 1; i <= 2; i++) {
      if (gl.ready) {
        const m = PJ_GL[cls] ?? PJ_GL['pj-attack'];
        gl.emit({ tex: m[0], tint: m[1], w: m[2], add: true, x: a.x, y: a.y, keys: keysOf(i).map((k) => ({ ...k, r: ang })), dur: 320 / speed, delay: (i * 45) / speed, ease: 'flight' });
        continue;
      }
      const d = document.createElement('div');
      d.className = 'pj ' + cls + ' pj-ghost';
      d.style.left = a.x + 'px';
      d.style.top = a.y + 'px';
      fx.appendChild(d);
      d.animate(keysOf(i).map(cssKey), { duration: 320 / speed, delay: (i * 45) / speed, easing: 'ease-in' }).onfinish = () => d.remove();
    }
  }

  /** "活卡牌"：伙伴激活时按职能做动作（近战冲刺 / 远程后坐 / 施法发光 / 大型冲锋） */
  function act(side: Side, uid: number) {
    const t = tiles[side].get(uid);
    const u = b.unitByUid(side, uid);
    if (!t || !u) return;
    if (reduced || speed >= 4) return pulse(t);
    // 竖屏：我方在下，向上冲；横屏（电脑 / 平板）：我方在左向右冲，敌方在右向左冲
    const sideways = !!el.closest('.land');
    const fwd = sideways ? (side === 0 ? 1 : -1) : side === 0 ? -1 : 1;
    const ax = sideways ? 'X' : 'Y';
    const kind = u.def.actions[0]?.kind ?? u.def.triggers?.find((x) => x.actions?.length)?.actions?.[0]?.kind;
    const dur = Math.max(140, 320 / speed);
    let frames: Keyframe[];
    if (u.def.size === 'l' && (kind === 'attack' || kind === 'detonate')) {
      frames = [{ transform: 'none' }, { transform: `translate${ax}(${-fwd * 6}px) scale(.96)`, offset: 0.25 }, { transform: `translate${ax}(${fwd * 20}px) scale(1.08)`, filter: 'brightness(1.5)', offset: 0.55 }, { transform: 'none' }];
      setTimeout(shake, dur * 0.55);
    } else if (kind === 'attack' && (u.def.race === 'beast' || u.def.race === 'neutral' || u.def.size === 'm')) {
      frames = [{ transform: 'none' }, { transform: `translate${ax}(${fwd * 14}px) rotate(${fwd * 3}deg) scale(1.08)`, filter: 'brightness(1.4)', offset: 0.4 }, { transform: 'none' }];
    } else if (kind === 'attack') {
      frames = [{ transform: 'none' }, { transform: `translate${ax}(${-fwd * 5}px) scale(1.05)`, filter: 'brightness(1.5)', offset: 0.3 }, { transform: 'none' }];
    } else if (kind === 'poison' || kind === 'burn' || kind === 'slow' || kind === 'freeze' || kind === 'detonate') {
      const c = { poison: '#5fd35f', burn: '#ff8a3d', slow: '#b07dff', freeze: '#9be7ff', detonate: '#ff5030' }[kind];
      frames = [{ transform: 'none', filter: 'none' }, { transform: 'scale(1.1)', filter: `drop-shadow(0 0 10px ${c}) brightness(1.3)`, offset: 0.4 }, { transform: 'none', filter: 'none' }];
    } else {
      frames = [{ transform: 'none' }, { transform: 'translateY(-5px) scale(1.07)', filter: 'brightness(1.5) drop-shadow(0 0 8px #fff6c0)', offset: 0.45 }, { transform: 'none' }];
    }
    t.animate(frames, { duration: dur, easing: 'ease-out' });
    // T3 伙伴第一次出手时亮相
    if (u.def.tier === 3 && !shown.has(side + ':' + uid)) {
      shown.add(side + ':' + uid);
      sweep(u.def.id, side, u.def.name);
    }
  }

  /**
   * 史诗登场：每场最多一次。开战前先在后台把这场打完，找出我方 MVP；
   * MVP 是史诗（★3 / 高塔史诗以上）才在它第一次出手时全屏切入。首领战改成首领阵里贡献最高的史诗。
   */
  /** 技能施放演出：全屏光环 + 技能名，短暂停顿（快进 / 跳过时只飘字） */
  function skillShow(side: Side, id: string) {
    const d = SKILL_MAP[id];
    if (!d) return;
    const ava = heroAva(side);
    floatText(ava, `${d.icon}${d.name}！`, 'f-trait');
    if (side === 0) { const bt = el.querySelector(`.sk-btn[data-sk="${id}"]`); bt?.classList.remove('cast'); void (bt as HTMLElement | null)?.offsetWidth; bt?.classList.add('cast'); }
    if (reduced || speed >= 4 || !started || done) return;
    const ov = document.createElement('div');
    ov.className = 'sk-cast side' + side;
    ov.style.setProperty('--skc', d.color);
    ov.innerHTML = `<i class="skx-ring"></i><i class="skx-ring r2"></i><div class="skx-ic">${skillIconHTML(d, IMAGES)}</div><div class="skx-name"><small>${side === 0 ? '我方' : '敌方'} · ${d.kind === 'active' ? '主动技能' : '技能'}</small><b>${esc(d.name)}</b>${(() => { const lv = (side === 0 ? o.player : o.enemy).skills?.find((x) => x.id === id)?.lv; return lv !== undefined ? `<em class="skx-desc">${esc(d.desc(lv))}</em>` : ''; })()}</div>`;
    el.appendChild(ov);
    stopUntil = Math.max(stopUntil, performance.now() + 650);
    audio.play('levelup');
    if (gl.ready) {
      const p = rel(ava);
      const c = parseInt(d.color.slice(1), 16);
      gl.flash(c, 0.35, 280);
      gl.emit({ tex: 'rays', tint: c, w: 300, add: true, x: p.x, y: p.y, keys: [{ s: 0.2, o: 0 }, { s: 1.3, r: 50, o: 0.9, at: 0.35 }, { s: 1.8, r: 110, o: 0 }], dur: 1000, ease: 'linear' });
      gl.emit({ tex: 'shock', tint: c, w: 140, add: true, x: p.x, y: p.y, delay: 200, keys: [{ s: 0.2, o: 1 }, { s: 3.4, o: 0 }], dur: 600 });
    }
    setTimeout(() => ov.classList.add('out'), 700);
    setTimeout(() => ov.remove(), 1100);
  }

  let epicCount = 0;
  const cutTarget = (() => {
    if (o.cutIn === false || reduced) return '';
    try {
      const pre = new Battle(o.player, o.enemy, o.seed);
      pre.runToEnd();
      const isEpic = (side: Side, uid: number) => {
        const pl = side === 0 ? o.player.board.find((x) => x.uid === uid) : o.enemy.board.find((x) => x.uid === uid) ?? o.enemy.phase2?.board.find((x) => x.uid === uid);
        return !!pl && (pl.qual !== undefined ? pl.qual >= 2 : pl.star >= 3);
      };
      const top = (side: Side) => [...pre.roster[side]].sort((x, y) => y.dmg + y.sup * 0.7 - (x.dmg + x.sup * 0.7))[0];
      const order: Side[] = o.boss ? [1, 0] : [0];
      for (const side of order) {
        const m = top(side);
        if (m && m.dmg + m.sup > 0 && isEpic(side, m.uid)) return 'e' + side + ':' + m.uid;
      }
    } catch { /* 预跑失败就不放 */ }
    return '';
  })();
  function epicCutIn(side: Side, uid: number): boolean {
    const u = b.unitByUid(side, uid);
    const t = tiles[side].get(uid);
    if (!u || !t || reduced || o.cutIn === false || speed >= 4 || epicCount >= 1 || 'e' + side + ':' + uid !== cutTarget) return false;
    const pl = (side === 0 ? o.player : b.phase2Used && side === 1 && o.enemy.phase2 ? o.enemy.phase2 : o.enemy).board.find((x) => x.uid === uid);
    const epic = pl ? (pl.qual !== undefined ? pl.qual >= 2 : pl.star >= 3) : false;
    const key = 'e' + side + ':' + uid;
    if (!epic || shown.has(key)) return false;
    shown.add(key);
    shown.add(side + ':' + uid); // 不再放普通的 T3 横扫
    epicCount++;
    const d = partnerDef(u.def.id);
    const img = IMAGES[d.id + '_full'] ?? IMAGES[d.id];
    const ov = document.createElement('div');
    ov.className = 'epic-cut side' + side;
    ov.innerHTML = `<i class="ec-band"></i><div class="ec-art">${img ? `<img src="${img}" alt="" draggable="false">` : artOrIcon(d.id, d.art, '', d.icon)}</div><div class="ec-name"><small>${pl?.qual !== undefined ? ['', '精良', '史诗', '传说'][pl.qual] : '史诗'}登场 · ${side === 0 ? '我方' : '敌方'}</small><b>${esc(d.name)}</b></div>`;
    el.appendChild(ov);
    stopUntil = Math.max(stopUntil, performance.now() + 1050);
    speedLines(side);
    audio.play('levelup');
    if (gl.ready) {
      const p = rel(t);
      const c = side === 0 ? 0xffd060 : 0xff7060;
      gl.emit({ tex: 'rays', tint: c, w: 260, add: true, x: p.x, y: p.y, keys: [{ s: 0.3, o: 0 }, { s: 1.2, r: 40, o: 0.9, at: 0.4 }, { s: 1.6, r: 90, o: 0 }], dur: 1100, ease: 'linear' });
      gl.emit({ tex: 'shock', tint: c, w: 110, add: true, x: p.x, y: p.y, delay: 820, keys: [{ s: 0.2, o: 1 }, { s: 3, o: 0 }], dur: 500 });
    }
    setTimeout(() => { ov.classList.add('out'); shake(1.6); }, 820);
    setTimeout(() => ov.remove(), 1150);
    return true;
  }

  /** 联动连线：A 激活引发 B 联动时，两张卡之间闪一道光链 */
  let linkN = 0;
  function linkLine(side: Side, from: number, to: number) {
    if (!gl.ready || reduced || speed >= 4 || busy(36)) return;
    const a = tiles[side].get(from), z = tiles[side].get(to);
    if (!a || !z) return;
    const p = rel(a), q = rel(z);
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const c = side === 0 ? 0x9be7ff : 0xffa090;
    const k = Math.min(speed, 2);
    gl.emit({ tex: 'line', tint: c, w: len, add: true, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, keys: [{ sx: 0.2, sy: 1.6, o: 0, r: ang }, { sx: 1, sy: 1.2, o: 0.95, r: ang, at: 0.25 }, { sx: 1, sy: 0.5, o: 0, r: ang }], dur: 420 / k });
    // 一颗光点沿链子跑过去
    gl.emit({ tex: 'glow', tint: 0xffffff, w: 26, add: true, x: p.x, y: p.y, ease: 'linear', keys: [{ s: 0.6, o: 1 }, { x: dx, y: dy, s: 1, o: 0.9 }], dur: 260 / k });
    gl.emit({ tex: 'ring', tint: c, w: 46, add: true, x: q.x, y: q.y, delay: 240 / k, keys: [{ s: 0.3, o: 1 }, { s: 1.4, o: 0 }], dur: 320 / k });
    linkN++;
  }

  /** 首领变身：黑屏 + 裂纹 + 新形态立绘逼近，战斗停一下 */
  function phaseCut() {
    if (reduced || speed >= 4) return;
    const p2 = o.enemy.phase2;
    if (!p2) return;
    const ov = document.createElement('div');
    ov.className = 'phase-cut';
    ov.innerHTML = `<svg class="pc-crack" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 0 L46 18 L55 30 L44 47 L53 60 L47 78 L52 100 M46 18 L30 25 L22 40 M55 30 L72 28 L84 16 M44 47 L28 58 L12 62 M53 60 L70 70 L90 74 M47 78 L34 90"/></svg>
      <div class="pc-ava">${avatarHTML(p2.art, p2.icon, '', p2.img ?? o.enemy.img)}</div><div class="pc-name"><small>第二形态 · 生命回满 · 伙伴强化</small><b>${esc(p2.name)}</b></div>`;
    el.appendChild(ov);
    stopUntil = Math.max(stopUntil, performance.now() + 1700);
    audio.play('explode');
    if (gl.ready) {
      const { w, h } = gl.size;
      gl.emit({ tex: 'rays', tint: 0xff3020, w: w * 1.3, add: true, x: w / 2, y: h * 0.32, keys: [{ s: 0.2, o: 0 }, { s: 1, r: 30, o: 0.85, at: 0.4 }, { s: 1.3, r: 70, o: 0 }], dur: 1600, ease: 'linear' });
      setTimeout(() => gl.flash(0xff4030, 0.45, 300), 1200);
    }
    setTimeout(() => { ov.classList.add('out'); shake(2.6); }, 1250);
    setTimeout(() => ov.remove(), 1700);
  }

  /** 终结一击：慢镜头 + 推近被击败的一方 + 裂屏，然后再出结算 */
  function finale(then: () => void) {
    const loser: Side | null = b.draw ? null : b.winner === 0 ? 1 : 0;
    if (reduced || speed >= 4 || loser === null) return then();
    const ava = heroAva(loser);
    const anims = el.getAnimations({ subtree: true });
    for (const a of anims) a.playbackRate = 0.25;
    gl.timeScale = 0.25;
    el.classList.add('finale', 'fl-side' + loser);
    const tag = document.createElement('div');
    tag.className = 'finale-tag side' + loser;
    tag.textContent = loser === 1 ? '击 败！' : '倒 下…';
    el.appendChild(tag);
    pulse(ava as HTMLElement, 'hurt big');
    setTimeout(() => {
      if (gl.ready) {
        const p = rel(ava);
        gl.emit({ tex: 'shock', tint: loser === 1 ? 0xffd060 : 0xff5040, w: 140, add: true, x: p.x, y: p.y, keys: [{ s: 0.2, o: 1 }, { s: 4, o: 0 }], dur: 700 });
        gl.emit({ tex: 'flare', tint: 0xffffff, w: 460, add: true, x: p.x, y: p.y, keys: [{ sx: 0.2, sy: 1.4, o: 1 }, { sx: 1.3, sy: 0.4, o: 0 }], dur: 500 });
      }
      pburst(ava, 'explode', 40);
      audio.play('explode');
    }, 250);
    setTimeout(() => {
      for (const a of el.getAnimations({ subtree: true })) a.playbackRate = 1;
      gl.timeScale = 1;
      shake(2.2);
      el.classList.remove('finale', 'fl-side' + loser);
      tag.remove();
      then();
    }, 1300);
  }

  /** 种族招牌特效（仅 WebGL）：龙息扫过、兽爪抓痕、毒雾蔓延、机械火花、灵体符环 */
  const sigAt = new Map<string, number>();
  function signature(side: Side, uid: number) {
    if (!gl.ready || reduced || speed >= 4 || busy(30)) return;
    const t = tiles[side].get(uid);
    const u = b.unitByUid(side, uid);
    if (!t || !u) return;
    const d = u.def;
    if (d.race === 'neutral') return;
    const key = side + ':' + uid, now = performance.now();
    // 节流：同一伙伴 1.6 秒内只放一次；低阶伙伴一半概率
    if (now - (sigAt.get(key) ?? -1e9) < 1600 / Math.min(speed, 2)) return;
    if ((d.tier ?? 1) < 2 && Math.random() < 0.5) return;
    sigAt.set(key, now);
    const kind = d.actions[0]?.kind ?? d.triggers?.find((x) => x.actions?.length)?.actions?.[0]?.kind;
    const hostile = kind === 'attack' || kind === 'burn' || kind === 'poison' || kind === 'detonate' || kind === 'freeze' || kind === 'slow';
    const a = rel(t), tg = rel(heroAva((1 - side) as Side));
    const k = Math.min(speed, 2);
    const dx = tg.x - a.x, dy = tg.y - a.y, ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const em = (spec: Parameters<FxGL['emit']>[0]) => gl.emit({ ...spec, dur: spec.dur / k, delay: (spec.delay ?? 0) / k });
    if (d.race === 'dragon' && hostile) {
      // 龙息：一道扇形火焰从伙伴喷向对面，再在落点横扫
      for (let i = 0; i < 9; i++) {
        const sp = (i - 4) * 0.06;
        const ex = dx * 0.9 - dy * sp, ey = dy * 0.9 + dx * sp;
        em({ tex: 'flame', tint: [0xff7a2a, 0xffb040, 0xff4a20][i % 3], w: 30 + i * 2, add: true, x: a.x, y: a.y, ease: 'out', delay: i * 22,
          keys: [{ s: 0.4, o: 0.9, r: ang + 90 }, { x: ex * 0.55, y: ey * 0.55, s: 1.3, o: 0.85, r: ang + 90, at: 0.55 }, { x: ex, y: ey, s: 2, o: 0, r: ang + 90 }], dur: 520 });
      }
      for (let i = 0; i < 5; i++) em({ tex: 'flame', tint: 0xffa040, w: 40, add: true, x: tg.x + (i - 2) * 26, y: tg.y + 6, delay: 380 + Math.abs(i - 2) * 50,
        keys: [{ s: 0.3, o: 0 }, { s: 1.2, o: 0.9, at: 0.3 }, { y: -26, s: 0.6, o: 0 }], dur: 520 });
    } else if (d.race === 'beast' && hostile) {
      // 兽爪：三道斜向抓痕
      for (let i = 0; i < 3; i++) em({ tex: 'slash', tint: i === 1 ? 0xffffff : 0xffd0a0, w: 90, add: true, x: tg.x + (i - 1) * 16, y: tg.y + (i - 1) * 4, delay: 230 + i * 55,
        keys: [{ sx: 0.1, sy: 0.9, o: 1, r: 62 }, { sx: 1.15, sy: 0.8, o: 1, r: 62, at: 0.35 }, { sx: 1.2, sy: 0.4, o: 0, r: 62 }], dur: 360 });
      em({ tex: 'glow', tint: 0xff6040, w: 80, add: true, x: tg.x, y: tg.y, delay: 260, keys: [{ s: 0.5, o: 0.6 }, { s: 1.4, o: 0 }], dur: 360 });
    } else if (d.race === 'plant' && (kind === 'poison' || kind === 'slow' || hostile)) {
      // 毒雾：落点一团绿雾慢慢向四周蔓开
      const c = kind === 'poison' ? [0x5fd35f, 0x9be05a, 0x3fa84a] : [0x9ad86a, 0xc8f080, 0x6fbf5a];
      for (let i = 0; i < 8; i++) {
        const r = Math.random() * Math.PI * 2, v = 30 + Math.random() * 40;
        em({ tex: 'glow', tint: c[i % 3], w: 50 + Math.random() * 30, add: true, x: tg.x, y: tg.y, delay: 260 + i * 40, ease: 'out',
          keys: [{ s: 0.3, o: 0 }, { x: Math.cos(r) * v * 0.5, y: Math.sin(r) * v * 0.4, s: 1.1, o: 0.55, at: 0.35 }, { x: Math.cos(r) * v, y: Math.sin(r) * v * 0.6 - 10, s: 1.8, o: 0 }], dur: 1100 });
      }
      for (let i = 0; i < 4; i++) em({ tex: 'bubble', tint: c[0], w: 12, add: true, x: tg.x + rnd(-24, 24), y: tg.y + rnd(-6, 10), delay: 400 + i * 90,
        keys: [{ s: 0.5, o: 0.9 }, { y: -30, s: 1, o: 0 }], dur: 700 });
    } else if (d.race === 'mech') {
      // 机械：枪口火花 + 一道电弧；命中处再迸一点火星
      const nx = dx / (Math.hypot(dx, dy) || 1), ny = dy / (Math.hypot(dx, dy) || 1);
      for (let i = 0; i < 8; i++) {
        const s2 = rnd(-0.7, 0.7), v = rnd(30, 60);
        const vx = (nx - ny * s2) * v, vy = (ny + nx * s2) * v;
        em({ tex: 'spark', tint: [0xffe07a, 0x9be7ff, 0xffffff][i % 3], w: 10, add: true, x: a.x, y: a.y, ease: 'out', keys: [{ o: 1 }, { x: vx, y: vy + 10, s: 0.4, o: 0 }], dur: 300 });
      }
      em({ tex: 'bolt', tint: 0x9be7ff, w: 44, add: true, x: a.x, y: a.y, keys: [{ s: 0.6, o: 1, r: ang }, { s: 1.1, o: 0, r: ang + 20 }], dur: 220 });
      if (hostile) for (let i = 0; i < 6; i++) em({ tex: 'spark', tint: 0xffd060, w: 9, add: true, x: tg.x, y: tg.y, delay: 260, ease: 'out',
        keys: [{ o: 1 }, { x: rnd(-40, 40), y: rnd(-30, 20), s: 0.3, o: 0 }], dur: 320 });
    } else if (d.race === 'spirit') {
      // 灵体：脚下一圈旋转符环 + 三颗环绕的光球
      em({ tex: 'ring', tint: 0xc8a0ff, w: 70, add: true, x: a.x, y: a.y, keys: [{ s: 0.4, o: 0, r: 0 }, { s: 1, o: 0.8, r: 90, at: 0.4 }, { s: 1.3, o: 0, r: 200 }], dur: 600, ease: 'linear' });
      for (let i = 0; i < 3; i++) {
        const keys: FxKey[] = [];
        for (let j = 0; j <= 4; j++) { const q = ((i / 3) + j / 4) * Math.PI * 2; keys.push({ x: Math.cos(q) * 28, y: Math.sin(q) * 16, o: j === 4 ? 0 : 0.9, s: 0.8 }); }
        em({ tex: 'orb', tint: 0xe0d0ff, w: 14, add: true, x: a.x, y: a.y, keys, dur: 600, ease: 'linear' });
      }
    }
  }

  // ───────── 命中特效：按种类生成粒子 ─────────
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  function part(x: number, y: number, cls: string, keys: FxKey[], dur: number, delay = 0) {
    const k = Math.min(speed, 2);
    const m = gl.ready ? PART_GL[cls] : undefined;
    if (m) {
      gl.emit({ tex: m[0], tint: m[1], w: m[2], add: m[3], x, y, keys, dur: dur / k, delay: delay / k });
      return;
    }
    const d = document.createElement('div');
    d.className = 'pt ' + cls;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    fx.appendChild(d);
    d.animate(keys.map(cssKey), { duration: dur / k, delay: delay / k, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }).onfinish = () => d.remove();
  }
  function flash(color: string) {
    if (reduced) return;
    const m = color.match(/(\d+),\s*(\d+),\s*(\d+)/);
    if (m && gl.flash((Number(m[1]) << 16) | (Number(m[2]) << 8) | Number(m[3]), 0.5, 260)) return;
    const d = document.createElement('div');
    d.className = 'screen-flash';
    d.style.background = color;
    fx.appendChild(d);
    d.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 260 }).onfinish = () => d.remove();
  }
  function impact(target: Element, kind: string, big = false) {
    if (reduced || speed >= 4 || busy(140)) return burst(target, 'pj-' + kind);
    const { x, y } = rel(target);
    const spray = (n: number, cls: string, dist: [number, number], size: [number, number], dur: number, up = 0) => {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2), r = rnd(dist[0], dist[1]), sc = rnd(size[0], size[1]);
        part(x, y, cls, [{ s: sc }, { x: Math.cos(a) * r, y: Math.sin(a) * r - up, s: sc * 0.3, o: 0 }], dur + rnd(-60, 80), rnd(0, 60));
      }
    };
    const ring = (cls: string, to = 2.2, dur = 420) => part(x, y, cls, [{ s: 0.2 }, { s: to, o: 0 }], dur);
    switch (kind) {
      case 'attack':
      case 'crit': {
        const n = kind === 'crit' || big ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const ang = -35 + i * (70 / Math.max(1, n - 1)) + rnd(-8, 8);
          part(x, y, 'slash' + (kind === 'crit' ? ' crit' : ''), [{ r: ang, sx: 0, sy: 1 }, { r: ang, sx: 1.1, sy: 1, at: 0.35 }, { r: ang, sx: 1.3, sy: 1, o: 0 }], 360, i * 50);
        }
        spray(kind === 'crit' ? 16 : 8, 'spark' + (kind === 'crit' ? ' gold' : ''), [24, kind === 'crit' ? 70 : 44], [0.6, 1.2], 420);
        // 命中光斑：横向的镜头光 + 一团柔光
        if (gl.ready) {
          gl.emit({ tex: 'flare', tint: kind === 'crit' ? 0xffd060 : 0xfff0c8, w: kind === 'crit' ? 150 : 90, add: true, x, y, keys: [{ sx: 0.3, sy: 1, o: 1 }, { sx: 1.3, sy: 0.6, o: 0 }], dur: 260 });
          gl.emit({ tex: 'glow', tint: kind === 'crit' ? 0xffb000 : 0xffe0a0, w: kind === 'crit' ? 90 : 60, add: true, x, y, keys: [{ s: 0.4, o: 0.8 }, { s: 1.2, o: 0 }], dur: 280 });
        }
        if (kind === 'crit') { ring('ring gold', 2.8, 480); flash('rgba(255,236,170,.9)'); shake(); }
        break;
      }
      case 'poison':
        ring('ring green', 1.8, 500);
        for (let i = 0; i < 7; i++) part(x + rnd(-22, 22), y + rnd(-6, 10), 'bubble', [{ s: rnd(0.4, 1), o: 0.95 }, { y: -rnd(30, 60), s: rnd(1, 1.6), o: 0 }], 700, i * 50);
        break;
      case 'burn':
        for (let i = 0; i < 9; i++) part(x + rnd(-24, 24), y + rnd(-4, 12), 'flame', [{ s: rnd(0.6, 1.2) }, { x: rnd(-10, 10), y: -rnd(36, 70), s: 0.2, o: 0 }], 650, i * 35);
        spray(6, 'spark ember', [20, 50], [0.5, 1], 600, 30);
        break;
      case 'detonate':
        ring('ring fire', 3.4, 520);
        ring('ring gold', 2.2, 380);
        spray(18, 'spark ember', [40, 100], [0.7, 1.4], 600);
        flash('rgba(255,140,60,.8)');
        shake();
        break;
      case 'freeze':
        ring('ring ice', 2, 480);
        spray(10, 'shard', [26, 60], [0.7, 1.3], 520);
        break;
      case 'slow':
        part(x, y, 'vortex', [{ s: 0.4, r: 0 }, { s: 1.6, r: 540, o: 0 }], 700);
        break;
      case 'haste':
        for (let i = 0; i < 6; i++) part(x + rnd(-18, 18), y + 18, 'streak', [{ sx: 1, sy: 0.2 }, { y: -rnd(36, 60), sx: 1, sy: 1.4, o: 0 }], 460, i * 40);
        break;
      case 'heal':
      case 'regen':
        ring('ring heal', 1.8, 520);
        for (let i = 0; i < 6; i++) part(x + rnd(-26, 26), y + rnd(-4, 14), 'plus', [{ s: 0.5, o: 0 }, { y: -14, s: 1.1, at: 0.3 }, { y: -rnd(40, 64), s: 0.8, o: 0 }], 800, i * 70);
        break;
      case 'shield':
        part(x, y, 'dome', [{ s: 0.3, o: 0 }, { s: 1.05, at: 0.35 }, { s: 1.25, o: 0 }], 700);
        break;
      default:
        burst(target, 'pj-' + kind);
    }
  }

  /** 伙伴头顶的小标签：说明这次闪光是怎么触发的 */
  function tag(t: HTMLElement | undefined, text: string, cls: string) {
    if (!t || reduced || speed >= 4) return;
    const p = rel(t);
    const d = document.createElement('div');
    d.className = 'tagfx ' + cls;
    d.textContent = text;
    d.style.left = p.x + 'px';
    d.style.top = p.y - rectOf(t).height / 2 / uiK() + 'px';
    fx.appendChild(d);
    d.animate([
      { transform: 'translate(-50%, 0) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%, -8px) scale(1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%, -10px) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translate(-50%, -22px) scale(.9)', opacity: 0 },
    ], { duration: 1100 / Math.min(speed, 2) }).onfinish = () => d.remove();
  }

  function pulse(e: HTMLElement | undefined, cls = 'pop') {
    if (!e) return;
    const list = cls.split(' ');
    // 受击类动画：先清掉上一次的全部变体
    if (list[0] === 'hurt') e.classList.remove('hurt', 'big', 'poison', 'burn');
    e.classList.remove(...list);
    // 不再用 offsetWidth 强制排版来重启动画（每次受击都会整页重排）：下一帧统一加回去
    restartLater(e, list);
  }


  function handle(ev: BattleEvent) {
    switch (ev.type) {
      case 'skill': {
        skillShow(ev.side, ev.id);
        break;
      }
      case 'skillPt': {
        if (ev.side === 0) { const pts = el.querySelector('.sk-pts'); pts?.classList.remove('gain'); void (pts as HTMLElement | null)?.offsetWidth; pts?.classList.add('gain'); floatText(heroAva(0), '技能点 +1', 'f-trait'); }
        break;
      }
      case 'trait': {
        if (!isTrait(ev.id)) break;
        const T = TRAITS[ev.id];
        floatText(heroAva(ev.side), `${T.icon}${T.name}！`, 'f-trait');
        // 每个首领技能第一次发动：横幅 + 一句说明，知道刚才发生了什么
        const key = `${ev.side}:${ev.id}`;
        if (!traitSeen.has(key)) {
          traitSeen.add(key);
          const bn = document.createElement('div');
          bn.className = 'banner trait';
          bn.innerHTML = `${T.icon} ${esc(T.name)}！<small>${esc(T.desc)}</small>`;
          el.appendChild(bn);
          setTimeout(() => bn.remove(), 2000);
          audio.play('levelup');
        }
        break;
      }
      case 'phase': {
        phaseCut();
        pburst(heroAva(1), 'explode', 70);
        // 首领第二形态：换上新阵容
        const p2 = o.enemy.phase2!;
        const g1 = el.querySelector('#g1') as HTMLElement;
        const tmp = document.createElement('div');
        tmp.innerHTML = gridHTML(p2.board, p2.cells ? new Set(p2.cells) : unlockedSet(2 + o.enemyLevel + 2), { battle: true, side: 1, id: 'g1', live: liveOf(1) });
        g1.replaceWith(tmp.firstElementChild as HTMLElement);
        tiles[1].clear();
        rectCache.clear();
        el.querySelectorAll<HTMLElement>('#g1 .tile').forEach((t) => tiles[1].set(Number(t.dataset.uid), t));
        grids[1] = el.querySelector('#g1') as HTMLElement;
        (bars[1].querySelector('.h-name') as HTMLElement).innerHTML = `${esc(p2.name)} <small>第二形态</small>`;
        // 第二形态还没有专属立绘：头像换成暗红滤镜 + 光环，和本体区分开
        bars[1].classList.add('p2');
        // 有第二形态专属图（<首领图>_p2）就换上，没有就只用滤镜区分
        const p2k = p2.img === 'boss_tower_z6' ? 'boss_extinguisher_p2' : p2.img ? `${p2.img}_p2` : '';
        if (p2k && IMAGES[p2k]) { (heroAva(1) as HTMLElement).innerHTML = avatarHTML(p2.art, p2.icon, '', p2k); bars[1].classList.add('p2art'); }
        const bn = document.createElement('div');
        bn.className = 'banner phase2';
        bn.textContent = '第二形态！';
        el.appendChild(bn);
        setTimeout(() => bn.remove(), 1800);
        audio.play('levelup');
        if (!reduced) el.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 300, iterations: 2 });
        // 第二形态应对：迎击 / 固守二选一（选之前战斗暂停；跳过 / 回放时自动选）
        if (!o.replay && !done && b.canStance()) askStance();
        break;
      }
      case 'stance': {
        const atk = ev.id === 'stance_atk';
        const bn = document.createElement('div');
        bn.className = 'banner trait';
        bn.innerHTML = `${atk ? '⚔️ 迎击！' : '🛡️ 固守！'}<small>${atk ? `${STANCE.atkSecs} 秒内全体效果 +${STANCE.atkPct}%` : `获得最大生命 ${STANCE.defShieldPct}% 护甲，剧毒 / 燃烧减半`}${ev.auto ? '（自动）' : ''}</small>`;
        el.appendChild(bn);
        setTimeout(() => bn.remove(), 1800);
        pulse(heroAva(0) as HTMLElement, 'buffed');
        break;
      }
      case 'activate':
        if (!ev.via) epicCutIn(ev.side, ev.uid);
        act(ev.side, ev.uid);
        if (ev.src !== undefined) linkLine(ev.side, ev.src, ev.uid);
        signature(ev.side, ev.uid);
        if (ev.via) tag(tiles[ev.side].get(ev.uid), ev.via === 'chain' ? '联动' : '连发', ev.via === 'chain' ? 'chain' : 'recast');
        break;
      case 'note': {
        const cond = ['独行', '有巨物', '纯血', '背水'].includes(ev.text);
        tag(tiles[ev.side].get(ev.uid), cond ? '✦' + ev.text : ev.text, cond ? 'cond' : 'buff');
        pulse(tiles[ev.side].get(ev.uid), cond ? 'cond-on' : 'buffed');
        break;
      }
      case 'enchant': {
        const t = tiles[ev.side].get(ev.uid);
        pulse(t, 'ench-fire');
        tag(t, ENCHANT_BASE[ev.kind].icon + ENCHANT_BASE[ev.kind].name.replace('附魔', ''), 'ench');
        break;
      }
      case 'destroy': {
        const t = tiles[ev.side].get(ev.uid);
        if (!t) break;
        audio.play(ev.reason === 'expire' ? 'spawn' : 'explode');
        burst(t, ev.reason === 'expire' ? 'pj-haste' : 'pj-burn');
        floatText(t, ev.reason === 'expire' ? '孵化！' : '自毁！', ev.reason === 'expire' ? 'f-haste' : 'f-burn');
        t.classList.add('dying');
        tiles[ev.side].delete(ev.uid);
        setTimeout(() => t.remove(), 450);
        break;
      }
      case 'spawn': {
        const holder = document.createElement('div');
        holder.innerHTML = tileHTML({ uid: ev.uid, defId: ev.defId, star: ev.star, r: ev.r, c: ev.c } as never, { battle: true, side: ev.side });
        const t = holder.firstElementChild as HTMLElement;
        t.classList.add('spawning');
        grids[ev.side].appendChild(t);
        tiles[ev.side].set(ev.uid, t);
        rectCache.clear();
        setTimeout(() => audio.play('spawn'), 200);
        break;
      }
      case 'damage': {
        const target = heroAva(ev.side);
        const txt = (ev.crit ? '暴击 ' : '') + '-' + ev.amount + (ev.blocked ? ` (挡${ev.blocked})` : '');
        const cls = (ev.amount >= b.heroes[ev.side].maxHp * 0.04 ? 'f-hero ' : '') + (ev.kind === 'attack' ? (ev.crit ? 'f-crit' : 'f-dmg') : ev.kind === 'poison' ? 'f-poison' : ev.kind === 'burn' ? 'f-burn' : ev.kind === 'detonate' ? 'f-burn f-det' : 'f-fatigue') + numTier(ev.amount, ev.side);
        if (ev.side === 1 && ev.kind === 'attack' && ev.amount > 0) comboHit();
        const src = ev.from !== undefined ? tiles[(1 - ev.side) as Side].get(ev.from) : undefined;
        const big = ev.amount >= b.heroes[ev.side].maxHp * 0.08;
        if (ev.from !== undefined && (ev.crit || ev.kind === 'detonate')) {
          const u = b.unitByUid((1 - ev.side) as Side, ev.from);
          if (u) sweep(u.def.id, (1 - ev.side) as Side, ev.crit ? '暴击！' : '引爆！');
        }
        if (src && ev.kind === 'attack') {
          projectile(src, target, ev.crit ? 'pj-crit' : 'pj-attack', () => {
            audio.play(ev.crit ? 'crit' : 'hit');
            floatText(target, txt, cls);
            pulse(bars[ev.side] as HTMLElement, 'hit');
            pulse(target as HTMLElement, big || ev.crit ? 'hurt big' : 'hurt');
            const huge = ev.amount >= b.heroes[ev.side].maxHp * 0.15;
            if (huge) ultimate(target, ev.side, ev.crit ? 0xffc040 : 0xffe0b0);
            if (big) { shake(1.3); chroma([bars[ev.side] as HTMLElement]); }
            if (ev.crit) { pburst(target, 'gold', 22); critFlash((1 - ev.side) as Side); }
            if (ev.crit || ev.amount >= b.heroes[ev.side].maxHp * 0.12) hitStop(ev.amount >= b.heroes[ev.side].maxHp * 0.2 ? 150 : 90);
          });
        } else if (ev.amount > 0 || ev.blocked > 0) {
          floatText(target, txt, cls);
          if (ev.amount > 0) pulse(target as HTMLElement, ev.kind === 'poison' ? 'hurt poison' : ev.kind === 'burn' ? 'hurt burn' : 'hurt');
          if (ev.kind === 'attack') audio.play('hit');
          if (ev.kind === 'detonate') {
            if (!(ev.amount >= b.heroes[ev.side].maxHp * 0.1 && ultimate(target, ev.side, 0xff7a30))) { audio.play('explode'); hitStop(120); }
            impact(target, 'detonate'); pburst(target, 'explode', 40);
          }
          else if (big && (ev.kind === 'poison' || ev.kind === 'burn')) { impact(target, ev.kind); pburst(target, ev.kind === 'burn' ? 'fire' : 'poison', 18); }
        }
        break;
      }
      case 'apply': {
        const src = tiles[ev.kind === 'poison' || ev.kind === 'burn' ? ((1 - ev.side) as Side) : ev.side].get(ev.from);
        const target = heroAva(ev.side);
        const label = { poison: '剧毒', burn: '燃烧', regen: '恢复', shield: '护甲' }[ev.kind];
        const cls = { poison: 'f-poison', burn: 'f-burn', regen: 'f-heal', shield: 'f-shield' }[ev.kind];
        if (src && (ev.kind === 'poison' || ev.kind === 'burn')) {
          const k = ev.kind;
          projectile(src, target, 'pj-' + k, () => {
            audio.play(k);
            floatText(target, `+${ev.amount} ${label}`, cls);
          });
        } else {
          audio.play(ev.kind === 'shield' ? 'shield' : 'heal');
          floatText(target, `+${ev.amount} ${label}`, cls);
          impact(target, ev.kind);
        }
        break;
      }
      case 'heal':
        if (ev.amount > 0) floatText(heroAva(ev.side), '+' + ev.amount, ev.regen ? 'f-heal small' : 'f-heal');
        if (!ev.regen) {
          impact(heroAva(ev.side), 'heal');
          audio.play('heal');
        }
        break;
      case 'unitFx': {
        const srcSide = ev.kind === 'haste' ? ev.side : ((1 - ev.side) as Side);
        const src = tiles[srcSide].get(ev.from);
        const tgt = tiles[ev.side].get(ev.target);
        if (!tgt) break;
        // 韧性：刚被控过的伙伴受控时间更短，飘字里标出来
        const tu = ev.kind === 'haste' ? undefined : b.roster[ev.side].find((x) => x.uid === ev.target);
        const tenBefore = tu ? Math.max(0, tu.tenacity - TENACITY_GAIN) : 0;
        // ⚡充能（v2.5）：给自己加速——冷却条闪光跳格
        const charge = ev.kind === 'haste' && ev.from === ev.target;
        const label = charge ? `⚡充能 ${ev.secs}s` : { haste: `加速 ${ev.secs}s`, slow: `减速 ${ev.secs}s`, freeze: `冰冻 ${ev.secs}s` }[ev.kind] + (tenBefore >= 5 ? ` (韧性-${Math.round(Math.min(TENACITY_MAX, tenBefore))}%)` : '');
        const kind = ev.kind;
        const go = () => {
          audio.play(kind);
          floatText(tgt, label, charge ? 'f-charge' : 'f-' + kind);
          if (charge) pulse(tgt, 'charged');
        };
        if (src && src !== tgt) projectile(src, tgt, 'pj-' + ev.kind, go);
        else go();
        break;
      }
    }
  }

  function statusHTML(side: Side) {
    const h = b.heroes[side];
    const chips: string[] = [];
    if (h.shield > 0) chips.push(`<span class="chip c-shield">${emIcon('shield')}${h.shield}</span>`);
    if (h.poison > 0) chips.push(`<span class="chip c-poison">${emIcon('skull')}${h.poison}</span>`);
    if (h.burn > 0) chips.push(`<span class="chip c-burn">${emIcon('fire')}${h.burn}</span>`);
    if (h.regen > 0) chips.push(`<span class="chip c-heal">✚${h.regen}</span>`);
    if (h.grievousUntil > b.t && h.grievous > 0) chips.push(`<span class="chip c-grievous" title="重伤：受到的治疗 / 恢复 -${h.grievous}%">💔${h.grievous}%</span>`);
    const rs = ([['poison', '抗毒', emIcon('antitox')], ['burn', '抗火', emIcon('antifire')], ['ctrl', '抗控', emIcon('antictrl')]] as const).map(([k, n, ic]) => [b.resistOf(side, k), n, ic] as const).filter(([v]) => v > 0);
    for (const [v, n, ic] of rs) chips.push(`<span class="chip c-res" title="${n} ${v}%：受到的${n === '抗控' ? '冰冻 / 减速时间' : n === '抗毒' ? '剧毒伤害' : '燃烧伤害'} -${v}%">${ic}${v}</span>`);
    // 首领技能（已发动的一次性技能变暗）
    const lo = side === 0 ? o.player : b.phase2Used ? o.enemy.phase2 ?? o.enemy : o.enemy;
    return chips.join('') + traitChipsHTML(lo.traits).replace(/class="h-trait" title="([^"]*)">([^<]*)/g, (m, t, txt) => (Object.values(TRAITS).some((T) => txt.includes(T.name) && h.trUsed.has(T.id)) ? `class="h-trait used" title="${t}">${txt}` : m));
  }

  const lastStatus = ['', ''];
  const tileParts = new WeakMap<Element, { dim: HTMLElement | null; line: HTMLElement | null; gem: HTMLElement | null; chips: { i: number; b: HTMLElement | null }[]; cdp: number; flags: number }>();
  const skBar = el.querySelector('.sk-bar') as HTMLElement | null;
  let skShown = '';
  function updateSkills() {
    if (!skBar) return;
    const k = b.sk[0];
    const key = k.pts + '|' + (b.over ? 1 : 0);
    if (key === skShown) return;
    skShown = key;
    skBar.querySelectorAll('.sk-pts i').forEach((p, i) => { (p as HTMLElement).className = i < k.pts ? 'on' : ''; (p as HTMLElement).hidden = i >= Math.max(2, k.pts + k.gainsLeft + k.used) ; });
    skBar.querySelectorAll('.sk-btn').forEach((bt) => bt.classList.toggle('ready', k.pts >= 1 && !b.over && !o.replay));
  }
  let timeShown = '';
  const hpShown: string[] = ['', ''];
  const hpEls = bars.map((bar) => ({ fill: bar.querySelector('.hp-fill') as HTMLElement, chip: bar.querySelector('.hp-chip') as HTMLElement, txt: bar.querySelector('.hp-txt') as HTMLElement }));
  function update() {
    updateSkills();
    const tTxt = b.t.toFixed(1) + 's' + (b.t >= FATIGUE_START ? ' · 疲劳' : '');
    if (tTxt !== timeShown) { timeShown = tTxt; timeEl.textContent = tTxt; timeEl.classList.toggle('warn', b.t >= FATIGUE_START); }
    for (const side of [0, 1] as Side[]) {
      const h = b.heroes[side];
      const bar = bars[side];
      const pct = Math.max(0, h.hp) / h.maxHp;
      if (side === 1 && lootPer && !b.phase2Used) {
        const lit = Math.min(5, Math.floor((1 - pct) * 5 + 1e-9));
        while (lootLit < lit) {
          const pip = bar.querySelector(`.lp[data-i="${lootLit}"]`) as HTMLElement | null;
          pip?.classList.add('on');
          lootLit++;
          audio.play('coin');
        }
      }
      const hpKey = h.hp + '/' + h.maxHp;
      if (hpShown[side] !== hpKey) {
        hpShown[side] = hpKey;
        const hb = hpEls[side];
        // 血条用 scaleX 缩放（原来改 width + 过渡动画，每帧都要整页重新排版）
        const sx = `scaleX(${pct.toFixed(4)})`;
        hb.fill.style.transform = sx;
        hb.chip.style.transform = sx;
        hb.txt.textContent = `${Math.max(0, h.hp)} / ${h.maxHp}`;
        const mh = midHp[side];
        if (mh) { mh.i.style.transform = sx; setText(mh.b, String(Math.max(0, h.hp))); mh.box.classList.toggle('low', pct < 0.3); }
      }
      const st = statusHTML(side);
      if (st !== lastStatus[side]) {
        (bar.querySelector('.h-status') as HTMLElement).innerHTML = st;
        lastStatus[side] = st;
      }
      for (const u of b.units[side]) {
        const t = tiles[side].get(u.uid);
        if (!t) continue;
        const cd = b.cdOf(u);
        let parts = tileParts.get(t);
        if (!parts) {
          parts = { dim: t.querySelector('.cds-dim'), line: t.querySelector('.cds-line'), gem: t.querySelector('.t-gem:not(.txt)'), chips: [...t.querySelectorAll<HTMLElement>('.chip-st[data-i]')].map((c) => ({ i: Number(c.dataset.i), b: c.querySelector('b') as HTMLElement | null })), cdp: -1, flags: -1 };
          tileParts.set(t, parts);
        }
        // 只在数值真的变了才写 DOM：冷却进度按 0.5% 取整，写在扫描线自己身上（只触发合成，不重绘整张卡）
        if (u.baseCd !== undefined && parts.dim && parts.line) {
          const pr = Math.round(Math.max(0, Math.min(1, u.prog / cd)) * 200);
          if (pr !== parts.cdp) {
            parts.cdp = pr;
            parts.dim.style.transform = `scaleY(${(1 - pr / 200).toFixed(3)})`;
            parts.line.style.transform = `translateY(${(pr / 2).toFixed(1)}%)`;
          }
        }
        const flags = (u.frozen > 0 ? 1 : 0) | (u.slowedFx > 0 ? 2 : 0) | (u.hastedFx > 0 ? 4 : 0) | (u.baseCd !== undefined && !u.dead && u.frozen <= 0 && u.prog / cd >= 0.85 ? 8 : 0);
        if (flags !== parts.flags) {
          parts.flags = flags;
          t.classList.toggle('frozen', (flags & 1) > 0);
          t.classList.toggle('slowed', (flags & 2) > 0);
          t.classList.toggle('hasted', (flags & 4) > 0);
          t.classList.toggle('ready', (flags & 8) > 0);
        }
        // 实时数值：冷却、每个效果的数值
        if (parts.gem && u.baseCd !== undefined) setText(parts.gem, String(cd));
        for (const c of parts.chips) {
          const a = u.actions[c.i];
          if (a && c.b) setText(c.b, chipText(a.kind, b.valueOf(u, a), a.hits));
        }
      }
    }
  }

  function flush() {
    while (evIdx < b.events.length) handle(b.events[evIdx++]);
  }

  let last = performance.now();
  let acc = 0;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (now < stopUntil) {
      raf = requestAnimationFrame(frame);
      return;
    }
    if (comboShown && b.t - comboT > 1.2) { comboShown = 0; comboEl().hidden = true; }
    if (started && !done && !paused && !userPaused) {
      acc += dt * speed;
      let n = 0;
      while (acc >= TICK && !b.over && n < 200) {
        b.step();
        acc -= TICK;
        n++;
      }
      flush();
      update();
      if (b.over) {
        if (!finaleOn) { finaleOn = true; finale(finish); }
        return;
      }
    }
    raf = requestAnimationFrame(frame);
  }

  let finaleOn = false;
  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    const won = b.winner === 0;
    const res = el.querySelector('.bresult') as HTMLElement;
    const rnd = Math.round;
    // 统计：所有出场过的伙伴（含阵亡、第二形态前的阵容），按造成的伤害排序
    const tops = ([0, 1] as Side[]).map((sd) => b.roster[sd].filter((u) => u.dmg >= 0.5 || u.sup > 0 || u.activations > 0).sort((x, y) => y.dmg - x.dmg || y.sup - x.sup));
    // 每一方受到的伤害按来源分类（攻击 / 燃烧 / 剧毒 / 引爆 / 反伤 / 疲劳）
    const taken = [{} as Record<string, number>, {} as Record<string, number>];
    for (const ev of b.events) if (ev.type === 'damage') taken[ev.side][ev.kind] = (taken[ev.side][ev.kind] ?? 0) + ev.amount;
    const KN: Record<string, string> = { attack: '⚔攻击', burn: '🔥燃烧', poison: '☠剧毒', detonate: '💥引爆', reflect: '↩反伤', fatigue: '⌛疲劳' };
    let maxDealt = 1;
    const row = (u: UnitState, i: number) => {
      const d = partnerDef(u.def.id);
      const k = d.actions[0]?.kind ?? 'passive';
      const sup = rnd(u.sup);
      return `<div class="st-row sk-${k}${u.dead ? ' dead' : ''}" style="animation-delay:${0.35 + Math.min(i, 8) * 0.06}s"><span class="st-ava">${artOrIcon(d.id, d.art, '', d.icon)}</span><span class="st-name">${esc(d.name)}${u.star > 1 ? ` <small>${['', '普通', '精良', '史诗'][u.star]}</small>` : ''}${u.dead || sup ? `<em>${u.dead ? '阵亡 ' : ''}${sup ? '治疗/护甲 ' + sup : ''}</em>` : ''}</span><span class="st-bar"><i style="width:${(u.dmg / maxDealt) * 100}%"></i></span><span class="st-num">${rnd(u.dmg)}</span><span class="st-act">×${u.activations}</span></div>`;
    };
    const rowsOf = (sd: Side) => {
      const list = tops[sd];
      const hd = rnd(b.heroDmg[sd]);
      maxDealt = Math.max(1, hd, ...list.map((u) => u.dmg));
      const foe = (1 - sd) as Side;
      const tk = Object.entries(taken[foe]).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
      const total = tk.reduce((n, [, v]) => n + v, 0);
      const head = `<p class="st-sum">对${sd === 0 ? '敌方' : '我方'}共造成 <b>${total}</b> 伤害：${tk.map(([k, v]) => `${KN[k] ?? k} ${v}`).join(' · ') || '无'}</p>`;
      const heroRow = hd > 0 ? `<div class="st-row sk-hero"><span class="st-ava">${avatarHTML((sd === 0 ? o.player : o.enemy).art, (sd === 0 ? o.player : o.enemy).icon, '', (sd === 0 ? o.player : o.enemy).img)}</span><span class="st-name">主角 · 秘宝<em>开局燃烧 / 剧毒、反伤等</em></span><span class="st-bar"><i style="width:${(hd / maxDealt) * 100}%"></i></span><span class="st-num">${hd}</span><span class="st-act"></span></div>` : '';
      const body = list.map(row);
      // 主角行按伤害插到对应位置
      if (heroRow) {
        const pos = list.findIndex((u) => u.dmg < hd);
        body.splice(pos < 0 ? body.length : pos, 0, heroRow);
      }
      return head + (body.join('') || '<p>没有伙伴上阵</p>');
    };
    // 一句话归因：首领技能挡掉了多少、谁是主力输出、输在哪里
    const insights = (() => {
      const out: string[] = [];
      const TP: Record<string, (n: number) => string> = {
        emberHide: (n) => `挡掉了你 ${n} 点燃烧伤害`, venomHide: (n) => `挡掉了你 ${n} 点剧毒伤害`, ironHide: (n) => `挡掉了你 ${n} 点攻击伤害`,
        mirror: (n) => `挡掉了你 ${n} 点反伤`, quench: (n) => `熄灭了你 ${n} 层燃烧`, antidote: (n) => `解除了你 ${n} 层剧毒`,
        purify: (n) => `清掉了你 ${n} 层燃烧 / 剧毒`, bulwark: (n) => `让对方多了 ${n} 点护甲`, lastStand: (n) => `让对方多了 ${n} 点护甲`,
        wither: (n) => `削减了你 ${n} 点治疗`, sunder: (n) => `削减了你 ${n} 点护甲`, regrowth: (n) => `让对方恢复了 ${n} 生命`,
      };
      const ts = Object.entries(b.traitStats[1]).filter(([id]) => TP[id] && isTrait(id)).sort((x, y) => y[1] - x[1]);
      if (ts.length && ts[0][1] >= Math.max(20, o.enemy.maxHp * 0.04)) out.push(`首领技能 ${TRAITS[ts[0][0] as keyof typeof TRAITS].icon}「${TRAITS[ts[0][0] as keyof typeof TRAITS].name}」${TP[ts[0][0]](Math.round(ts[0][1]))}`);
      // 抗性 / 重伤：数额明显时说一句
      const foeRes = (b.traitStats[1].resPoison ?? 0) + (b.traitStats[1].resBurn ?? 0);
      if (foeRes >= Math.max(30, o.enemy.maxHp * 0.06)) out.push(`对方的抗性挡掉了你 ${Math.round(foeRes)} 点${(b.traitStats[1].resPoison ?? 0) >= (b.traitStats[1].resBurn ?? 0) ? '剧毒' : '燃烧'}伤害`);
      const gr = b.traitStats[0].grievous ?? 0;
      if (gr >= 30) out.push(`你的重伤削减了对方 ${Math.round(gr)} 点治疗`);
      const mine = b.roster[0].filter((u) => u.dmg > 0).sort((x, y) => y.dmg - x.dmg);
      const tot = mine.reduce((n, u) => n + u.dmg, 0) + b.heroDmg[0];
      if (mine.length && tot > 0) {
        const p = Math.round((mine[0].dmg / tot) * 100);
        out.push(p >= 40 ? `你 ${p}% 的伤害来自${partnerDef(mine[0].def.id).name}` : `伤害比较分散，最高的是${partnerDef(mine[0].def.id).name}（${p}%）`);
      }
      if (!won) {
        const foeTop = b.roster[1].filter((u) => u.dmg > 0).sort((x, y) => y.dmg - x.dmg)[0];
        if (b.t >= FATIGUE_START) out.push('战斗拖进了疲劳阶段，输出不够快');
        else if (foeTop) out.push(`对方主力是${partnerDef(foeTop.def.id).name}（${Math.round(foeTop.dmg)} 伤害）`);
      }
      return out.slice(0, 2);
    })();
    // 败因：输了时列出对方谁打得最狠、发动了哪些首领技能、我方谁几乎没出力——下次知道改哪里
    const lossWhy = (() => {
      if (won) return [] as string[];
      const out: string[] = [];
      const foe = b.roster[1].filter((u) => u.dmg > 0).sort((x, y) => y.dmg - x.dmg);
      const foeTot = foe.reduce((n, u) => n + u.dmg, 0) + b.heroDmg[1];
      if (foe.length && foeTot > 0) out.push(`🗡 对方输出最高：${foe.slice(0, 2).map((u) => `${partnerDef(u.def.id).name}（${Math.round((u.dmg / foeTot) * 100)}%）`).join('、')}`);
      const fired = [...new Set(b.events.filter((e) => e.type === 'trait' && e.side === 1).map((e) => (e as { id: string }).id))].filter(isTrait);
      if (fired.length) out.push(`💢 首领技能发动了：${fired.map((id) => `${TRAITS[id].icon}${TRAITS[id].name}`).join('、')}`);
      if (b.phase2Used) out.push('🔁 对方进入了第二形态，第一管血打空后又满血复活——要留足后劲');
      const idle = b.roster[0].filter((u) => u.dmg + u.sup < 1 && u.activations <= 1);
      if (idle.length) out.push(`💤 我方几乎没出力：${idle.slice(0, 3).map((u) => partnerDef(u.def.id).name).join('、')}${idle.length > 3 ? ` 等 ${idle.length} 个` : ''}（可能被冻结 / 冷却太长 / 联动没触发）`);
      const hp1 = Math.max(0, b.heroes[1].hp) / b.heroes[1].maxHp;
      if (hp1 > 0 && hp1 <= 0.15) out.push(`🩸 只差一点：对方只剩 ${Math.round(hp1 * 100)}% 生命，稍微强一点就能赢`);
      return out.slice(0, 4);
    })();
    // 战斗过程：大额伤害、形态变化、首领技能、伙伴毁灭，附带当时剩余血量
    const logHTML = () => {
      const nameOf = (sd: Side, uid?: number) => {
        if (uid === undefined) return sd === 0 ? o.player.name : o.enemy.name;
        const u = b.roster[sd].find((x) => x.uid === uid);
        return u ? partnerDef(u.def.id).name : '伙伴';
      };
      const maxHp = [o.player.maxHp, o.enemy.maxHp];
      const hp = [...maxHp];
      const KV: Record<string, string> = { attack: '攻击', burn: '燃烧', poison: '剧毒', detonate: '引爆', reflect: '反伤', fatigue: '疲劳' };
      const lines: string[] = [];
      const sizes: number[] = []; // 每行的伤害量（行太多时只保留最大的）
      const at = (t: number) => `<i>${t.toFixed(1)}s</i>`;
      const hpTag = (sd: Side) => `<small>${sd === 0 ? '我方' : '敌方'}剩 ${Math.max(0, Math.round(hp[sd]))}/${maxHp[sd]}</small>`;
      // 同一时刻、同一来源、同一类的跳伤合并
      let merge: { key: string; idx: number; amount: number } | null = null;
      for (const ev of b.events) {
        if (ev.type === 'damage') {
          hp[ev.side] -= ev.amount;
          const sd = (1 - ev.side) as Side;
          const big = ev.amount >= Math.max(5, maxHp[ev.side] * 0.04) || ev.kind === 'detonate' && ev.amount >= 20;
          const key = `${ev.t.toFixed(2)}|${ev.side}|${ev.from}|${ev.kind}`;
          if (merge && merge.key === key) {
            merge.amount += ev.amount;
            sizes[merge.idx] = merge.amount;
            lines[merge.idx] = `<li class="lg-${ev.side === 1 ? 'me' : 'foe'}">${at(ev.t)}<b>${esc(ev.from !== undefined ? nameOf(sd, ev.from) : nameOf(sd))}</b> ${KV[ev.kind]} <em>${merge.amount}</em>${ev.crit ? ' 暴击' : ''} ${hpTag(ev.side)}</li>`;
            continue;
          }
          if (!big) { merge = null; continue; }
          merge = { key, idx: lines.length, amount: ev.amount };
          sizes[lines.length] = ev.amount;
          lines.push(`<li class="lg-${ev.side === 1 ? 'me' : 'foe'}">${at(ev.t)}<b>${esc(ev.from !== undefined ? nameOf(sd, ev.from) : nameOf(sd))}</b> ${KV[ev.kind]} <em>${ev.amount}</em>${ev.crit ? ' 暴击' : ''} ${hpTag(ev.side)}</li>`);
        } else if (ev.type === 'heal') {
          hp[ev.side] = Math.min(maxHp[ev.side], hp[ev.side] + ev.amount);
        } else if (ev.type === 'phase') {
          merge = null;
          maxHp[ev.side] = o.enemy.phase2?.maxHp ?? maxHp[ev.side];
          hp[ev.side] = maxHp[ev.side];
          lines.push(`<li class="lg-key">${at(ev.t)}<b>${esc(ev.name)}</b> 第一形态被击倒，满血进入第二形态（${maxHp[ev.side]} 血）</li>`);
        } else if (ev.type === 'stance') {
          merge = null;
          lines.push(`<li class="lg-key">${at(ev.t)}我方选择 <b>${ev.id === 'stance_atk' ? '⚔️迎击' : '🛡️固守'}</b>${ev.auto ? '（自动）' : ''}</li>`);
        } else if (ev.type === 'trait') {
          merge = null;
          const T = isTrait(ev.id) ? TRAITS[ev.id] : null;
          if (T) lines.push(`<li class="lg-key">${at(ev.t)}首领技能 <b>${T.icon}${esc(T.name)}</b> 发动</li>`);
        } else if (ev.type === 'destroy') {
          merge = null;
          lines.push(`<li>${at(ev.t)}${ev.side === 0 ? '我方' : '敌方'} <b>${esc(nameOf(ev.side, ev.uid))}</b> ${ev.reason === 'durability' ? '耐久耗尽' : '消散'}</li>`);
        } else if (ev.type === 'end') {
          lines.push(`<li class="lg-key">${at(ev.t)}战斗结束：${ev.draw ? '同归于尽' : ev.winner === 0 ? '我方胜利' : '我方失败'}</li>`);
        }
      }
      // 太长时只保留伤害最大的 60 条（形态变化、技能、结束等关键行总是保留）
      const MAX = 60;
      let keep = lines.map((_, i) => i);
      const dmgIdx = keep.filter((i) => sizes[i] !== undefined);
      if (dmgIdx.length > MAX) {
        const cut = [...dmgIdx].sort((x, y) => sizes[y] - sizes[x])[MAX - 1];
        const min = sizes[cut];
        keep = keep.filter((i) => sizes[i] === undefined || sizes[i] >= min);
      }
      return `<p class="st-sum">关键过程：单次伤害超过对方血量 4% 的都列出来${dmgIdx.length > MAX ? `（太多了，只显示最大的 ${MAX} 次）` : ''}。想看动画可以点"回放"，选 ×¼ 慢放。</p><ol class="b-log">${keep.map((i) => lines[i]).join('') || '<li>没有大额伤害</li>'}</ol>`;
    };
    const side = (l: Loadout, h: { hp: number; maxHp: number }, cls: string) =>
      `<div class="br-side ${cls}${h.hp <= 0 ? ' dead' : ''}">${avatarHTML(l.art, l.icon, 'br-ava', l.img)}<b>${esc(l.name)}</b><span class="br-hp"><i style="width:${Math.max(0, h.hp / h.maxHp) * 100}%"></i></span><small>${Math.max(0, h.hp)} / ${h.maxHp}</small></div>`;
    // 本场 MVP：我方伤害 + 治疗/护甲最高的伙伴
    const mvp = [...b.roster[0]].sort((x, y) => y.dmg + y.sup * 0.7 - (x.dmg + x.sup * 0.7))[0];
    const mvpHTML = mvp && mvp.dmg + mvp.sup > 0 ? (() => {
      const d = partnerDef(mvp.def.id);
      const img = IMAGES[d.id + '_full'] ?? IMAGES[d.id];
      const full = !!IMAGES[d.id + '_full'];
      return `<div class="mvp-card${full ? ' big' : ''}">${img ? `<img src="${img}" alt="" draggable="false">` : `<span class="mvp-ic">${artOrIcon(d.id, d.art, '', d.icon)}</span>`}<div class="mvp-txt"><span class="mvp-tag">MVP</span><b>${esc(d.name)}</b><small>伤害 ${rnd(mvp.dmg)}${mvp.sup >= 1 ? ` · 治疗/护甲 ${rnd(mvp.sup)}` : ''} · 出手 ${mvp.activations} 次</small></div></div>`;
    })() : '';
    // 伤害曲线：双方累计造成的伤害随时间变化
    const curveHTML = (() => {
      const T = Math.max(1, b.t);
      const pts: [number, number][][] = [[[0, 0]], [[0, 0]]];
      const sum = [0, 0];
      for (const ev of b.events) {
        if (ev.type !== 'damage' || ev.amount <= 0) continue;
        const sd = 1 - ev.side;
        sum[sd] += ev.amount;
        const arr = pts[sd], last = arr[arr.length - 1];
        if (last[0] === ev.t) last[1] = sum[sd]; else arr.push([ev.t, sum[sd]]);
      }
      if (sum[0] + sum[1] <= 0) return '';
      for (const sd of [0, 1]) pts[sd].push([T, sum[sd]]);
      const W = 300, H = 84, top = Math.max(sum[0], sum[1]) * 1.08;
      const path = (arr: [number, number][]) => {
        // 阶梯线：伤害是一下一下打出来的
        let d = '', py = H;
        for (const [t, v] of arr) {
          const x = (t / T) * W, y = H - (v / top) * H;
          d += d ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`;
          py = y;
        }
        return { d, py };
      };
      const me = path(pts[0]), foe = path(pts[1]);
      const ticks = [0.25, 0.5, 0.75].map((f) => `<line x1="${f * W}" y1="0" x2="${f * W}" y2="${H}"/>`).join('');
      return `<div class="br-curve"><div class="bc-head"><b>伤害曲线</b><span><i class="me"></i>我方 ${rnd(sum[0])}</span><span><i class="foe"></i>敌方 ${rnd(sum[1])}</span></div>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="双方累计伤害随时间变化"><g class="bc-grid">${ticks}</g>
        <path class="bc-foe" d="${foe.d}"/><path class="bc-me" d="${me.d}"/></svg>
        <div class="bc-axis"><span>0s</span><span>${(T / 2).toFixed(0)}s</span><span>${T.toFixed(1)}s</span></div></div>`;
    })();
    setTimeout(() => {
      audio.play(won ? 'win' : 'lose');
      setTimeout(() => o.onVoice?.(won ? 'win' : 'lose'), 700);
      res.hidden = false;
      res.innerHTML = `<div class="br-card ${won ? 'win' : 'lose'}"${bgStyle('battle')}>
        <div class="br-rays"></div>
        <h2 class="br-title">${won ? '胜 利' : b.draw ? '平 局' : '失 败'}</h2>
        ${won ? mvpHTML : ''}
        <p class="br-sub">用时 ${b.t.toFixed(1)} 秒${b.draw ? ' · 双方同归于尽，算作失败' : ''}</p>
        ${insights.length ? `<ul class="br-why">${insights.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${lossWhy.length ? `<div class="br-loss"><b>败因</b><ul>${lossWhy.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <div class="br-vs">${side(o.player, b.heroes[0], 'me')}<span class="br-x">VS</span>${side(o.enemy, b.heroes[1], 'foe')}</div>
        ${curveHTML}
        <div class="stats"><div class="st-head"><span class="st-tabs"><button class="st-tab on" data-sd="0">我方</button><button class="st-tab" data-sd="1">敌方</button><button class="st-tab" data-sd="log">过程</button></span><small>造成伤害（含燃烧/剧毒跳伤）· 激活次数</small></div><div class="st-rows">${rowsOf(0)}</div></div>
        <div class="br-btns">${o.onReplay ? '<button class="btn" id="b-replay">回放</button>' : ''}<button class="btn" id="b-share">战报图</button><button class="btn pri" id="b-continue">${o.replay ? '返回' : '继续'}</button></div>
      </div>`;
      res.querySelector('#b-continue')!.addEventListener('click', () => o.onDone(won));
      // 我方 / 敌方 贡献切换
      res.querySelectorAll<HTMLButtonElement>('.st-tab').forEach((tb) => tb.addEventListener('click', () => {
        res.querySelectorAll('.st-tab').forEach((x) => x.classList.toggle('on', x === tb));
        (res.querySelector('.st-rows') as HTMLElement).innerHTML = tb.dataset.sd === 'log' ? logHTML() : rowsOf(Number(tb.dataset.sd) as Side);
      }));
      // 在统计区左右滑动切换 我方 / 敌方 / 过程
      const statsBox = res.querySelector<HTMLElement>('.stats');
      if (statsBox) bindSwipe(statsBox, (d) => {
        const tabs = [...res.querySelectorAll<HTMLButtonElement>('.st-tab')];
        const at = tabs.findIndex((x) => x.classList.contains('on'));
        tabs[Math.max(0, Math.min(tabs.length - 1, at + d))]?.click();
      });
      res.querySelector('#b-replay')?.addEventListener('click', () => o.onReplay!(won));
      res.querySelector('#b-share')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        btn.textContent = '生成中…';
        try {
          const { drawBattleCard, shareCanvas } = await import('./shareCard');
          const pts: [number, number][][] = [[[0, 0]], [[0, 0]]];
          const sum = [0, 0];
          for (const ev of b.events) {
            if (ev.type !== 'damage' || ev.amount <= 0) continue;
            const sd = 1 - ev.side;
            sum[sd] += ev.amount;
            pts[sd].push([ev.t, sum[sd]]);
          }
          for (const sd of [0, 1]) pts[sd].push([Math.max(1, b.t), sum[sd]]);
          const row = (x: typeof b.roster[0][number]) => ({ name: x.def.name, img: IMAGES[x.def.id], dmg: x.dmg, sup: x.sup, act: x.activations });
          const rows = [...b.roster[0]].sort((x, y) => y.dmg + y.sup - (x.dmg + x.sup)).map(row);
          const cv = await drawBattleCard({
            won, draw: b.draw, title: o.title, time: b.t,
            me: { name: o.player.name, hp: b.heroes[0].hp, maxHp: b.heroes[0].maxHp, img: o.player.img ? IMAGES[o.player.img] : undefined },
            foe: { name: o.enemy.name, hp: b.heroes[1].hp, maxHp: b.heroes[1].maxHp, img: o.enemy.img ? IMAGES[o.enemy.img] : undefined },
            mvp: mvp && mvp.dmg + mvp.sup > 0 ? { ...row(mvp), full: IMAGES[mvp.def.id + '_full'] } : undefined,
            rows, curve: { me: pts[0], foe: pts[1], T: Math.max(1, b.t) }, version: __APP_VERSION__,
          });
          await shareCanvas(cv, `荒灯棋匣战报-${Date.now()}.png`, res);
        } catch { /* 生成失败就算了 */ }
        btn.disabled = false;
        btn.textContent = '战报图';
      });
    }, 500);
  }

  update();
  // 首领登场：头像、名字和技能横扫进场，然后开战
  const intro = o.boss && !o.replay && !reduced && speed < 4;
  if (intro) {
    el.querySelector('.banner')?.remove();
    const ov = document.createElement('div');
    ov.className = 'boss-intro';
    ov.innerHTML = `<div class="bi-band"></div><div class="bi-ava">${avatarHTML(o.enemy.art, o.enemy.icon, '', o.enemy.img)}</div><div class="bi-name"><small>首领登场</small><b>${esc(o.enemy.name)}</b>${(o.enemy.traits ?? []).length ? `<span class="bi-traits">${traitChipsHTML(o.enemy.traits)}</span>` : ''}</div>`;
    ov.insertAdjacentHTML('afterbegin', '<i class="bi-bar top"></i><i class="bi-bar bot"></i>');
    el.appendChild(ov);
    audio.play('explode');
    // 镜头：推近首领一侧，我方一侧压暗；余烬从下往上飘
    const cam: Keyframe[] = [{ transform: 'none', filter: 'none' }, { transform: 'scale(1.07)', filter: 'brightness(1.25) saturate(1.2)', offset: 0.3 }, { transform: 'scale(1.07)', filter: 'brightness(1.15)', offset: 0.8 }, { transform: 'none', filter: 'none' }];
    for (const x of [bars[1], grids[1]]) x.animate(cam, { duration: 2000, easing: 'ease-in-out' });
    for (const x of [bars[0], grids[0]]) x.animate([{ opacity: 1 }, { opacity: 0.35, offset: 0.2 }, { opacity: 0.35, offset: 0.8 }, { opacity: 1 }], { duration: 2000 });
    setTimeout(() => {
      if (!gl.ready) return;
      const { w, h } = gl.size;
      for (let i = 0; i < 46; i++) gl.emit({ tex: 'spark', tint: [0xff9a40, 0xffd27a, 0xff5a2a][i % 3], w: 10 + Math.random() * 10, add: true, x: Math.random() * w, y: h * (0.7 + Math.random() * 0.3), keys: [{ o: 0 }, { y: -h * 0.2, x: rnd(-20, 20), o: 1, at: 0.3 }, { y: -h * (0.45 + Math.random() * 0.3), x: rnd(-40, 40), s: 0.4, o: 0 }], dur: 1500 + Math.random() * 500, delay: Math.random() * 700, ease: 'linear' });
      gl.emit({ tex: 'flare', tint: 0xffb070, w: w * 1.4, add: true, x: w / 2, y: h * 0.25, keys: [{ sx: 0.2, o: 0 }, { sx: 1, o: 0.9, at: 0.3 }, { sx: 1.2, o: 0 }], dur: 1200 });
    }, 120);
    setTimeout(() => ov.classList.add('out'), 1700);
    setTimeout(() => ov.remove(), 2100);
  }
  /** 自制卡登场：开战时我方自己做的卡逐个亮相（光柱 + 彩色火花 + 名字），第一张播放它的上场声音 */
  function customEntrance() {
    if (o.replay || reduced) return;
    const mine = o.player.board.filter((p) => isCustomCard(p.defId));
    if (!mine.length) return;
    cardSay(mine[0].defId, 'deploy');
    mine.slice(0, 4).forEach((p, i) => setTimeout(() => {
      const t = tiles[0].get(p.uid);
      if (!t || done) return;
      t.classList.remove('mod-entry'); void t.offsetWidth; t.classList.add('mod-entry');
      floatText(t, `✨ ${partnerDef(p.defId).name} 登场`, 'f-trait');
      if (gl.ready) {
        const q = rel(t);
        gl.emit({ tex: 'rays', tint: 0xffe08a, w: 200, add: true, x: q.x, y: q.y, keys: [{ s: 0.2, o: 0 }, { s: 1.1, r: 40, o: 0.9, at: 0.35 }, { s: 1.5, r: 90, o: 0 }], dur: 900, ease: 'linear' });
        for (let k = 0; k < 18; k++) gl.emit({ tex: 'spark', tint: [0xff7ad9, 0x7ad9ff, 0xffe07a, 0x9aff8a][k % 4], w: 8 + Math.random() * 8, add: true, x: q.x, y: q.y, keys: [{ o: 0 }, { x: rnd(-70, 70), y: rnd(-80, 20), o: 1, at: 0.3 }, { x: rnd(-110, 110), y: rnd(-140, -30), s: 0.3, o: 0 }], dur: 800 + Math.random() * 400, ease: 'linear' });
      }
    }, i * 260));
    stopUntil = Math.max(stopUntil, performance.now() + 500 + Math.min(4, mine.length) * 260);
  }
  setTimeout(() => {
    el.querySelector('.banner')?.remove();
    started = true;
    last = performance.now();
    customEntrance();
  }, intro ? 2000 : 700);
  setTimeout(() => !done && o.onVoice?.('start'), 300);
  raf = requestAnimationFrame(frame);

  return () => {
    done = true;
    rectRO.disconnect();
    window.removeEventListener('scroll', clearRects, true);
    parts.destroy();
    gl.destroy();
    audio.stopVoice();
    cancelAnimationFrame(raf);
  };
}
