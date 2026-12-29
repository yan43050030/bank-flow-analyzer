import { gameConfirm } from './dialog';
import { LAMP_TOOL_MAP, LAMP_TOOL_MAX_LV } from '../data/lampTools';
import { Capacitor } from '@capacitor/core';
import { TRAIT_NAME } from '../core/types';
import { BOOKS, CHAPTERS, CHAPTERS2, SEGMENTS_PER_CHAPTER, bookOf, bossImg, type StoryLine } from '../data/story';
import type { AiStory } from '../core/aiStory';
import { BARKS, speakerOf, voiceKey, type BarkKind } from '../data/barks';
import { CONFIG, type Difficulty } from '../core/config';
import { ENCHANT_BASE, enchantDesc, enchantName, enchantSlots, enchantsOf } from '../core/enchant';
import { RACE_INFO, PARTNER_MAP, LEGENDS } from '../data/partners';
import { scoutFoe, type ScoutTag } from '../core/scout';
import type { Race } from '../core/types';
import { Game, ALL_RACES, NODE_INFO, ENCHANTS, BENCH_SIZE, BENCH_CELLS, TROPHIES_TO_WIN, expToNext, sellPrice, starPrice, TRAVELER_PRICE, MAX_LEVEL, VS_LAMP, VS_LEVEL_NAME, VS_MAX_ROUNDS, VS_PREP_SECONDS, type NodeType } from '../core/run';
import type { Loadout, PartnerDef, Placed, Star, Unit } from '../core/types';
import { describe } from './describe';
import { canPlace, cellsAt, ROWS, COLS, cellKey, defSpan, unlockedSet } from '../core/grid';
import { partnerDef } from '../data/partners';
import { HEROES, HERO_MAP, RELIC_MAP, relicDescAt } from '../data/relics';
import { SKILL_MAP, heroSignature, skillIconHTML } from '../data/skills';
import { EVENT_MAP } from '../data/events';
import { clearData, DATA_KINDS, deleteReplay, exportSave, importSave, type DataKind, addGhost, deleteChampion, loadChampions, loadGhosts, loadMeta, loadReplays, loadRun, saveChampion, saveMeta, saveReplay, saveRun, slotOf, RUN_SLOT_NAME, type RunSlot, type ReplayRecord } from './storage';
import { liveStatsOf, previewUnit } from '../core/preview';
import { BLESSINGS, blessingFor } from '../data/blessings';
import { PARTNERS } from '../data/partners';
import { BAG_SIZE, ITEM_MAP, GM_ITEMS, itemDef, isGmItem, type ItemId } from '../data/items';
import { decodeChampion, encodeChampion, championScore, type Champion } from '../core/champion';
import { BUILTIN_CHAMPIONS } from '../data/champions';
import { applyAllContent } from './contentStore';
import { installPeek } from './peek';
import { ParticleLayer, type Weather } from './particles';
import { fxGLOn } from './fxGL';
import { clearLineupQueue, exportLineups, flushLineups, lineupQueue, lineupSent, queueLineup, uploadEndpoint, uploadEndpoints, testEndpoint, setLocalEndpoint, setBackupEndpoint, localEndpoint, backupEndpoint, resetEndpoints, LINEUP_ENDPOINT } from './upload';
import { TALENTS, applyTalents, lampOilFor, BOONS, BOON_MAX, applyBoons } from '../data/talents';
import { decodeHall, gearCardHTML, hallCode, hallHTML, newTowerMeta, packLimit, startFloors, sweep, todayKey, towerSetupHTML, towerStashHTML, towerTalentsHTML, type TowerMeta } from './towerHub';
import { TOWER_TALENT_MAP } from '../data/towerTalents';
import { GEAR_MAX_LV, GEAR_QUALITY_NAME, gearName, gearRerollCost, gearSalvage, gearUpgradeCost, type Gear } from '../core/gear';
import { AFFIX_KINDS as GEAR_AFFIX_KINDS, rollAffixValue as gearAffixValue } from '../core/affix';
import { zoneOf } from '../data/towerZones';
import { Rng as GearRng } from '../core/rng';
import { genAiWeekly } from './aiWeekly';
import { applyFx, fxRaces, fxText, weeklyInfo, weeklyRival, weeklyTower } from '../data/weekly';
import { remember } from './aiMemory';
import { askAdjust } from './aiAdjust';
import type { AiChallenge } from '../core/aiChallenge';
import { applyTuning } from '../core/tuning';
import { ACHIEVEMENTS, checkAchievements, type Achievement } from '../data/achievements';

/** 阵容上传：在仓库里开一个预填好的 issue（不需要服务器和密钥） */
const UPLOAD_URL = 'https://github.com/yan43050030/bank-flow-analyzer/issues/new';

/** 每日挑战：按日期固定种子和主角 */
function dailyInfo() {
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let h = 2166136261;
  for (const ch of 'hdqx-daily-' + date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return { date, seed: h, heroId: HEROES[h % HEROES.length].id };
}
import { EVOS, evoChoices, type EvoId } from '../core/evolve';
import { bindSwipe } from './swipe';
import { makePuzzle, makeShopPuzzle, puzzleLoadout, type Puzzle } from '../core/puzzle';
import { artHTML, emIcon, shapeHTML, affixLinesHTML, avatarHTML, enchantLinesHTML, richText, bgStyle, detailHTML, miniCardHTML, miniItemHTML, miniRelicHTML, setOwnedRelicLv, RELIC_TIER_NAME, RARITY_NAME, esc, gridHTML, partnerCardHTML, relicArt, relicCardHTML, relicSlotsHTML, tileHTML } from './components';
import { mountBattle } from './battleView';
import { AFFIX_CFG, QUALITY_COLOR, QUALITY_NAME } from '../core/affix';
import { TRAITS, isTrait } from '../data/bossTraits';
import { uiK } from './scale';
import { RULES_HTML, CREDITS_HTML, enhanceRules } from './rules';
import { artOrIcon, svgIcon, UI_ICON } from './icons';
import { audio, TRACKS, type Sfx } from './audio';
import { cardSay } from './cardVoice';
import { adjacentBuffMarks } from '../core/preview';
import { setKeepAwake, watchAppState } from './lifecycle';
import { askLamp, loadGmDefs, saveGmDefs, type LampTurn } from './lampSpirit';
import { applyGmOp, cheatHope } from '../core/gm';
import { askDeepseek, askDeepseekChat, askDeepseekWith, buildRaceState, buildState, parsePlan, parseRacePlan, RACE_PROMPT, testKey } from './deepseek';
import { IMAGES } from '../data/images';
import { APP_VERSION, applyUpdate, checkUpdate, isNewer, latestVersion, RELEASES_URL, fmtBytes, isNative, markAppReady, rankMirrors, type UpdateInfo } from './updater';

interface UiState {
  mode: 'normal' | 'train' | 'item';
  /** 战斗中退回整理阵容：阶段还是战斗，先显示棋盘和「开战」按钮 */
  prep?: boolean;
  /** 正在使用的背包道具下标（选伙伴时） */
  itemIdx?: number;
  toast: string;
  benchOpen: boolean;
  /** 灯火工坊：正在看哪种能力的召唤候选 */
  wsTag?: string;
  newHero?: string;
  heroDir?: number;
  chestFor?: string;
  lightsOff?: boolean;
  lampIntro?: boolean;
  /** 灯火对决备战倒计时 */
  vsDeadline?: number;
  vsTimerRound?: number;
  /** DeepSeek 正在思考的回合 */
  llmRound?: number;
  llmLog?: string;
  voiceScene?: string;
  /** 词条工坊选中的伙伴 */
  forgeUid?: number;
  /** 爬塔胜率估算缓存 */
  odds?: { key: string; win: number; left: number };
  /** 难度微调面板的选择 */
  adj?: { hp: number; atk: number };
  /** 词条转移：先选的来源伙伴 */
  forgeMove?: number;
  /** 传承卷轴：先选的来源伙伴 */
  inheritFrom?: number;
  newAch?: Achievement[];
  /** 本局获得的灯油 */
  oilGain?: number;
  towerGain?: { sand: number; gear: number; found: number; camp?: number; summit: boolean };
  lastChampion?: Champion;
}

interface DragState {
  uid: number;
  /** 长按显示了简要说明 */
  tip?: boolean;
  tipTimer?: number;
  startX: number;
  startY: number;
  started: boolean;
  ghost?: HTMLElement;
  w: number;
  h: number;
  cellW: number;
  cellH: number;
  pointerId: number;
  grabR: number; // 按住的是伙伴的第几行 / 第几列
  grabC: number;
}

/** 电脑版外壳（v3 起）提供的窗口大小接口 */
const deskWin = () => (window as unknown as { hdqxDesktop?: { setWindow?: (m: string) => Promise<string | null> } }).hdqxDesktop?.setWindow ? (window as unknown as { hdqxDesktop: { setWindow: (m: string) => Promise<string | null> } }).hdqxDesktop : null;

export class App {
  game: Game | null = null;
  ui: UiState = { mode: 'normal', toast: '', benchOpen: false };
  meta = loadMeta();
  private toastTimer = 0;
  private stopBattle: (() => void) | null = null;
  private drag: DragState | null = null;

  constructor(private root: HTMLElement) {
    applyAllContent(); // 模组 + 数值调整
    loadGmDefs(); // 灯灵定制过的伙伴（回放 / 冠军阵容里会用到）
    // 新手提示：老玩家（玩过 3 局以上）默认不弹
    if (!this.meta.tips) { this.meta.tips = []; if (this.meta.runs >= 3) this.meta.tipsOff = true; saveMeta(this.meta); }
    audio.setMusic(this.meta.music);
    if (this.meta.musicPrefs) audio.setPrefs(this.meta.musicPrefs);
    audio.setSfx(this.meta.sfx);
    audio.setVoice(this.meta.voice !== false);
    audio.cardVoiceOn = this.meta.cardVoice !== false;
    installPeek(root);
    // 返回手势 / 返回键：有弹窗时关弹窗
    window.addEventListener('popstate', () => {
      // 自己调用 history.back() 引起的 popstate（关弹窗、离开页面）不再当成返回手势处理
      if (this.skipPop > 0) { this.skipPop--; return; }
      if (this.modalHist) this.closeModal(true);
      else if (this.screenHist) { this.screenHist = false; this.title(); }
    });
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    // 长按伙伴不要弹出系统菜单（会打断按住、让说明卡住）
    root.addEventListener('contextmenu', (e) => { if ((e.target as HTMLElement).closest('.tile, .mcard')) e.preventDefault(); });
    window.addEventListener('pointermove', (e) => this.onPointerMove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    window.addEventListener('pointercancel', () => {
      this.endDrag();
      this.capDrag?.ghost?.remove();
      this.capDrag = null;
      this.root.querySelector('.game')?.classList.remove('dragging');
    });
    document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
    // 切到后台 / 退出时再存一次（平时每一步操作都会自动存档）
    // 切到后台 / 锁屏：暂停音乐和音效（安卓 WebView 不会自动暂停）
    const bgOn = () => audio.setBackground(true);
    const bgOff = () => audio.setBackground(false);
    document.addEventListener('visibilitychange', () => (document.hidden ? bgOn() : bgOff()));
    window.addEventListener('pagehide', bgOn);
    window.addEventListener('blur', bgOn);
    window.addEventListener('focus', bgOff);
    window.addEventListener('pageshow', bgOff);
    void watchAppState(bgOn, bgOff);
    setKeepAwake(this.meta.awake !== false);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
    window.addEventListener('pagehide', () => this.save());
    this.ui.lampIntro = true; // 进入游戏：灯慢慢亮起
    this.title();
    void markAppReady();
    // 把之前没传上去的阵容补传（配了收集地址时）
    setTimeout(() => void flushLineups(), 5000);
    // App 内每天自动检查一次更新
    if (isNative() && Date.now() - (this.meta.lastCheck ?? 0) > 20 * 3600 * 1000) setTimeout(() => void this.checkForUpdate(false), 1500);
  }

  /** 导入存档后重新载入前，不能再把旧进度写回去 */
  private frozen = false;

  save() {
    if (this.game && !this.frozen) {
      saveRun(slotOf(this.game.s), this.game.toJSON());
      // 图鉴：记下拥有过的伙伴
      const seen = new Set(this.meta.seen ?? []);
      const before = seen.size;
      for (const u of this.game.allUnits()) seen.add(u.defId);
      if (seen.size !== before) {
        this.meta.seen = [...seen];
        saveMeta(this.meta);
      }
    }
  }

  sfx(s: Sfx) {
    audio.play(s);
  }

  toast(msg: string, bad = false) {
    this.ui.toast = msg;
    if (bad) this.sfx('error');
    const t = this.root.querySelector('.toast') as HTMLElement | null;
    if (t) {
      t.textContent = msg;
      t.classList.toggle('bad', bad);
      t.classList.remove('show');
      void t.offsetWidth; // 重新播一次弹出动画
      t.classList.add('show');
    }
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.ui.toast = '';
      this.root.querySelector('.toast')?.classList.remove('show');
    }, 2200);
  }

  /** 执行一个会改变游戏状态的动作，并根据前后变化播放音效 */
  private track(fn: () => void) {
    const g = this.game!;
    const before = { merges: g.s.stats.merges, level: g.s.level, trophies: g.s.trophies, gold: g.s.gold };
    fn();
    if (g.s.stats.merges > before.merges) {
      this.sfx('merge');
      if (g.lastMerge) setTimeout(() => this.mergeFx(g.lastMerge!.defId, g.lastMerge!.star, g.lastMerge!.qual), 30);
      else this.toast('合成升星！');
    } else if (g.s.level > before.level) {
      this.sfx('levelup');
      this.toast(`升到 Lv${g.s.level}，解锁新格子！`);
    } else if (g.s.trophies > before.trophies) this.sfx('trophy');
    else if (g.s.gold > before.gold) this.sfx('coin');
  }

  /** 读取某个模式的存档（坏档会清掉） */
  private loadSlot(slot: RunSlot): Game | null {
    const saved = loadRun(slot);
    if (!saved || saved.v !== 1) return null;
    try {
      const g = new Game(saved);
      g.playerLoadout(); // 校验存档（旧版伙伴不存在时会抛错）
      return g;
    } catch {
      saveRun(slot, null);
      return null;
    }
  }

  /** 每周 / 每日挑战：本期有没打完的存档就给「继续」按钮 */
  private contOk(slot: RunSlot, same: (g: Game) => boolean) {
    const g = this.loadSlot(slot);
    return !!g && g.s.phase.kind !== 'over' && same(g);
  }
  private contBtn(slot: RunSlot, same: (g: Game) => boolean) {
    if (!this.contOk(slot, same)) return '';
    return `<button class="btn pri wide big" data-act="continue" data-slot="${slot}">继续挑战 <small>${esc(this.slotSummary(slot) ?? '')}</small></button>`;
  }
  /** 某个模式未打完的存档的简介（选模式页显示"继续"按钮用） */
  private slotSummary(slot: RunSlot): string | null {
    const g = this.loadSlot(slot);
    if (!g || g.s.phase.kind === 'over') return null;
    return `${g.hero.name} · ${g.s.vs ? `灯火 ${g.s.vs.lamp[0]}:${g.s.vs.lamp[1]}` : g.isTower ? `第 ${g.floor} 层` : g.isStory ? g.chapter.name : g.s.custom ? g.s.custom.title + ' · 奖杯 ' + g.s.trophies : '奖杯 ' + g.s.trophies + '/' + TROPHIES_TO_WIN}`;
  }

  // ───────── 标题 / 选主角 ─────────
  title() {
    this.modalBack = null;
    if (this.screenHist) { this.screenHist = false; this.skipPop++; try { history.back(); } catch { this.skipPop--; } }
    this.wx?.destroy();
    this.wx = null;
    this.drag = null;
    this.capDrag = null;
    this.clearGhosts();
    this.hideQuickTip();
    this.stopBattle?.();
    audio.music('town');
    // 首页不再有"继续"：进入各模式后再选择继续该模式的存档
    if (this.game) this.save();
    this.game = null;
    const d = dailyInfo();
    const dr = this.meta.daily?.date === d.date ? this.meta.daily : undefined;
    const wk = weeklyInfo();
    const wr = this.meta.weekly?.week === wk.week ? this.meta.weekly : undefined;
    // 3.0 首页：有素材就用画好的卡框 / 图标，文字由代码叠上去；缺图时退回旧样式
    const big = (mode: string, icon: string, label: string, sub: string, i: number) => {
      const art = IMAGES['home_card_' + mode];
      return art
        ? `<button class="hm-card hmx m-${mode}" data-act="pick-mode" data-mode="${mode}" style="--i:${i}"><img class="hmc-frame" src="${art}" alt="" draggable="false"><i class="hmc-shine"></i><span class="hmc-txt"><b>${label}</b><small>${sub}</small></span></button>`
        : `<button class="hm-card m-${mode}" data-act="pick-mode" data-mode="${mode}" style="--i:${i}"><span class="hm-arch">${svgIcon(icon, 'hm-ic')}</span><b>${label}</b><small>${sub}</small></button>`;
    };
    const ic = (key: string, icon: string, cls: string) => (IMAGES['home_ic_' + key] ? `<img class="${cls} hmx" src="${IMAGES['home_ic_' + key]}" alt="" draggable="false">` : svgIcon(icon, cls));
    const tile = (act: string, icon: string, label: string, sub: string, key = act, i = 0) =>
      `<button class="hm-tile" data-act="${act}" style="--i:${i}">${ic(key, icon, 'ht-ic')}<b>${label}</b><small>${sub}</small></button>`;
    const sec = (act: string, key: string, icon: string, label: string, sub: string, extra = '') =>
      `<button class="menu-item hm-secbtn" data-act="${act}"${extra}>${ic(key, icon, 'mi-ic')}<span><b>${label}</b><small>${sub}</small></span></button>`;
    const lit = this.ui.lightsOff ? '' : ' lit';
    const v3 = IMAGES.bg_home ? ' v3' : '';
    this.root.innerHTML = `<div class="title-screen home${lit}${v3}${this.ui.lampIntro ? ' intro' : ''}"${bgStyle(v3 ? 'home' : 'title')}>
      <div class="lamp-dark"></div>
      <button class="lamp-hit" data-act="lamp" aria-label="开灯 / 关灯"></button>
      ${IMAGES.home_logo ? `<div class="hm-logo"><img class="logo-img v3" src="${IMAGES.home_logo}" alt="荒灯棋匣"><i class="logo-shine" style="--m:url('${new URL(IMAGES.home_logo, location.href).href}')"></i></div>` : IMAGES.ui_logo ? `<img class="logo-img" src="${IMAGES.ui_logo}" alt="荒灯棋匣">` : '<div class="logo"><span>荒灯</span><span>棋匣</span></div>'}
      <p class="sub">点亮荒原的灯 · 格子编队 · 自动对决</p>
      <div class="home-fx" aria-hidden="true"><i class="fog f1"></i><i class="fog f2"></i>${Array.from({ length: 16 }, (_, i) => `<i class="ember" style="--x:${(i * 61) % 100}%;--d:${(6 + ((i * 37) % 7)).toFixed(1)}s;--dl:${((i * 13) % 9) * 0.7}s;--s:${0.6 + ((i * 17) % 5) * 0.15}"></i>`).join('')}</div>
      <nav class="home-menu v26">
        <div class="hm-main">
          ${big('classic', UI_ICON.arena, '经典模式', '集齐 7 座奖杯', 0)}
          ${big('story', UI_ICON.boss, '故事模式', this.meta.storyWins ? `已通关 ${this.meta.storyWins} 次` : '两部剧情 · 各 5 章', 1)}
          ${big('tower', UI_ICON.tower, '高塔远征', this.meta.towerBest ? `最高第 ${this.meta.towerBest} 层` : '60 层 · 器物养成', 2)}
          ${big('versus', UI_ICON.duel, '对战模式', '灯火对决 / 竞速', 3)}
        </div>
        <div class="hm-sec">
          ${sec('ai-studio', 'ai', UI_ICON.enchant, 'AI 挑战', 'DeepSeek 设计关卡')}
          ${sec('ai-studio', 'aistory', UI_ICON.boss, 'AI 故事', '现写一个新故事', ' data-tab="story"')}
          ${sec('tales', 'tales', UI_ICON.moon, '睡前故事', '慢慢讲 · 助眠')}
        </div>
        <div class="hm-tiles">
          ${tile('daily', UI_ICON.treasure, '每日挑战', dr ? (dr.won ? '已通关' : `最佳 ${dr.trophies} 杯`) : HERO_MAP[d.heroId].name, 'daily', 0)}
          ${tile('puzzle', UI_ICON.book, '每日灯谜', (() => { const pm = this.meta.puzzle; const today = dailyInfo().date; return pm?.date === today && pm.solved ? `连续 ${pm.streak} 天` : '摆对就赢'; })(), 'puzzle', 1)}
          ${tile('weekly', UI_ICON.boss, '每周挑战', wr ? (wr.won ? '已通关' : `最佳 ${wr.trophies} 杯`) : wk.mod.name, 'weekly', 2)}
          ${tile('talents', UI_ICON.relic, '灯油天赋', `灯油 ${this.meta.lampOil ?? 0}`, 'talents', 3)}
          ${tile('champions', UI_ICON.elite, '冠军阵容', `${loadChampions().length + BUILTIN_CHAMPIONS.length} 支`, 'champions', 4)}
          ${tile('achievements', UI_ICON.relic, '成就', `${(this.meta.ach ?? []).length}/${ACHIEVEMENTS.length}`, 'ach', 5)}
          ${tile('gallery', UI_ICON.book, '图鉴', `${(this.meta.seen ?? []).length}/${PARTNERS.filter((p) => !p.token).length}`, 'gallery', 6)}
        </div>
      </nav>
      <div class="home-foot">
        <button class="foot-btn" data-act="rules">${svgIcon(UI_ICON.rules, 'foot-ic')}<span>玩法说明</span></button>
        <button class="foot-btn" data-act="replays">${svgIcon(UI_ICON.replay, 'foot-ic')}<span>战斗回放</span></button>
        <button class="foot-btn" data-act="settings">${svgIcon(UI_ICON.tuner, 'foot-ic')}<span>设置</span></button>
      </div>
      <p class="home-stat">冒险 ${this.meta.runs} 次 · 通关 ${this.meta.wins} 次 · v${APP_VERSION}</p>
      <div class="modal" hidden></div>
    </div>`;
    this.ui.lampIntro = false;
    this.homeParallax();
  }

  /** 首页视差：手机倾斜 / 鼠标移动时背景和雾气轻微反向移动（减少动态效果时不做） */
  private parallaxOn = false;
  private homeParallax() {
    if (this.parallaxOn || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.parallaxOn = true;
    let raf = 0;
    const set = (x: number, y: number) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = this.root.querySelector('.title-screen.home.v3') as HTMLElement | null;
        if (!el) return;
        el.style.setProperty('--px', Math.max(-1, Math.min(1, x)).toFixed(3));
        el.style.setProperty('--py', Math.max(-1, Math.min(1, y)).toFixed(3));
      });
    };
    addEventListener('deviceorientation', (e) => { if (e.gamma != null && e.beta != null) set(e.gamma / 30, (e.beta - 45) / 30); });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
  }

  /** 选主角页：大立绘轮播 + 难度 / 种族设置 */
  private heroSelect() {
    const st = this.meta.setup!;
    const idx = Math.max(0, HEROES.findIndex((x) => x.id === this.ui.newHero));
    const h = HEROES[idx];
    this.ui.newHero = h.id;
    const rm = st.raceMode ?? (st.races.length >= ALL_RACES.length ? 'all' : 'custom');
    const chip = (k: string, v: string, on: boolean, label: string) => `<button class="chip-opt${on ? ' on' : ''}" data-act="setup" data-k="${k}" data-v="${v}">${label}</button>`;
    const full = IMAGES['hero_' + h.id + '_full'];
    // 本模式的存档（经典模式同时列出 AI 挑战，故事模式同时列出 AI 故事）
    const slots: RunSlot[] = st.mode === 'classic' ? ['classic', 'ai'] : st.mode === 'story' ? ['story', 'story2', 'aistory'] : st.mode === 'tower' ? ['tower'] : ['versus'];
    const conts = slots.map((sl) => [sl, this.slotSummary(sl)] as [RunSlot, string | null]).filter((x): x is [RunSlot, string] => !!x[1]);
    this.root.innerHTML = `<div class="hero-select"${bgStyle(st.mode === 'story' ? 'ch1' : 'title')}>
      <div class="hs-top"><button class="btn ghost sm" data-act="to-title">‹ 返回</button><b>${st.mode === 'story' ? '故事模式' : st.mode === 'versus' ? '对战模式' : st.mode === 'tower' ? '高塔远征' : '经典模式'} · 选择主角</b><span></span></div>
      <div class="hs-col l">
      <div class="hs-stage" data-swipe="hero">
        ${full ? `<img class="hs-art" src="${full}" alt="${esc(h.name)}" draggable="false">` : `<div class="hs-art-ava">${avatarHTML(h.art, h.icon, 'hero-big', 'hero_' + h.id)}</div>`}
        <button class="hs-nav prev" data-act="hero-nav" data-d="-1" aria-label="上一个">‹</button>
        <button class="hs-nav next" data-act="hero-nav" data-d="1" aria-label="下一个">›</button>
        <div class="hs-info">
          <h2 class="hs-name">${esc(h.name)} <small>❤ ${h.hp}</small></h2>
          <p class="hs-line">${richText(h.desc)}${h.race ? `<br><small class="good">绑定种族：${RACE_INFO[h.race].name}（每局必定出现，商店里更常见）</small>` : ""}</p>
          <p class="hs-line lv5">${richText(h.lv5)}</p>
          ${(() => { const sg = heroSignature(h.id); return sg ? `<p class="hs-line skill"><b>⚔ 战斗主动技能「${esc(sg.name)}」</b>${esc(sg.desc(1))}（1 级数值，随主角等级成长；战斗中点头像旁的按钮施放，开场 1 个技能点、第 6 秒再攒 1 个）</p>` : ''; })()}
          ${h.skill ? `<p class="hs-line skill"><b>🗺 地图技能「${esc(h.skill.name)}」</b>${richText(h.skill.desc)}（在地图和商店里用，冷却 ${h.skill.cd}）</p>` : ''}
        </div>
      </div>
      <div class="hs-thumbs">${HEROES.map((x) => `<button class="hs-thumb${x.id === h.id ? ' on' : ''}" data-act="pick-hero" data-hero="${x.id}" aria-label="${esc(x.name)}">${avatarHTML(x.art, x.icon, '', 'hero_' + x.id)}</button>`).join('')}</div>
      </div>
      <div class="hs-col r">
      <div class="hs-opts">
        ${st.mode === 'versus' ? `<div class="hs-row"><span>玩法</span>${chip('vskind', 'arena', (st.vsKind ?? 'arena') === 'arena', '灯火对决')}${chip('vskind', 'race', st.vsKind === 'race', '竞速对决')}${chip('vskind', 'rival', st.vsKind === 'rival', '本周擂主')}</div>
        <div class="hs-row"><span></span><small class="muted">${st.vsKind === 'rival' ? this.rivalInfoHTML() : (st.vsKind ?? 'arena') === 'arena' ? `每回合 ${VS_PREP_SECONDS} 秒备战（买伙伴、布阵，金币每回合重发），然后和对手对战；输的一方扣灯火，先扣完 ${VS_LAMP} 点灯火的输。` : `双方各自走经典模式的路线，每到一次奖杯擂台后和对手对决一场，输的扣灯火；先拿到奖杯的一方多 3 金。灯火扣完、或信心耗尽就输。`}</small></div>
        ${st.vsKind === 'rival' ? '' : `<div class="hs-row"><span>对手</span>${VS_LEVEL_NAME.map((n, i) => chip('vsai', String(i), (st.vsAi ?? 1) === i, '电脑·' + n)).join('')}${chip('vsai', '3', st.vsAi === 3, 'DeepSeek')}</div>`}
        ${st.vsAi === 3 && st.vsKind !== 'rival' ? `<div class="hs-row"><span></span><small class="muted">大模型对手：${(st.vsKind ?? 'arena') === 'arena' ? '每回合把局面发给 DeepSeek，由它决定买卖和站位。' : '每段旅程 DeepSeek 在后台定发展方向（主力种族、想要的伙伴），电脑照着走，不用等它。'}${this.meta.deepseekKey ? '已设置 API Key。' : '<b class="bad">还没有设置 API Key</b>，'}<button class="btn sm" data-act="deepseek">${this.meta.deepseekKey ? '修改 Key' : '去设置'}</button></small></div>` : ''}` : ''}
        ${st.mode === 'versus' && (st.vsKind ?? 'arena') === 'arena' ? '' : `<div class="hs-row"><span>难度</span>${(['easy', 'normal', 'hard', 'nightmare', 'hell'] as Difficulty[]).map((dd) => chip('diff', dd, st.difficulty === dd, CONFIG.difficulty[dd].name)).join('')}</div>
        <div class="hs-row"><span></span><small class="muted">${esc(CONFIG.difficulty[st.difficulty].desc)} · 信心 ${CONFIG.difficulty[st.difficulty].lives}${(() => { const bonus = (st.blessing === 'conf' || st.blessing === 'hellfire' ? 1 : 0) + (this.meta.useTalents !== false && (this.meta.talents?.resolve ?? 0) > 0 ? 1 : 0); return bonus ? ` + ${bonus}（祝福 / 天赋）` : ''; })()}</small></div>`}
        <div class="hs-row"><span>种族</span>${chip('rmode', 'all', rm === 'all', '全部')}${chip('rmode', 'rand4', rm === 'rand4', '随机4')}${chip('rmode', 'rand3', rm === 'rand3', '随机3')}${chip('rmode', 'custom', rm === 'custom', '自选')}</div>
        ${rm === 'custom' ? `<div class="hs-row"><span></span>${ALL_RACES.map((r) => chip('race', r, st.races.includes(r), RACE_INFO[r].name)).join('')}</div>` : ''}
        <div class="hs-row"><span>祝福</span>${chip('bless', '', !st.blessing, '无')}${BLESSINGS.filter((b) => (this.meta.ach ?? []).includes(b.ach)).map((b) => chip('bless', b.id, st.blessing === b.id, b.name)).join('') || '<small class="muted">完成成就解锁开局祝福</small>'}</div>
        ${st.blessing && BLESSINGS.find((b) => b.id === st.blessing) ? `<div class="hs-row"><span></span><small class="muted">${esc(BLESSINGS.find((b) => b.id === st.blessing)!.desc)}</small></div>` : ''}
        ${(() => { const mine = PARTNERS.filter((p) => p.id.startsWith('mod_') && !p.token); return mine.length && st.mode !== 'versus' ? `<div class="hs-row"><span>自制卡牌</span>${chip('mycards', 'on', this.meta.useCustom !== false, `加入（${mine.length} 张）`)}${chip('mycards', 'off', this.meta.useCustom === false, '不加入')}</div><div class="hs-row"><span></span><small class="muted">在「设置 → 数值调整 → 制作卡牌」里用照片定制；加入后算中立伙伴，任何种族组合都会出现在商店（敌人也可能用）</small></div>` : ''; })()}
        ${st.mode === 'tower' ? towerSetupHTML(this.tm, chip) : ''}
        ${st.mode === 'story' ? `<div class="hs-row"><span>篇章</span>${BOOKS.map((b) => chip('book', String(b.id), (this.meta.storyBook ?? 1) === b.id, b.name)).join('')}</div><div class="hs-row"><span></span><small class="muted">${esc(bookOf(this.meta.storyBook).desc)}${(this.meta.storyBook ?? 1) > 1 && !this.meta.storyWins ? ' · 建议先通关第一部' : ''}${this.meta.bookWins?.[String(this.meta.storyBook ?? 1)] ? ` · 已通关 ${this.meta.bookWins[String(this.meta.storyBook ?? 1)]} 次` : ''}</small></div>` : ''}
        ${st.mode === 'story' && this.meta.storyWins ? `<div class="hs-row"><span>章节规则</span>${chip('remix', 'on', this.meta.storyRemix !== false, '开启')}${chip('remix', 'off', this.meta.storyRemix === false, '关闭')}<small class="muted">二周目：每章随机一条规则（丰收、狂风、血月、荆棘、寒雾、余烬）</small></div>` : ''}
        ${st.mode === 'classic' ? `<div class="hs-row"><span>冠军擂台</span>${chip('champ', 'on', this.meta.championFight !== false, '开启')}${chip('champ', 'off', this.meta.championFight === false, '关闭')}<small class="muted">冠军阵容按难度挑实力；每局随机：最后一座 / 第 4 座加一场 / 最后一座车轮战</small></div>` : ''}
      </div>
      ${conts.map(([slot, sum]) => `<button class="btn big wide hs-cont" data-act="continue" data-slot="${slot}">继续${RUN_SLOT_NAME[slot]}存档 <small>${esc(sum)}</small></button>`).join('')}
      <button class="btn pri big hs-go" data-act="start-run">${conts.length ? '新开一局：' : ''}以 ${esc(h.name)} 出发</button>
      </div>
      <div class="toast${this.ui.toast ? ' show' : ''}">${esc(this.ui.toast)}</div>
      <div class="modal" hidden></div>
    </div>`;
    // 左右滑动切换主角（整块立绘区域都能划）
    const stage = this.root.querySelector('.hs-stage') as HTMLElement;
    bindSwipe(stage, (d) => this.stepHero(d));
    if (this.ui.heroDir) { stage.classList.add(this.ui.heroDir > 0 ? 'from-r' : 'from-l'); this.ui.heroDir = 0; }
    // 只横向滚动缩略图条本身（scrollIntoView 会把整页也横移）
    const strip = this.root.querySelector<HTMLElement>('.hs-thumbs');
    const on = strip?.querySelector<HTMLElement>('.hs-thumb.on');
    if (strip && on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
  }

  private stepHero(d: number) {
    const i = HEROES.findIndex((x) => x.id === this.ui.newHero);
    this.ui.newHero = HEROES[(i + d + HEROES.length) % HEROES.length].id;
    this.ui.heroDir = d;
    this.sfx('click');
    this.heroSelect();
  }

  // ───────── 主界面 ─────────
  /** 清掉拖动残留的影子（拖到一半界面切换时会留在屏幕上） */
  private clearGhosts() {
    if (this.drag?.started || this.capDrag?.started) return;
    document.querySelectorAll('.drag-ghost').forEach((n) => n.remove());
  }

  /** 天气粒子层（地图 / 商店 / 奇遇画面），每次重绘时换新 */
  private wx: ParticleLayer | null = null;
  private weatherFor(): Weather {
    const g = this.game;
    if (!g) return null;
    if (g.isTower) return 'dust';
    if (!g.isStory) return 'fireflies';
    return (['fireflies', 'embers', 'steam', 'petals', 'snow'] as Weather[])[Math.max(0, g.chapters.indexOf(g.chapter))] ?? 'fireflies';
  }

  /** 棋盘上相邻加成看得见：被铁匠学徒 / 磨刀獾等加成的伙伴，卡角显示「⚒️+5」 */
  private markAdjacentBuffs() {
    const g = this.game;
    const grid = this.root.querySelector('#myboard');
    if (!g || !grid) return;
    for (const [uid, list] of adjacentBuffMarks(g.playerLoadout().board)) {
      const t = grid.querySelector(`.tile[data-uid="${uid}"]`);
      if (!t) continue;
      const m = document.createElement('i');
      m.className = 'buff-mark';
      m.title = list.map((x) => `${x.name} ${x.text}`).join('，');
      m.textContent = list.slice(0, 2).map((x) => x.icon + x.text).join(' ');
      t.appendChild(m);
    }
  }

  /** 新上阵的伙伴说一句（伙伴语音）；换局 / 读档时只记下来不说话 */
  private boardSeen?: { g: Game; uids: Set<number> };
  private noticeDeploy() {
    const g = this.game!;
    const now = new Set(g.s.board.map((u) => u.uid));
    const prev = this.boardSeen?.g === g ? this.boardSeen.uids : undefined;
    this.boardSeen = { g, uids: now };
    if (!prev) return;
    const fresh = g.s.board.find((u) => !prev.has(u.uid));
    if (fresh) cardSay(fresh.defId, 'deploy');
  }

  render() {
    this.hideQuickTip();
    this.wx?.destroy();
    this.wx = null;
    this.clearGhosts();
    const g = this.game;
    setOwnedRelicLv((id) => (g && g.s.relics.includes(id) ? g.relicLevel(id) : 0));
    if (!g) return this.title();
    const s = g.s;
    if (s.phase.kind === 'battle' && !this.ui.prep) return this.renderBattle();
    if (s.phase.kind === 'over') return this.renderOver();
    if (s.phase.kind === 'story') return this.renderStory();
    this.noticeDeploy();
    queueMicrotask(() => this.markAdjacentBuffs());
    queueMicrotask(() => {
      const st = this.root.querySelector('.game > .stage') as HTMLElement | null;
      if (st && !this.wx) { this.wx = new ParticleLayer(st, 0); this.wx.setWeather(this.weatherFor()); }
    });
    audio.music('town');
    const unl = g.unlocked;
    const expPct = s.level >= MAX_LEVEL ? 100 : (s.exp / expToNext(s.level)) * 100;
    const hp = g.maxHp;
    this.root.innerHTML = `<div class="game">
      <main class="stage${s.vs ? ' has-vs' : ''}"${bgStyle(s.phase.kind === 'shop' ? 'shop' : s.phase.kind === 'event' || s.phase.kind === 'training' ? 'event' : this.mapBg())}>${s.vs ? this.vsBarHTML() : ''}${this.ui.benchOpen ? this.benchHTML() : this.stageHTML()}</main>
      <div class="sell-zone">${svgIcon(UI_ICON.coin, 'ui-ic gold')} 拖到这里出售</div>
      <section class="board-panel">
        ${s.pendingUnlocks > 0 ? `<div class="pending unlock">🔓 升级了！点任意一个带锁的格子解锁（还可解锁 ${s.pendingUnlocks} 个）</div>` : ''}
        ${s.pendingEnchant ? `<div class="pending">✨ 点一个伙伴施加「${enchantName(s.pendingEnchant, s.pendingEnchantLv)}」（${enchantDesc(s.pendingEnchant, s.pendingEnchantLv)}） <button class="btn sm ghost" data-act="drop-enchant">放弃</button></div>` : ''}
        ${this.ui.mode === 'item' ? `<div class="pending">🎒 ${s.items?.[this.ui.itemIdx ?? -1] === 'inherit' ? (this.ui.inheritFrom === undefined ? '先点要<b>交出</b>培养的伙伴' : '再点<b>接收</b>培养的伙伴') : '点一个伙伴使用'}「${itemDef(s.items?.[this.ui.itemIdx ?? -1] ?? 'whet').name}」 <button class="btn sm ghost" data-act="train-cancel">取消</button></div>` : ''}
        ${this.ui.mode === 'train' ? `<div class="pending">🏋️ 点一个普通品质的伙伴升到精良 <button class="btn sm ghost" data-act="train-cancel">取消</button></div>` : ''}
        ${gridHTML(s.board, unl, { id: 'myboard', unlockable: s.pendingUnlocks > 0, live: liveStatsOf(g.playerLoadout()) })}
        <div class="hud hud2">
          <div class="hud-left">
            <button class="hud-hero" data-act="hero-info" aria-label="主角信息">${avatarHTML(g.hero.art, g.hero.icon, 'hud-ava', 'hero_' + g.hero.id)}<span class="hud-lv">${s.level}</span></button>
            <button class="skill-orb${g.skill.where === 'battle' ? ' ready' : g.s.skillCd > 0 ? ' cd' : g.skillBlock() ? ' off' : ' ready'}${s.nextFx ? ' armed' : ''}" data-act="skill-info" aria-label="主角技能：${esc(g.skill.name)}" style="--p:${g.s.skillCd > 0 ? Math.round((1 - g.s.skillCd / g.skill.cd) * 100) : 100}">
              ${svgIcon(UI_ICON.enchant, 'orb-ic')}<b>${s.nextFx ? '✓' : g.s.skillCd > 0 ? g.s.skillCd : ''}</b></button>
          </div>
          <div class="hud-mid">
            <div class="hud-name"><b>${esc(g.hero.name)}</b><span class="hs-hp" title="主角生命">❤ ${hp}</span><span class="hud-skillname">地图技能·${esc(g.skill.name)}${g.skill.where === 'battle' ? '（战斗中施放）' : s.nextFx ? '（下场生效）' : g.s.skillCd > 0 ? `（冷却 ${g.s.skillCd}）` : '（可用）'}</span>${s.pact ? `<span class="hud-pact" title="血之契约：敌人生命 +25%，金币翻倍">🩸×${s.pact}</span>` : ''}</div>
            <div class="hud-stats">
              <span class="hs-gold" title="金币">${svgIcon(UI_ICON.coin, 'ui-ic gold')}${s.gold}</span>
              ${g.needStone ? `<button class="hs-stone${(s.stones ?? 0) > 0 && g.ascendable().length ? ' ready' : ''}" data-act="stones" title="升华石：两个同名精良 + 1 块 → 史诗">${svgIcon(UI_ICON.stone, 'ui-ic')}${s.stones ?? 0}</button>` : ''}
              ${s.vs?.kind === 'arena' ? '' : `<span class="hs-conf" title="信心（输一场扣 1）">${'♥'.repeat(Math.max(0, s.confidence))}<s>${'♥'.repeat(Math.max(0, g.maxConf - s.confidence))}</s></span>`}
              ${g.isTower ? `<span class="hs-cup" title="楼层">${svgIcon(UI_ICON.tower, 'ui-ic gold')}第 ${g.floor} 层</span>` : s.vs?.kind === 'arena' ? `<span class="hs-cup" title="回合">${svgIcon(UI_ICON.duel, 'ui-ic gold')}第 ${s.vs.round} 回合</span>` : g.isStory ? `<span class="hs-cup" title="章节">${svgIcon(UI_ICON.boss, 'ui-ic gold')}${g.chapters.indexOf(g.chapter) + 1}/${g.chapters.length}</span>` : `<span class="hs-cup" title="奖杯">${svgIcon(UI_ICON.arena, 'ui-ic gold')}${s.trophies}/${TROPHIES_TO_WIN}</span>`}
            </div>
            <div class="hud-exp" title="经验"><i style="width:${expPct}%"></i><span>Lv${s.level} · ${s.level >= MAX_LEVEL ? '满级' : `${s.exp}/${expToNext(s.level)}`}</span></div>
            <div class="hud-bottom">
              <div class="hud-relics">${relicSlotsHTML(s.relics, g.relicSlots, '', s.relicLv ?? {})}</div>
              ${g.s.tower || (s.gearBag ?? []).length || g.allUnits().some((x) => x.gear?.length) ? `<button class="bench-btn icon gear-btn" data-act="gear-bag" aria-label="器物">${svgIcon('gem-pendant', 'ui-ic gold')}${(s.gearBag ?? []).length ? `<i>${(s.gearBag ?? []).length}</i>` : ''}</button>` : ''}
              ${s.vs ? '' : `<button class="bench-btn icon lamp-btn" data-act="advisor" aria-label="灯灵" title="灯灵（DeepSeek）">${emIcon('lamp')}</button>`}
              <button class="bench-btn icon bag-btn" data-act="bag" aria-label="背包">${svgIcon(UI_ICON.bag, 'ui-ic gold')}${(s.items ?? []).length ? `<i>${(s.items ?? []).length}</i>` : ''}</button>
              <button class="bench-btn icon${this.ui.benchOpen ? ' on' : ''}" data-act="toggle-bench" aria-label="仓库">${svgIcon(UI_ICON.treasure, 'ui-ic gold')}<i>${g.benchUsed()}</i></button>
              <button class="hud-menu icon" data-act="menu" aria-label="菜单">${svgIcon(UI_ICON.tuner, 'ui-ic gold')}</button>
            </div>
          </div>
        </div>
      </section>
      <div class="toast${this.ui.toast ? ' show' : ''}">${esc(this.ui.toast)}</div>
      <div class="modal" hidden></div>
    </div>`;
    if (s.pendingRelic) this.showRelicReplace();
    else {
      g.syncEvo();
      if (s.pendingEvo?.length && (s.phase.kind === 'shop' || s.phase.kind === 'map' || s.phase.kind === 'reward' || s.phase.kind === 'treasure' || s.phase.kind === 'event')) this.showEvo(s.pendingEvo[0]);
    }
    this.syncVsTimer();
    this.syncLlm();
    this.coach();
  }

  // ───────── 新手分步提示（引导角色「小灯」） ─────────
  private coachTip(): [string, string] | undefined {
    const g = this.game;
    if (!g || this.meta.tipsOff || g.s.vs) return undefined;
    const s = g.s, ph = s.phase, seen = new Set(this.meta.tips ?? []);
    const owned = new Set(g.allUnits().map((u) => u.defId));
    const list: [string, string, boolean][] = [
      ['battle', '战斗是<b>自动</b>进行的：每个伙伴冷却转满就出手。<b>长按</b>任意卡牌看详情，右上角可以加速或跳过。', ph.kind === 'battle'],
      ['lose', '输了一场会扣一颗 ♥。别急：接下来会先给你<b>商店 / 训练</b>发育，再打关键战斗。', ph.kind === 'reward' && !(ph as { won?: boolean }).won],
      ['unlock', '升级了！点棋盘上一个<b>带锁的格子</b>解锁，就能多放伙伴。', s.pendingUnlocks > 0],
      ['map', g.isTower ? '这是高塔：每层打赢塔主就能上楼，营地会帮你存进度。' : g.isStory ? '选一条路线往前走。每段旅程的终点是<b>擂台或首领</b>，路上的商店、训练、奇遇都是为它做准备。' : `选一条路线往前走。终点的<b>擂台</b>赢了拿奖杯，集齐 ${TROPHIES_TO_WIN} 个就通关；路上的商店、训练、奇遇都是为它做准备。`, ph.kind === 'map'],
      ['scout', '地图上方的<b>「前方擂台 / 首领」</b>是侦察：这段旅程终点的对手已经定了（野怪 / 精英旁边的 🔍 也能看），点开看它的打法，提前在商店买<b>克制伙伴</b>。', ph.kind === 'map' && Object.values(this.scoutCache).some((c) => c.tags.length)],
      ['shop', '这是商店：<b>点卡片</b>看详情，把卡片<b>拖到棋盘</b>的空格上就买下了。拖到下方「出售」区可以卖掉。', ph.kind === 'shop' && (ph as { variant?: string }).variant !== 'enchanter'],
      ['merge', '商店里有你<b>已经拥有</b>的伙伴：再买一张同名的会<b>自动升星</b>，数值大幅提高。', ph.kind === 'shop' && ((ph as { items?: { type: string; id: string }[] }).items ?? []).some((it) => it && it.type === 'partner' && owned.has(it.id))],
      ['relic', '拿到<b>秘宝</b>了：它整局一直生效。点下方秘宝栏可以看效果，栏位满了要替换。', s.relics.length > 0],
      ['event', '奇遇：每个选项都写清了得失，<b>红字</b>是代价，量力而行。', ph.kind === 'event'],
      ['stone', '你有<b>升华石</b>：两个同名精良伙伴 + 1 块升华石 → 史诗。点金币旁边的石头图标使用。', !!g.needStone && (s.stones ?? 0) > 0],
      ['skill', g.skill.where === 'battle' ? '左下角的圆球是<b>主角技能</b>：它是战斗技能，战斗中点主角旁的技能按钮施放；地图上的「📜 技能」可以学更多技能。' : '左下角的圆球是<b>主角技能</b>：亮起时点一下，下一场战斗生效，用完要冷却几场。', s.segment >= 1 && s.skillCd === 0 && ph.kind === 'map'],
    ];
    const hit = list.find(([id, , on]) => on && !seen.has(id));
    return hit ? [hit[0], hit[1]] : undefined;
  }

  /** 灯灵战前提醒：下一步只能去擂台 / 首领时，提醒一次对手打法、克制和可用资源 */
  private nudged = '';
  private nudgeKey = '';
  private nudgeTip(): [string, string] | undefined {
    const g = this.game;
    if (!g || this.meta.nudgeOff || g.s.vs || g.isTower || g.s.phase.kind !== 'map') return undefined;
    if (g.s.options.length !== 1 || g.s.options[0] !== g.goal) return undefined;
    const key = `${g.s.segment}|${g.s.bossLosses ?? 0}|${g.s.arenas}`;
    if (this.nudged === key) return undefined;
    const sc = this.scoutInfo();
    if (!sc?.foe) return undefined;
    this.nudgeKey = key;
    const owned = new Set(g.allUnits().map((u) => u.defId));
    const lines: string[] = [];
    for (const t of sc.tags.slice(0, 2)) {
      const have = t.counters.filter((id) => owned.has(id)).map((id) => partnerDef(id).name);
      lines.push(`${t.icon}<b>${esc(t.name)}</b>：${esc(t.tip)}${have.length ? `（你已有 ${esc(have.slice(0, 2).join('、'))}）` : t.counters.length ? `（可以留意 ${esc(partnerDef(t.counters[0]).name)}）` : ''}`);
    }
    if (g.s.skillCd === 0 && g.skill.where !== 'battle') lines.push('主角技能<b>已就绪</b>，这一场记得用。');
    if (g.s.items?.length) lines.push(`背包里还有 <b>${g.s.items.length}</b> 个道具。`);
    if (!lines.length) return undefined;
    return ['nudge', `下一场是<b>${g.goal === 'boss' ? '首领' : '擂台'}</b>：${esc(sc.foe.name)}。<br>${lines.join('<br>')}`];
  }

  private coach() {
    this.root.querySelector('.coach')?.remove();
    const tip = this.coachTip();
    const nudge = tip ? undefined : this.nudgeTip();
    const t = tip ?? nudge;
    if (!t) return;
    const el = document.createElement('div');
    el.className = 'coach';
    el.dataset.id = t[0];
    el.innerHTML = `<span class="coach-ava">${artOrIcon('guide_lamp', undefined, 'coach-img', '🏮')}</span><div class="coach-body"><b>${nudge ? '灯灵提醒' : '小灯'}</b><p>${t[1]}</p><div class="coach-btns"><button class="btn sm pri" data-act="${nudge ? 'nudge-ok' : 'coach-ok'}">知道了</button><button class="btn sm ghost" data-act="${nudge ? 'nudge-off' : 'coach-off'}">${nudge ? '不再提醒' : '不再提示'}</button></div></div>`;
    this.root.appendChild(el);
  }

  /** 竞速对决：每次对决后（新的一段开始）在后台问一次发展方向 */
  private syncRacePlan() {
    const g = this.game!;
    const vs = g.s.vs!;
    const key = this.meta.deepseekKey;
    if (!key || (vs.plan && vs.plan.round === vs.round) || this.ui.llmRound === vs.round + 1000) return;
    if (g.s.phase.kind === 'battle' || g.s.phase.kind === 'over') return;
    const round = vs.round;
    this.ui.llmRound = round + 1000;
    void (async () => {
      try {
        const text = await askDeepseekWith(key, RACE_PROMPT, buildRaceState(g));
        if (this.game !== g || g.s.vs?.round !== round) return;
        const plan = parseRacePlan(text, g);
        if (!plan) throw new Error('回复格式不对');
        g.s.vs.plan = { races: plan.races, ids: plan.ids, round };
        g.s.vs.say = plan.say?.slice(0, 40);
        const names = plan.ids.map((id) => partnerDef(id).name);
        this.ui.llmLog = `主力种族：${plan.races.map((r) => RACE_INFO[r as Race]?.name ?? r).join('、') || '不限'}；想要：${names.join('、') || '无'}`;
        this.save();
        const bar = this.root.querySelector('.vs-bar');
        if (bar) {
          this.root.querySelector('.vs-say')?.remove();
          bar.outerHTML = this.vsBarHTML();
        }
      } catch {
        /* 没回应就按电脑自己的思路走 */
      }
    })();
  }

  /** DeepSeek 对手：新回合开始时去问它怎么备战（和玩家备战同时进行） */
  private syncLlm() {
    const g = this.game;
    const vs = g?.s.vs;
    if (g && vs?.llm && vs.kind === 'race') return this.syncRacePlan();
    if (!g || !vs?.llm || !vs.aiPending || this.ui.llmRound === vs.round) return;
    const key = this.meta.deepseekKey;
    const round = vs.round;
    this.ui.llmRound = round;
    if (!key) return;
    const still = () => this.game === g && g.s.vs?.round === round && g.s.vs.aiPending;
    void (async () => {
      const logs: string[] = [];
      try {
        // 秘宝回合要问两次：先选秘宝，再看商店
        for (let step = 0; step < 2 && still(); step++) {
          const text = await askDeepseek(key, buildState(g));
          if (!still()) return;
          const plan = parsePlan(text);
          if (!plan) throw new Error('回复格式不对');
          logs.push(...g.vsApplyAi(plan.actions, plan.say));
        }
        this.ui.llmLog = logs.join('、') || '什么也没买';
        this.save();
        const bar = this.root.querySelector('.vs-bar');
        if (bar) {
          this.root.querySelector('.vs-say')?.remove();
          bar.outerHTML = this.vsBarHTML();
        }
        if (g.s.vs?.say) this.toast(`DeepSeek：${g.s.vs.say}`);
      } catch (e) {
        if (this.game !== g) return;
        this.ui.llmLog = '本回合 DeepSeek 没有回应，由电脑大师代打';
        this.toast(`DeepSeek 没回应（${(e as Error).message || '网络问题'}），本回合由电脑大师代打`, true);
      }
    })();
  }

  // ───────── 对战模式 ─────────
  private vsTimer = 0;

  /** 顶部对战栏：双方灯火 */
  private vsBarHTML(): string {
    const g = this.game!;
    const vs = g.s.vs!;
    const ai = HERO_MAP[vs.ai.heroId];
    const bar = (v: number) => `<span class="vs-lamp"><i style="width:${(Math.max(0, v) / VS_LAMP) * 100}%"></i></span>`;
    return `<div class="vs-bar">
      <span class="vs-side me">${avatarHTML(g.hero.art, g.hero.icon, 'vs-ava', 'hero_' + g.hero.id)}<span><b>${svgIcon(UI_ICON.flame, 'ui-ic')}${vs.lamp[0]}</b>${bar(vs.lamp[0])}</span></span>
      <span class="vs-mid"><small>${vs.kind === 'arena' ? `第 ${vs.round} 回合` : `第 ${vs.round + 1} 次对决前`}</small><b>VS</b>${vs.llm && vs.kind === 'arena' ? `<span class="vs-status">${vs.aiPending ? 'DeepSeek 思考中…' : 'DeepSeek 已备战'}</span>` : ''}</span>
      <button class="vs-side foe" data-act="vs-foe" aria-label="查看对手">${avatarHTML(ai.art, ai.icon, 'vs-ava', 'hero_' + ai.id)}<span><b>${svgIcon(UI_ICON.flame, 'ui-ic')}${vs.lamp[1]}</b>${bar(vs.lamp[1])}<small>${vs.llm ? 'DeepSeek' : '电脑·' + VS_LEVEL_NAME[vs.aiLevel]}</small></span></button>
    </div>${vs.say ? `<div class="vs-say">「${esc(vs.say)}」</div>` : ''}`;
  }

  /** 灯火对决的备战倒计时：时间到自动开战 */
  private syncVsTimer() {
    const g = this.game;
    const vs = g?.s.vs;
    const active = !!g && vs?.kind === 'arena' && g.s.phase.kind === 'shop';
    if (!active) {
      clearInterval(this.vsTimer);
      this.vsTimer = 0;
      return;
    }
    if (this.ui.vsTimerRound !== vs!.round || !this.ui.vsDeadline) {
      this.ui.vsTimerRound = vs!.round;
      this.ui.vsDeadline = Date.now() + VS_PREP_SECONDS * 1000;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil(((this.ui.vsDeadline ?? 0) - Date.now()) / 1000));
      const el = this.root.querySelector('.vs-timer');
      if (el) {
        el.textContent = left + 's';
        el.classList.toggle('hurry', left <= 10);
      }
      if (left <= 0) {
        clearInterval(this.vsTimer);
        this.vsTimer = 0;
        const gg = this.game;
        if (!gg || gg.s.vs?.kind !== 'arena' || gg.s.phase.kind !== 'shop' || this.ui.vsTimerRound !== gg.s.vs.round) return;
        // 时间到：放弃手上的附魔，直接开战
        gg.s.pendingEnchant = undefined;
        gg.s.pendingEnchantLv = undefined;
        this.ui.mode = 'normal';
        this.closeModal();
        this.toast('时间到，开战！');
        gg.advance();
        this.save();
        this.render();
      }
    };
    tick();
    if (!this.vsTimer) this.vsTimer = window.setInterval(tick, 250);
  }

  /** AI 工坊（DeepSeek 设计挑战 / 对话改内容） */
  private openAiStudio(tab: 'challenge' | 'chat' | 'story' = 'challenge') {
    this.stopBattle?.();
    void import('./aiStudio').then(({ mountAiStudio }) => mountAiStudio(this.root, {
      key: this.meta.deepseekKey,
      onBack: () => this.title(),
      onNeedKey: () => { this.title(); this.act('deepseek', document.body); },
      toast: (m, bad) => this.toast(m, bad),
      onStart: (spec: AiChallenge) => this.startAiChallenge(spec),
      onStartStory: (story, heroId, diff) => this.startAiStory(story, heroId, diff as Difficulty),
    }, tab), () => this.toast('加载失败，请检查网络后重试', true));
  }

  private startAiStory(story: AiStory, heroId: string, difficulty: Difficulty) {
    this.game = Game.newRun(heroId, undefined, { mode: 'story', difficulty, story: story.chapters });
    this.meta.runs++;
    saveMeta(this.meta);
    this.ui = { mode: 'normal', toast: '', benchOpen: false };
    this.save();
    this.render();
  }

  private startAiChallenge(spec: AiChallenge) {
    this.game = Game.newRun(spec.heroId, undefined, { mode: 'classic', difficulty: 'normal', races: spec.rules.races, championFight: false, custom: spec });
    this.meta.runs++;
    saveMeta(this.meta);
    this.ui = { mode: 'normal', toast: '', benchOpen: false };
    this.save();
    this.render();
    setTimeout(() => this.modal(`<h3>${esc(spec.title)}</h3><p>${esc(spec.story)}</p>${spec.notes ? `<p class="muted small">${esc(spec.notes)}</p>` : ''}<p class="muted small">7 座擂台的对手由 DeepSeek 设计，野怪和商店照常。</p>`), 200);
  }

  /** 难度微调面板 */
  private adjustModal(aiReply?: string) {
    const g = this.game!;
    const a = this.ui.adj ?? { hp: 0, atk: 0 };
    const chips = (k: 'hp' | 'atk', vals: number[]) => vals.map((v) => `<button class="chip-opt${a[k] === v ? ' on' : ''}" data-act="adj-pick" data-k="${k}" data-v="${v}">${v > 0 ? '+' : ''}${v}%</button>`).join('');
    const custom = (k: 'hp' | 'atk', vals: number[]) => (vals.includes(a[k]) ? '' : `<button class="chip-opt on">${a[k] > 0 ? '+' : ''}${a[k]}%</button>`);
    const HP = [-20, 0, 10, 25, 50, 100], ATK = [-20, 0, 10, 20, 35, 60];
    this.modal(`<h3>难度微调</h3>
      <p class="muted small">只影响这一局之后的敌人（野怪、精英、擂台、首领都算），随时可以改回 0。${g.s.adjust?.note ? `当前：${esc(g.s.adjust.note)}` : ''}</p>
      <div class="adj-row"><b>敌人生命</b><div class="ai-chips">${chips('hp', HP)}${custom('hp', HP)}</div></div>
      <div class="adj-row"><b>敌人效果<small>（伤害 / 燃烧 / 剧毒 / 护甲 / 治疗都按比例）</small></b><div class="ai-chips">${chips('atk', ATK)}${custom('atk', ATK)}</div></div>
      <button class="btn pri wide" data-act="adj-apply">应用：生命 ${a.hp >= 0 ? '+' : ''}${a.hp}%、效果 ${a.atk >= 0 ? '+' : ''}${a.atk}%</button>
      <div class="adj-ai"><b>问 DeepSeek</b><small class="muted">它会看你现在的阵容、等级和战绩，给出建议的数值（会参考 AI 记忆）</small>
        <div class="ai-row"><input class="adj-wish" maxlength="80" placeholder="例如：后面太简单了，想打得紧张一点"><button class="btn sm" data-act="adj-ai">问问</button></div>
        <p class="adj-ai-out small">${aiReply ? esc(aiReply) + '（已填入上面，点"应用"生效）' : ''}</p></div>`);
  }

  /** 塔主信息 + 胜率估算 */
  private towerBossPanel(): string {
    const g = this.game!;
    const boss = g.towerBoss().loadout;
    const key = g.floor + '|' + JSON.stringify(g.playerLoadout());
    if (this.ui.odds?.key !== key) {
      const o = g.towerOdds();
      this.ui.odds = { key, win: o.win, left: o.avgLeftPct };
    }
    const { win, left } = this.ui.odds;
    const pct = Math.round(win * 100);
    const tone = pct >= 70 ? 'good' : pct >= 40 ? 'mid' : 'bad';
    const p2 = boss.phase2;
    return `<div class="th-bosspanel">
      <button class="tb-top" data-act="tower-boss">${avatarHTML(boss.art, boss.icon, 'tb-ava', boss.img)}<span><b>第 ${g.floor} 层塔主</b><small>生命 ${boss.maxHp} · ${boss.board.length} 个伙伴 · ${boss.relicIds.length} 个秘宝${p2 ? ' · <i class="tb-p2">有第二形态</i>' : ''}</small>${(boss.traits ?? []).length ? `<small class="tb-traits">${(boss.traits ?? []).filter(isTrait).map((id) => `${TRAITS[id].icon}${TRAITS[id].name}`).join(' · ')}</small>` : ''}<small class="tb-link">点这里查看塔主阵容 ›</small></span></button>
      <div class="tb-odds ${tone}"><span>预估胜率 <b>约 ${pct}%</b>${win > 0 ? `<small>（赢时平均剩 ${left}% 生命）</small>` : ''}</span><i style="--p:${pct}%"></i></div>
      <button class="btn big wide ${tone === 'bad' ? 'warn' : 'pri'} tb-go" data-act="node" data-node="arena">${tone === 'bad' ? '硬闯塔主' : '挑战塔主'}</button>
    </div>`;
  }

  /** 爬塔：本层大厅。想打多少场都行，够强了再挑战塔主 */
  private towerHubHTML(): string {
    const g = this.game!;
    const s = g.s;
    const n = s.floorFights ?? 0;
    const al = g.floorAlert;
    const R = CONFIG.reward;
    const fl = Math.floor(s.segment / 2);
    const T = CONFIG.tower;
    const gold = (base: number) => Math.round(base * (1 + T.goldPerFloor * s.segment) * al.gold * g.diff.gold);
    const info: Partial<Record<NodeType, [string, string]>> = {
      wild: ['野怪 · 练级', `约 ${gold(R.wildGold)} 金 · 伙伴经验 +${T.xpWild + fl} · 可俘获伙伴`],
      elite: ['精英', `约 ${gold(R.eliteGold)} 金 · 伙伴经验 +${T.xpElite + fl} · 秘宝三选一`],
      shop: ['商人', '买伙伴、道具、秘宝（楼层越高品质越好）'],
      forge: ['词条工坊', '洗练 / 重铸 / 升品 / 转移词条'],
      enchanter: ['附魔工坊', '附魔（随机效果和品质，可重随）、药剂'],
      event: ['奇遇', '随机事件，有好有坏'],
      training: ['训练场', g.isTower ? '本层一次：免费提升一个伙伴的品质，或获得经验' : '免费升星一个伙伴，或获得经验'],
    };
    const card = (t: NodeType) => `<button class="th-card n-${t}" data-act="node" data-node="${t}"><span class="th-ic">${artOrIcon('node_' + t, UI_ICON[t as keyof typeof UI_ICON], 'node-ic')}</span><b>${info[t]?.[0] ?? NODE_INFO[t].name}</b><small>${info[t]?.[1] ?? NODE_INFO[t].desc}</small></button>`;
    const acts = s.options.filter((t) => t !== 'arena');
    return `<div class="tower-hub">
      <div class="th-head"><b>${svgIcon(UI_ICON.tower, 'ui-ic gold')} 高塔 · 第 ${g.floor} 层</b><small>${this.meta.towerBest ? `最高第 ${this.meta.towerBest} 层 · ` : ''}已通过 ${s.trophies} 层</small></div>${s.tower ? `<div class="th-zone"><b>${esc(zoneOf(g.floor).name)}</b> <small>${esc(zoneOf(g.floor).desc)}</small></div>` : ''}
      <p class="th-alert">${n ? `本层已战斗 ${n} 场：怪物被惊动 <b>强度 +${Math.round(al.power * 100)}%</b>${al.capped ? '（已到上限，小怪和精英始终比塔主弱）' : ''}，金币 <b>×${al.gold.toFixed(2)}</b>（经验不减）` : '本层的怪物还在沉睡。在这一层打怪、逛商店、培养伙伴，够强了再挑战塔主。'}</p>
      ${this.towerBossPanel()}
      ${this.lampBarHTML()}
      <p class="th-note">胜利：上楼、三选一秘宝、伙伴经验 +${T.xpBoss + fl * 2}；失败：信心 -1，回到本层继续练</p>
      ${(s.xpPool ?? 0) > 0 ? `<p class="th-note">经验池 <b>${s.xpPool}</b> 点：每场战斗最多 ${T.poolPerFight} 点分给阵上等级最低的伙伴</p>` : ''}
      <div class="th-grid">${acts.map(card).join('')}${g.hasSkillShop ? `<button class="th-card n-skill" data-act="open-skills"><span class="th-ic">${IMAGES.node_skill ? artOrIcon('node_skill', '', 'node-ic') : '<span class="poi-emoji">📜</span>'}</span><b>技能</b><small>${(s.learnA?.length ?? 0) + (s.learnP?.length ?? 0) ? `已学 ${(s.learnA?.length ?? 0) + (s.learnP?.length ?? 0)} 个 · ` : ''}每 5 层换一批：1 个主动、2 个被动</small></button>` : ''}<button class="th-card n-workshop" data-act="open-workshop"><span class="th-ic">${IMAGES.node_workshop ? artOrIcon('node_workshop', '', 'node-ic') : '<span class="poi-emoji">🏮</span>'}</span><b>灯火工坊</b><small>召唤伙伴（引魂灯 ×${s.lanterns ?? 0}）· 随身灯器${s.lampOffer ? ' · <b class="good">有新灯器可选</b>' : ''}</small></button></div>
    </div>`;
  }

  /** 高塔大厅：随身灯器一栏（点一下切换点亮的那盏） */
  private lampBarHTML(): string {
    const g = this.game!;
    const s = g.s;
    if (!s.lamps) return '';
    if (s.lampOffer && !s.lamps.length) return `<button class="btn wide pri lamp-pick-cta" data-act="open-workshop">🏮 先挑一盏随身灯器（秘宝之外主角随身带的，会成长）</button>`;
    const chips = s.lamps.map((t, i) => { const d = LAMP_TOOL_MAP[t.id]; return `<button class="chip lamp-chip${i === (s.lampOn ?? 0) ? ' on' : ''}" data-act="lamp-on" data-i="${i}" title="${esc(d.desc(t.lv))}">${d.icon} ${esc(d.name)} <small>Lv${t.lv}</small></button>`; }).join('');
    const a = g.activeLamp;
    return `<div class="lamp-bar"><span class="muted small">随身灯器（点亮的那盏生效，点一下切换）</span><div class="hs-row">${chips}${s.lampOffer ? '<button class="chip good" data-act="open-workshop">✨ 新灯器</button>' : ''}</div>${a ? `<small class="muted">${esc(LAMP_TOOL_MAP[a.id].desc(a.lv))}</small>` : ''}</div>`;
  }

  /** 工坊 · 随身灯器 */
  private lampSectionHTML(): string {
    const g = this.game!;
    const s = g.s;
    const L = CONFIG.lamp;
    const lamps = s.lamps ?? [];
    const on = s.lampOn ?? 0;
    const full = lamps.length >= L.max;
    const offer = s.lampOffer ?? [];
    const row = (t: { id: string; lv: number; xp: number }, i: number) => {
      const d = LAMP_TOOL_MAP[t.id];
      const max = t.lv >= LAMP_TOOL_MAX_LV;
      const price = g.lampUpPrice(t);
      return `<div class="lamp-row${i === on ? ' on' : ''}"><span class="lamp-ic">${d.icon}</span><span class="lamp-txt"><b>${esc(d.name)} Lv${t.lv}${i === on ? ' · 点亮中' : ''}</b><small>${esc(d.desc(t.lv))}</small><small class="muted">${esc(d.vs)}${max ? ' · 已满级' : ` · 经验 ${t.xp}/${g.lampXpNeed(t.lv)} · 下一级：${esc(d.desc(t.lv + 1))}`}</small></span><span class="bag-btns">${i === on ? '' : `<button class="btn sm pri" data-act="lamp-on" data-i="${i}">点亮</button>`}${max ? '' : `<button class="btn sm" data-act="lamp-up" data-i="${i}"${s.gold < price ? ' disabled' : ''}>添灯油 ${price} 金</button>`}</span></div>`;
    };
    const offerHTML = offer.length ? `<div class="lamp-offer"><b>✨ ${lamps.length ? '新灯器，挑一盏' : '挑一盏随身灯器'}</b>${full ? `<small class="muted">已经带了 ${L.max} 盏：挑中后选一盏换掉（换掉的那盏等级不保留）</small>` : ''}${offer.map((id) => { const d = LAMP_TOOL_MAP[id]; return `<div class="lamp-row"><span class="lamp-ic">${d.icon}</span><span class="lamp-txt"><b>${esc(d.name)}</b><small>${esc(d.desc(1))} → 满级 ${esc(d.desc(LAMP_TOOL_MAX_LV))}</small><small class="muted">${esc(d.vs)}</small></span><span class="bag-btns">${full ? lamps.map((t, i) => `<button class="btn sm" data-act="lamp-pick" data-id="${id}" data-i="${i}">换掉${esc(LAMP_TOOL_MAP[t.id].name)}</button>`).join('') : `<button class="btn sm pri" data-act="lamp-pick" data-id="${id}">带上</button>`}</span></div>`; }).join('')}${lamps.length ? '<button class="btn sm ghost" data-act="lamp-skip">都不要</button>' : ''}</div>` : '';
    return `<section class="ws-sec"><h3>🏮 随身灯器 <small>带着 ${lamps.length} / ${L.max} 盏</small></h3>
      <p class="muted small">秘宝之外主角随身带的道具。同时只点亮 1 盏，战斗之间随时换（在高塔大厅点一下就行）。点亮的那盏打赢就涨经验（野怪 ${L.xpWild}、精英 ${L.xpElite}、塔主 ${L.xpBoss}），最高 ${LAMP_TOOL_MAX_LV} 级；也可以花金币「添灯油」直接升 1 级。每 ${L.offerEvery} 层的塔主送一盏新的让你挑。看区域换灯：毒沼点避毒、齿轮点破甲、书库点定神……</p>
      ${offerHTML}
      ${lamps.map(row).join('')}
    </section>`;
  }

  /** 词条工坊（爬塔）：选一个伙伴，洗练 / 重铸 / 升品 */
  private forgeHTML(): string {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'forge') return '';
    const units = g.allUnits();
    const sel = units.find((u) => u.uid === this.ui.forgeUid) ?? units[0];
    const row = (u: Placed) => {
      const d = partnerDef(u.defId);
      const q = u.qual ?? 0;
      return `<button class="fg-unit qual-${q}${sel && u.uid === sel.uid ? ' on' : ''}" data-act="forge-pick" data-uid="${u.uid}">${artOrIcon(d.id, d.art, 'fg-ava', d.icon)}<span><b>${esc(d.name)} Lv${u.lv ?? 1}</b><small>${QUALITY_NAME[q]} · ${(u.affixes ?? []).length} 条词条</small></span></button>`;
    };
    const btn = (kind: 'reroll' | 'reset' | 'upgrade' | 'move', label: string, hint: string, off: boolean) => {
      const cost = sel ? g.forgeCost(kind, sel) : 0;
      return `<button class="btn ev-opt${off ? '' : ' pri'}" data-act="forge-do" data-kind="${kind}" ${off || g.s.gold < cost ? 'disabled' : ''}><b>${label}${off ? '' : ` · ${cost} 金`}</b><small>${hint}</small></button>`;
    };
    const q = sel?.qual ?? 0;
    return `<div class="forge">
      <div class="st-head"><b>${svgIcon(UI_ICON.forge, 'ui-ic gold')} 词条工坊</b><button class="btn sm pri" data-act="leave">离开</button></div>
      <div class="fg-list">${units.map(row).join('')}</div>
      ${sel ? `<div class="fg-detail">${affixLinesHTML(sel)}</div>
      <div class="ev-opts fg-opts">
        ${btn('reroll', '洗练', '词条种类不变，数值重新随机', q === 0)}
        ${btn('reset', '重铸', '词条种类和数值都重新随机', q === 0)}
        ${btn('upgrade', '提升品质', q >= 2 ? '工坊最多升到史诗；传说要两张同名史诗合成' : ph.upgraded ? '每次工坊只能升一次品质' : `升到${QUALITY_NAME[q + 1]}，词条按新品质重算并多一条（每次工坊限一次）`, q >= 2 || !!ph.upgraded)}
        ${btn('move', this.ui.forgeMove !== undefined ? '转移中：点上面接收的伙伴' : '转移词条', '和另一个伙伴互换品质和全部词条（换伙伴时用）：史诗换给白板，白板变史诗、原来的变白板', q === 0)}
      </div>` : '<p class="muted">没有伙伴</p>'}
      <p class="muted small center">每次使用后，这个工坊的价格 +2（随楼层上涨）</p>
    </div>`;
  }

  /** 对决结算 */
  private vsResultHTML(): string {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'vsResult') return '';
    const vs = g.s.vs!;
    const ended = vs.lamp[0] <= 0 || vs.lamp[1] <= 0 || (vs.kind === 'arena' && vs.round >= VS_MAX_ROUNDS);
    return `<div class="vs-result ${ph.won ? 'win' : 'lose'}">
      <h2 class="vr-title">${ph.won ? '对决胜利' : '对决失败'}</h2>
      <p class="vr-dmg">${ph.won ? `对手的灯火 <b class="bad">-${ph.dmg}</b>` : `你的灯火 <b class="bad">-${ph.dmg}</b>`}</p>
      <div class="vr-lamps"><span>你 ${svgIcon(UI_ICON.flame, 'ui-ic')}<b>${vs.lamp[0]}</b></span><span>对手 ${svgIcon(UI_ICON.flame, 'ui-ic')}<b>${vs.lamp[1]}</b></span></div>
      <p class="muted small">扣除的灯火 = 1 + 回合数的三分之一 + 胜方存活伙伴数的三分之一（最多 12）</p>
      ${ph.gold ? `<p class="good">对决奖励 +${ph.gold} 金</p>` : ''}
      ${ph.note ? `<p class="muted">${esc(ph.note)}</p>` : ''}
      <button class="btn pri big wide" data-act="leave">${ended ? '查看结果' : vs.kind === 'arena' ? '下一回合' : '继续冒险'}</button>
    </div>`;
  }

  /** 爬塔：已有同名同品质 → 再买一张就合成升品质 */
  private ownedTwin(defId: string, q: number, star = 1) {
    return this.game!.allUnits().some((u) => u.defId === defId && u.star === star && (u.qual ?? 0) === q) ? 2 : 0;
  }

  /** 已拥有的同名同星数量（有 1 个就能和新买的合成升星） */
  private owned1(defId: string, star = 1) {
    return this.game!.allUnits().filter((u) => u.defId === defId && u.star === star).length;
  }

  /** 新流程：本段清单进度 */
  private flowHeadHTML(goalName: string): string {
    const g = this.game!;
    const s = g.s;
    const r = s.roster ?? [];
    if (!r.length) return `清单打完了！前方就是${goalName}${(s.bossLosses ?? 0) ? `（已被削弱 ${(s.bossLosses ?? 0) * 10}%）` : ''}${s.extras ? ` · 还能先去别处 ${s.extras} 次` : ''}`;
    const w = r.filter((f) => f.node === 'wild').length, e = r.filter((f) => f.node === 'elite').length;
    return `先打完${w ? ` 野怪×${w}` : ''}${w && e ? '、' : ''}${e ? ` 精英×${e}` : ''}，再挑战${goalName.replace(/^首领/, '')}${s.extras ? ` · 可去别处 ${s.extras} 次` : ''}`;
  }

  /** 打赢精英 / 首领后的三选一技能卡（拱门卡面、圆形图标、名字绶带、红色「选择」） */
  private skillPickHTML(replaceFor?: string): string {
    const g = this.game!;
    const s = g.s;
    const p = s.skillPick;
    if (!p) return '';
    const lv = s.level;
    if (replaceFor) {
      const d = SKILL_MAP[replaceFor];
      const list = d.kind === 'active' ? s.learnA ?? [] : s.learnP ?? [];
      return `<div class="skpick"><div class="skp-box"><h3 class="skp-title">学「${esc(d.name)}」要忘掉哪一个？</h3>
        <div class="skp-cards">${list.map((id) => this.skpCard(id, lv, `<button class="skp-btn" data-act="skpick" data-id="${replaceFor}" data-replace="${id}">替换</button>`)).join('')}</div>
        <div class="skp-foot"><button class="btn ghost" data-act="skpick-back">算了</button></div></div></div>`;
    }
    return `<div class="skpick"><div class="skp-box">
      <h3 class="skp-title"><span>✦</span> 选择一个技能 <span>✦</span></h3>
      <p class="skp-sub">打赢${NODE_INFO[(s.phase as { node: NodeType }).node]?.name ?? '强敌'}的奖励 · 免费学会 · 主动最多 2 个，被动最多 2 个</p>
      <div class="skp-cards">${p.offers.map((id, i) => this.skpCard(id, lv, `<button class="skp-btn" data-act="skpick" data-id="${id}">选择</button>`, i)).join('')}</div>
      <div class="skp-foot">
        <button class="btn ghost sm" data-act="skpick-refresh"${p.refresh > 0 ? '' : ' disabled'}>⟳ 刷新 <small>${p.refresh > 0 ? '免费' : '已用'}</small></button>
        <button class="btn ghost sm" data-act="skpick-skip">跳过</button>
      </div></div></div>`;
  }
  private skpCard(id: string, lv: number, btn: string, i = 0) {
    const d = SKILL_MAP[id];
    return `<div class="skp-card ${d.kind}" style="--skc:${d.color};--i:${i}">
      <div class="skp-arch"><span class="skp-ic">${skillIconHTML(d, IMAGES)}</span></div>
      <div class="skp-name"><b>${esc(d.name)}</b></div>
      <small class="skp-kind">${d.kind === 'active' ? '主动技能' : '被动技能'}</small>
      <p class="skp-desc">${esc(d.desc(lv))}</p>
      ${btn}
    </div>`;
  }

  /** 技能页：我的战斗技能 + 技能商店（新流程的地图上） */
  private showSkills(replaceFor?: string) {
    const g = this.game!;
    const s = g.s;
    const lv = s.level;
    const sig = heroSignature(g.hero.id);
    const card = (id: string, extra = '') => {
      const d = SKILL_MAP[id];
      return `<div class="skc ${d.kind}" style="--skc:${d.color}"><span class="skc-ic">${skillIconHTML(d, IMAGES)}</span><div class="skc-main"><b>${esc(d.name)}</b><small>${d.kind === 'active' ? '主动' : '被动'}${d.hero ? ' · 招牌' : ''}</small><p>${esc(d.desc(lv))}</p></div>${extra}</div>`;
    };
    const mine = [sig?.id, ...(s.learnA ?? []), ...(s.learnP ?? [])].filter((x): x is string => !!x);
    let shop = '';
    if (g.hasSkillShop && s.phase.kind === 'map') {
      const offers = g.skillOffers();
      const bought = s.skillShop?.bought ?? [];
      if (replaceFor) {
        const d = SKILL_MAP[replaceFor];
        const list = d.kind === 'active' ? s.learnA ?? [] : s.learnP ?? [];
        shop = `<h4>学「${esc(d.name)}」要替换哪一个？（被替换的技能会忘掉）</h4>${list.map((id) => card(id, `<button class="btn sm warn" data-act="buy-skill" data-id="${replaceFor}" data-replace="${id}">替换</button>`)).join('')}<button class="btn wide" data-act="open-skills">算了</button>`;
      } else {
        shop = `<h4>📜 技能商店 <small class="muted">${g.isTower ? "每 5 层换一批" : "每段换一批"} · 主动最多学 2 个，被动最多 2 个</small></h4>${offers.map((id) => {
          const sold = bought.includes(id);
          const price = g.skillPrice(id);
          return card(id, sold ? '<span class="skc-sold">已学</span>' : `<button class="btn sm pri" data-act="buy-skill" data-id="${id}"${s.gold < price ? ' disabled' : ''}>${price} 金</button>`);
        }).join('')}`;
      }
    }
    this.modal(`<div class="skill-shop">
      <h3>战斗技能</h3>
      <p class="muted small">主动技能在战斗中点主角旁的按钮施放：开场 1 个技能点，第 6 秒再攒 1 个（只攒一次）。数值随主角等级（现在 Lv${lv}）提高。设置里可以改成自动施放。</p>
      ${mine.map((id) => card(id)).join('')}
      ${shop}
    </div>`);
  }

  private benchHTML(): string {
    const g = this.game!;
    return `<div class="bench-view">
      <div class="st-head"><b>${svgIcon(UI_ICON.treasure, 'ui-ic gold')} 仓库（${g.benchUsed()}/${BENCH_SIZE} 格）</b><button class="btn sm pri" data-act="toggle-bench">收起</button></div>
      ${gridHTML(g.s.bench, BENCH_CELLS, { id: 'benchgrid' })}
      <p class="muted small center">把伙伴在仓库和下方阵型之间拖动；拖到顶部栏出售</p>
    </div>`;
  }

  private stageHTML(): string {
    const g = this.game!;
    const s = g.s;
    const ph = s.phase;
    switch (ph.kind) {
      case 'map': {
        if (g.isTower) return this.towerHubHTML();
        const N = g.steps;
        const isBoss = g.goal === 'boss';
        const goalName = isBoss ? `首领「${g.chapter.boss.name}」` : g.isTower ? `第 ${g.floor} 层守层者` : '奖杯擂台';
        const head = g.s.custom ? `${esc(g.s.custom.title)} · 第 ${s.segment + 1} 段` : g.isTower ? `爬塔 · 第 ${g.floor} 层 <small>${(this.meta.towerBest ?? 0) ? `最高 ${this.meta.towerBest}` : ''}</small>` : g.isStory ? `第 ${g.chapters.indexOf(g.chapter) + 1} 章 · ${g.chapter.name} <small>${(s.segment % SEGMENTS_PER_CHAPTER) + 1}/${SEGMENTS_PER_CHAPTER}</small>${g.chapterRule ? ` <span class="ch-rule" title="${esc(g.chapterRule.desc)}">${g.chapterRule.icon} ${esc(g.chapterRule.name)}：${esc(g.chapterRule.desc)}</span>` : ''}` : `第 ${s.segment + 1} 段旅程`;
        const flow = g.newFlow;
        const roster = s.roster ?? [];
        const atGoal = flow ? !roster.length : s.step >= N && !s.detour;
        const trail = (s.trail ?? []).slice(0, s.step);
        // 坐标（百分比）：足迹在底部，从左往右；选项在中间；终点在顶部
        const opts = flow ? s.options.filter((t) => t !== g.goal) : atGoal ? [] : s.options;
        // 4 个以上选项：分两排（上排战斗，下排其他地点）
        // 4 个：一排 4 个小徽章；5 个以上：两排错开（上排 3 个、下排夹在中间），避免上下叠在一起
        const two = opts.length > 4;
        const row1 = two ? Math.ceil(opts.length / 2) : opts.length;
        const spread = (n: number, i: number) => (n === 1 ? 50 : n === 2 ? [28, 72][i] : n === 3 ? [16, 50, 84][i] : [13, 37.7, 62.3, 87][i] ?? 50);
        const xs = opts.map((_, i) => (i < row1 ? spread(row1, i) : row1 === 3 && opts.length - row1 === 2 ? [33, 67][i - row1] : spread(opts.length - row1, i - row1)));
        const OY = flow ? 70 : 58;
        const ys = opts.map((_, i) => (two ? (i < row1 ? OY - 11 : OY + 13) : OY));
        const packed = opts.length >= 4 ? ' packed' : '';
        const tx = (i: number) => (trail.length <= 1 ? 50 : 18 + (64 * i) / (trail.length - 1));
        const ty = (i: number) => 90 - Math.sin((i / Math.max(1, trail.length - 1)) * Math.PI) * 3;
        const ox = trail.length ? tx(trail.length - 1) : 50, oy = trail.length ? ty(trail.length - 1) : 92;
        const futureN = flow ? 0 : s.detour ? s.detour - 1 : Math.max(0, N - s.step - 1);
        const goalY = atGoal ? 40 : 15;
        // 新流程：特殊商人来了，顶上一排变成 商店 · 商人 · 擂台 · 技能，擂台往右挪一点
        const goalX = flow && s.merchant && !atGoal ? 61 : 50;
        const paths = [
          // 走过的足迹
          trail.length > 1 ? `<path class="p-done" d="M ${trail.map((_, i) => `${tx(i)} ${ty(i)}`).join(' L ')}"/>` : '',
          // 从脚下分岔到各个选项
          ...opts.map((_, i) => `<path class="p-next" d="M ${ox} ${oy} C ${ox} ${oy - 14}, ${xs[i]} ${ys[i] + 16}, ${xs[i]} ${ys[i] + 7}"/>`),
          // 选项之后通往终点
          atGoal ? `<path class="p-next" d="M ${ox} ${oy} C ${ox} ${oy - 20}, ${goalX} ${goalY + 24}, ${goalX} ${goalY + 10}"/>` : `<path class="p-far" d="M 50 ${OY - 9} C 50 ${goalY + 30}, ${goalX} ${goalY + 24}, ${goalX} ${goalY + 8}"/>`,
        ].join('');
        const future = Array.from({ length: futureN }, (_, i) => `<i class="sm-dot" style="top:${OY - 12 - ((OY - 12 - goalY - 8) * (i + 1)) / (futureN + 1)}%"></i>`).join('');
        // 新流程：清单里的怪（输过的显示「再战」）
        const flowDesc = (t: NodeType) => {
          if (!flow) return undefined;
          if (t === 'wild' || t === 'elite') {
            const f = roster.find((x) => x.node === t);
            const n = roster.filter((x) => x.node === t).length;
            return f?.lost ? `再战！上次输给了它${t === 'elite' ? ' · 再输不扣信心' : ''}${g.rematchEase(f) ? ` · 已变弱 ${g.rematchEase(f) * CONFIG.flow.rematchEase}%` : ''}${n > 1 ? ` · 还有 ${n} 场` : ''}` : t === 'wild' ? `必须打完${n > 1 ? ` · 还有 ${n} 场` : ''} · 输了不扣信心` : `必须打完 · 赢了选秘宝${n > 1 ? ` · 还有 ${n} 场` : ''}`;
          }
          if (t === 'training') return s.trainHeld ? '留着的训练场，随时可以来' : '免费升星一个伙伴；也可以稍后再来';
          return undefined;
        };
        // 战斗节点：难度星 + 奖励图标；已经交过手的敌人 / 首领直接显示头像
        const FIGHT: Partial<Record<NodeType, number>> = { wild: 1, elite: 2, arena: 3, boss: 3 };
        const nodeMeta = (t: NodeType) => {
          const st = FIGHT[t];
          if (!st) return '';
          const rw = ['🪙', t !== 'wild' ? '💎' : '', t !== 'wild' && g.hasSkillShop && !s.vs ? '📜' : '', (t === 'arena' || t === 'boss') && flow ? '💠' : '', t === 'arena' && !g.isStory && !g.isTower ? '🏆' : ''].filter(Boolean);
          return `<span class="mn-meta"><i class="mn-stars">${'★'.repeat(st)}<s>${'★'.repeat(3 - st)}</s></i><i class="mn-rw" title="奖励：金币${t !== 'wild' ? ' · 秘宝' : ''}${rw.includes('📜') ? ' · 三选一技能' : ''}">${rw.join('')}</i></span>`;
        };
        const nodeIc = (t: NodeType) => {
          const known = flow && (t === 'wild' || t === 'elite') ? roster.find((f) => f.node === t)?.enemy ?? this.scoutInfo(t)?.foe : undefined;
          if (known) return `<span class="mn-ic foe">${avatarHTML(known.art, known.icon, '', known.img)}</span>`;
          if (t === 'boss' && g.isStory && IMAGES[bossImg(g.chapter.boss)]) return `<span class="mn-ic foe boss"><img src="${IMAGES[bossImg(g.chapter.boss)]}" alt="" draggable="false"></span>`;
          return `<span class="mn-ic">${artOrIcon('node_' + t, UI_ICON[t], 'node-ic')}</span>`;
        };
        const node = (t: NodeType, x: number, y: number, cls = '') =>
          `<button class="map-node n-${t}${cls}${cls.includes('goal') ? '' : packed}${flow && (t === 'wild' || t === 'elite') && roster.find((f) => f.node === t)?.lost ? ' rematch' : ''}" data-act="node" data-node="${t}" style="left:${x}%;top:${y}%">${nodeIc(t)}${nodeMeta(t)}<b>${t === 'arena' && g.championSlot ? (g.championSlot === 'gauntlet' ? '冠军车轮战' : '冠军擂台') : NODE_INFO[t].name}</b><small>${t === 'arena' && g.championSlot ? (g.championSlot === 'gauntlet' ? '连打两支冠军阵容' : g.championSlot === 'weak' ? '一支冠军阵容拦路' : '最终的冠军阵容') : flowDesc(t) ?? NODE_INFO[t].desc}</small></button>`;
        const scoutChip = (t: NodeType, x: number, y: number) => flow && (t === 'wild' || t === 'elite') && this.scoutInfo(t)?.foe ? `<button class="mn-scout" data-act="scout" data-node="${t}" style="left:${x}%;top:${y}%" title="侦察">🔍</button>` : '';
        const goalHtml = atGoal
          ? node(g.goal, 50, goalY, ' goal big')
          : `<div class="map-node goal n-${g.goal}" style="left:${goalX}%;top:${goalY}%"><span class="mn-ic">${artOrIcon('node_' + g.goal, UI_ICON[g.goal], 'node-ic')}</span><b>${isBoss ? g.chapter.boss.name : g.isTower ? '守层者' : '奖杯擂台'}</b></div>`;
        return `<div class="map scroll-map${flow ? ' flow' : ''}${IMAGES.map_scroll ? ' has-art' : ''}"${IMAGES.map_scroll ? ` style="--scroll:url('${new URL(IMAGES.map_scroll, location.href).href}')"` : ''}>
          <div class="sm-roll top"></div>
          ${this.scoutStripHTML()}
          <div class="sm-head"><span>${head}</span><small>${flow ? this.flowHeadHTML(goalName) : s.detour ? `整顿发育：还有 ${s.detour} 步回到${goalName}面前（首领已被削弱 ${(s.bossLosses ?? 0) * 10}%）` : atGoal ? `前方就是${goalName}，赢下它！` : `还有 ${N - s.step} 步到达${goalName}`}</small></div>

          <div class="sm-field">
            <div class="sm-scene"${bgStyle(this.mapBg())}></div>
            <svg class="sm-deco" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path class="d-mtn" d="M0 34 L8 24 L14 30 L22 18 L31 29 L38 22 L46 31 L54 20 L63 30 L71 23 L80 31 L88 19 L100 30 L100 38 L0 38 Z"/>
              <path class="d-river" d="M-2 70 C 20 62, 30 78, 52 70 S 85 62, 102 72"/>
              ${[[8, 80], [92, 82], [6, 50], [94, 48], [14, 92], [86, 93], [24, 44], [76, 42]].map(([x, y]) => `<g class="d-tree" transform="translate(${x} ${y})"><path d="M0 -5 L3 1 L1.2 1 L3.6 5 L-3.6 5 L-1.2 1 L-3 1 Z"/></g>`).join('')}
            </svg>
            <span class="sm-compass" aria-hidden="true">✦</span>
            <svg class="sm-paths" viewBox="0 0 100 100" preserveAspectRatio="none">${paths}</svg>
            ${goalHtml}${future}
            ${flow ? `<button class="map-poi poi-store" data-act="open-store"><span class="poi-ic">${artOrIcon('node_shop', UI_ICON.shop, 'node-ic')}</span><b>商店</b><small>随时可逛</small></button>
            <button class="map-poi poi-workshop" data-act="open-workshop"><span class="poi-ic">${IMAGES.node_workshop ? artOrIcon('node_workshop', '', 'node-ic') : '<span class="poi-emoji">🏮</span>'}</span><b>工坊</b><small>${(s.freeUps ?? 0) > 0 ? `免费升级 ×${s.freeUps}` : '升级·附魔·召唤'}</small></button>
            <button class="map-poi poi-skill" data-act="open-skills"><span class="poi-ic">${IMAGES.node_skill ? artOrIcon('node_skill', '', 'node-ic') : '<span class="poi-emoji">📜</span>'}</span><b>技能</b><small>${(s.learnA?.length ?? 0) + (s.learnP?.length ?? 0) ? `已学 ${(s.learnA?.length ?? 0) + (s.learnP?.length ?? 0)}` : '学技能'}</small></button>
            ${s.merchant ? `<button class="map-poi poi-merchant${atGoal ? ' at-goal' : ''}" data-act="open-merchant"><span class="poi-ic">${IMAGES.node_merchant ? artOrIcon('node_merchant', '', 'node-ic') : '<span class="poi-emoji">🧙</span>'}</span><b>特殊商人</b><small>还停留 ${s.merchant.left ?? 1} 场</small></button>` : ''}` : ''}
            ${opts.map((t, i) => node(t, xs[i], ys[i], two ? ' compact' : '') + scoutChip(t, xs[i], ys[i])).join('')}
            ${trail.map((t, i) => `<span class="sm-step" style="left:${tx(i)}%;top:${ty(i)}%" title="${NODE_INFO[t].name}">${artOrIcon('node_' + t, UI_ICON[t], 'node-ic')}</span>`).join('')}
            ${trail.length || flow ? '' : `<span class="sm-start" style="left:50%;top:92%">出发</span>`}
          </div>
          <div class="sm-roll bottom"></div>
        </div>`;
      }
      case 'vsResult':
        return this.vsResultHTML();
      case 'forge':
        return this.forgeHTML();
      case 'shop': {
        // 商店卡片：图片不盖按钮，价格写成小字；拖到下方（阵上 / 主角区）购买，点开详情也能买
        const plainShop = !g.isTower && !s.vs;
        return `<div class="shop${g.isTower ? " tower-shop" : ""}">
          <div class="st-head"><b>${s.vs?.kind === 'arena' ? `${svgIcon(UI_ICON.duel, 'ui-ic gold')} 第 ${s.vs.round} 回合 · 备战 <span class="vs-timer">${VS_PREP_SECONDS}s</span>` : ph.variant === 'enchanter' ? `${svgIcon(UI_ICON.enchanter, 'ui-ic gold')} 附魔工坊` : ph.variant === 'workshop' ? `${svgIcon(UI_ICON.enchanter, 'ui-ic gold')} 工坊 · 附魔台` : ph.variant === 'merchant' ? '✨ 特殊商人' : `${svgIcon(UI_ICON.shop, 'ui-ic gold')} ${ph.variant === 'store' ? '商店' : '旅行商人'}`}</b><span>${ph.variant === 'merchant' || ph.variant === 'workshop' ? '' : `<button class="btn sm" data-act="refresh">刷新 ${(s.freeRefresh ?? 0) > 0 ? `（免费 ×${s.freeRefresh}）` : g.refreshCost() ? g.refreshCost() + '金' : '（免费）'}</button> `}<button class="btn sm pri" data-act="leave">${s.vs?.kind === 'arena' ? '开战 ▶' : ph.variant === 'store' || ph.variant === 'merchant' ? '回地图' : ph.variant === 'workshop' ? '回工坊' : '离开'}</button></span></div>
          <div class="shop-limits">${ph.variant === 'store' ? '随时可来 · 每场换货 · ' : ph.variant === 'workshop' ? '每 2 段旅程恢复附魔次数 · ' : ph.variant === 'merchant' ? `<b class="merchant-note">传说碎片只在这里卖 · 还停留 ${s.merchant?.left ?? 1} 场</b> · ` : ''}附魔还能 <b>${g.enchantBuysLeft()}</b> 次 · 药剂还能 <b>${g.potionsLeft()}</b> 瓶${plainShop ? ' · <span class="drag-hint">拖到下方购买</span>' : ''}</div>
          <div class="mcards${plainShop ? ' plain' : ''}">${ph.items.map((it, i) => {
            const p = g.priceOf(it);
            const capped = ((it.type === 'enchant' || it.type === 'mystery') && g.enchantBuysLeft() <= 0) || (it.type === 'potion' && g.potionsLeft() <= 0);
            const buy = plainShop
              ? (it.sold ? '<span class="mc-price sold">已售</span>' : capped ? '<span class="mc-price sold">限购</span>' : `<span class="mc-price${s.gold < p ? ' poor' : ''}">${p !== it.price ? `<s>${it.price}</s>` : ''}${p}金</span>`)
              : it.sold ? '<div class="sold">已售出</div>' : capped ? '<div class="sold">已达限购</div>' : `<button class="btn sm pri buy" data-act="buy" data-i="${i}" ${s.gold < p ? 'disabled' : ''}>${p !== it.price ? `<s>${it.price}</s> ` : ''}${p} 金</button>`;
            const tag = (h: string) => (plainShop && !it.sold && !capped ? h.replace('<div class="mcard ', `<div data-shop="${i}" class="mcard `) : h);
            if (it.type === 'partner') { const html = miniCardHTML(it.id, it.star ?? 1, buy, g.isTower ? this.ownedTwin(it.id, it.qual ?? 0, it.star ?? 1) : (it.star ?? 1) < 3 ? this.owned1(it.id, it.star ?? 1) : 0, g.isTower ? { qual: it.qual, affixes: it.affixes } : undefined, plainShop); return tag(g.isTower ? html.replace(/data-act="detail"/g, `data-act="shop-detail" data-i="${i}"`) : html); }
            if (it.type === 'relic') return tag(miniRelicHTML(it.id, buy.replace('金</button>', `金${g.s.relics.includes(it.id) ? ' · 升级' : ''}</button>`)));
            if (it.type === 'enchant') { const k = it.id as keyof typeof ENCHANTS; return tag(miniItemHTML(UI_ICON.enchant, enchantName(k, it.lv), `${enchantDesc(k, it.lv)}。买下后点一个伙伴施加；每个伙伴的附魔槽数按品质（普通 1 个、精良 2 个、史诗 3 个；爬塔按品质：普通 / 精良 1 个、史诗 2 个、传说 3 个），施加时在区间内随机（10% 几率完美、10% 几率最低）；同种附魔可以叠加，合成时附魔都会保留。`, buy, 'enchant_' + it.id, `ench-card elv-${it.lv ?? 3}`, ENCHANT_BASE[k].color)); }
            if (it.type === 'item') { const d = ITEM_MAP[it.id as ItemId]; return tag(miniItemHTML(UI_ICON[('item_' + d.id) as keyof typeof UI_ICON], d.name, `${d.desc}。买下后放进背包，需要时使用（背包最多 ${BAG_SIZE} 个）。`, buy, 'item_' + d.id, 'bag-card')); }
            if (it.type === 'mystery') return tag(miniItemHTML(UI_ICON.mystery, '附魔', `随机效果（剧毒 / 烈焰 / 生命 / 坚盾 / 疾风 / 迟缓 / 寒霜）、随机品质。买下后揭晓，点一个伙伴施加，覆盖它原来的附魔。${it.repeat ? `不满意可以再买一次重新随机（每次 +2 金，本次还能 ${g.enchantBuysLeft()} 次，次数按难度：简单 4 / 普通 3 / 困难 2 / 噩梦 1）。` : ''}`, buy, 'item_mystery', 'ench-card mystery', '#d6a6ff'));
            if (it.type === 'stone') return tag(miniItemHTML(UI_ICON.stone, '升华石', `两个同名精良伙伴 + 1 块升华石 = 史诗。你有 ${s.stones ?? 0} 块。`, buy, '', 'stone-card'));
            if (it.type === 'shard') { const have = s.shards?.[it.id] ?? 0; return tag(miniCardHTML(it.id, 3, `<small class="shard-n" title="传说碎片：同名凑齐 ${CONFIG.shard.need} 片合成">💠 碎片 ${have}/${CONFIG.shard.need}</small>${buy}`, 0, undefined, plainShop)); }
            if (it.type === 'lantern') return tag(miniItemHTML(UI_ICON.lantern, '引魂灯', `在灯火工坊召唤一个商店刷不出来的伙伴（再付这张卡的买价）。最多存 ${CONFIG.workshop.lanternMax} 盏，你有 ${s.lanterns ?? 0} 盏。`, buy, 'item_lantern'));
            if (it.type === 'potion') return tag(miniItemHTML(UI_ICON.potion, '生命药剂', `最大生命永久 +${CONFIG.potionHp}（已喝 ${s.potions ?? 0} 瓶，每瓶涨价 ${CONFIG.potionStep} 金）`, buy, 'item_potion'));
            if (it.id === 'exp_service') return tag(miniItemHTML(UI_ICON.book, '修行', `主角获得 ${CONFIG.expItemAmount} 点经验（升级解锁格子、加生命）。可以反复买，每次 +${CONFIG.economy.trainStep} 金。`, buy, 'item_exp'));
            return tag(miniItemHTML(UI_ICON.book, '修行手册', `获得 ${CONFIG.expItemAmount} 点经验`, buy, 'item_exp'));
          }).join('')}</div></div>`;
      }
      case 'reward': {
        const lines = [
          ph.trophy ? '<li class="good">🏆 获得一座奖杯！</li>' : '',
          ph.confLost ? '<li class="bad">💔 信心 -1</li>' : '',
          ph.gold ? `<li>🪙 +${ph.gold} 金币${!ph.won && ph.partialPct !== undefined ? `（打掉了敌人 ${ph.partialPct}% 生命）` : ''}</li>` : '',
          !ph.won && ph.partialPct !== undefined && !ph.gold ? `<li class="muted">只打掉敌人 ${ph.partialPct}% 生命，没拿到金币（每打掉 20% 拿 1 份）</li>` : '',
          ph.exp ? `<li>📘 +${ph.exp} 经验</li>` : '',
          ph.levelUps ? `<li class="good">⬆ 升级到 Lv${s.level}：解锁 ${ph.levelUps} 个新格子、主角生命 +${30 * ph.levelUps}、商店更容易出稀有和高品质伙伴${s.level >= 5 && s.level - ph.levelUps < 5 ? '；<b>Lv5 强化：主角被动和技能升级！</b>' : ''}</li>` : '',
          ph.unitXp ? `<li>✦ 阵上伙伴经验 +${ph.unitXp}</li>` : '',
          ...(ph.unitUps ?? []).map((t) => `<li class="good">✦ ${esc(t)}</li>`),
        ].join('');
        return `<div class="reward">
          <h2 class="${ph.won ? 'good' : 'bad'}">${ph.won ? '胜利' : '失败'} · ${NODE_INFO[ph.node].name}</h2>
          <ul class="rw-lines inline">${lines}</ul>
          ${ph.capture.length ? `<h3>俘获一个伙伴 <small>三选一 · 可以拖到格子 / 仓库，拖到顶部出售</small></h3><div class="mcards">${ph.capture.map((id) => miniCardHTML(id, 1, `<div class="mc-btns"><button class="btn sm pri" data-act="capture" data-id="${id}">带走</button><button class="btn sm" data-act="capture-sell" data-id="${id}">卖 ${g.captureSellPrice(id)} 金</button></div>`, this.owned1(id)).replace('<div class="mcard ', `<div data-cap="${id}" class="mcard `)).join('')}</div>` : ''}
          ${ph.skipped ? '<p class="muted small">烟雾弹：跳过了这场战斗，金币减半。</p>' : ''}
          ${ph.sand ? `<p class="good">星砂 +${ph.sand}（本局共 ${s.tower?.sand ?? 0}）</p>` : ''}
          ${ph.gear ? `<p class="good">获得器物：</p>${(s.gearBag ?? []).some((x) => x.id === ph.gear!.id) ? gearCardHTML(ph.gear, `<button class="btn sm pri" data-act="gear-bag">去装备</button><button class="btn sm warn" data-act="gear-salvage" data-id="${ph.gear.id}">不要，拆解 +${gearSalvage(ph.gear)} 星砂</button>`) : '<p class="muted small">（已拆解）</p>'}` : ''}
          ${ph.lampXp && g.activeLamp ? `<p class="${ph.lampUp ? 'good' : 'muted small'}">${LAMP_TOOL_MAP[g.activeLamp.id].icon} ${esc(LAMP_TOOL_MAP[g.activeLamp.id].name)}${ph.lampUp ? ` 升到 Lv${g.activeLamp.lv}！${esc(LAMP_TOOL_MAP[g.activeLamp.id].desc(g.activeLamp.lv))}` : ` 经验 +${ph.lampXp}（${g.activeLamp.xp}/${g.lampXpNeed(g.activeLamp.lv)}）`}</p>` : ''}
          ${g.s.lampOffer && ph.won && ph.node === 'arena' ? '<p class="good">✨ 塔主留下了一盏新灯器，去「灯火工坊」挑一盏</p>' : ''}
          ${ph.shard ? `<p class="good">💠 获得「${esc(partnerDef(ph.shard).name)}」传说碎片（${s.shards?.[ph.shard] ?? 0} / ${CONFIG.shard.need}）${(s.shards?.[ph.shard] ?? 0) >= CONFIG.shard.need ? ' · 可以去工坊合成了！' : ''}</p>` : ''}
          ${ph.stones ? `<p class="good">${svgIcon(UI_ICON.stone, 'ui-ic')} 获得升华石 ×${ph.stones}（现有 ${s.stones ?? 0} 块）</p>` : ''}
          ${ph.relics.length ? `<h3>选择一个秘宝</h3><div class="mcards">${ph.relics.map((id) => miniRelicHTML(id, `${relicFitHTML(id, g.s.board)}<button class="btn sm pri" data-act="relic" data-id="${id}">${g.s.relics.includes(id) ? `升到 Lv${g.relicLevel(id) + 1}` : '拿取'}</button>`)).join('')}</div>` : ''}
          <button class="btn pri wide" data-act="leave">${ph.capture.length || ph.relics.length ? '放弃剩余奖励，继续' : '继续'}</button>
          ${s.skillPick ? this.skillPickHTML() : ''}
        </div>`;
      }
      case 'event': {
        const ev = EVENT_MAP[ph.eventId];
        if (ev.id === 'traveler' && ph.deals?.length && !ph.result) {
          const btn = (i: number, price: number, was: number) => `<button class="btn sm pri" data-act="event" data-id="buy${i}"${s.gold < price ? ' disabled' : ''}>${price} 金 <s class="muted">${was}</s></button>`;
          return `<div class="event merchant"${IMAGES['event_' + ev.id] ? ` style="--mbg:url('${IMAGES['event_' + ev.id]}')"` : ''}>
            <h2>${ev.icon} ${ev.title} <span class="ev-badge">流动货摊 · 特价</span></h2>
            <p class="small">和商店不一样：<b>精良伙伴、顶级伙伴、高档秘宝</b>，都比商店便宜三成多，但<b>只能买一件</b>；离开后就找不到他了。</p>
            <div class="mcards">${ph.deals.map((d, i) => d.type === 'relic' ? miniRelicHTML(d.id, btn(i, d.price, d.was)) : miniCardHTML(d.id, d.star ?? 1, btn(i, d.price, d.was))).join('')}</div>
            <button class="btn ghost wide" data-act="event" data-id="leave">都不要，离开</button></div>`;
        }
        if (ev.id === 'traveler' && ph.offer?.length && !ph.result) {
          return `<div class="event merchant"${IMAGES['event_' + ev.id] ? ` style="--mbg:url('${IMAGES['event_' + ev.id]}')"` : ''}>
            <h2>${ev.icon} ${ev.title} <span class="ev-badge">流动货摊 · 特价</span></h2>
            <p class="small">和商店不一样：两个<b>稀有伙伴</b>只能挑一个，比商店便宜；离开后就找不到他了。</p>
            <div class="mcards">${ph.offer.map((id, i) => miniCardHTML(id, 1, `<button class="btn sm pri" data-act="event" data-id="buy${i}"${s.gold < TRAVELER_PRICE ? ' disabled' : ''}>${TRAVELER_PRICE} 金 <s class="muted">${starPrice(partnerDef(id), 1)}</s></button>`)).join('')}</div>
            <button class="btn ghost wide" data-act="event" data-id="leave">都不要，离开</button></div>`;
        }
        return `<div class="event">${IMAGES['event_' + ev.id] ? `<img class="ev-pic" src="${IMAGES['event_' + ev.id]}" alt="" draggable="false">` : ''}<h2>${ev.icon} ${ev.title}</h2>${ph.chainBonus ? '<p class="ev-chain">📖 事件链续篇 · 讲完还有这次本来的奇遇，不占次数</p>' : ''}<p>${esc(ev.text)}</p>
          ${ph.result ? `<p class="ev-result">${esc(ph.result)}</p><button class="btn pri wide" data-act="leave">继续</button>` : `<div class="ev-opts">${ev.options.map((o) => `<button class="btn ev-opt" data-act="event" data-id="${o.id}"><b>${esc(g.eventHint(o.label))}</b><small>${esc(g.eventHint(o.hint))}</small></button>`).join('')}</div>`}
        </div>`;
      }
      case 'workshop':
        return this.workshopHTML();
      case 'training':
        return `<div class="event"><h2>${svgIcon(UI_ICON.training, 'ui-ic gold')} 训练场</h2><p>教官愿意帮你训练一次。</p>
          ${ph.done ? '<p class="ev-result">训练完成。</p><button class="btn pri wide" data-act="leave">继续</button>' : `<div class="ev-opts">
          <button class="btn ev-opt" data-act="train-star"><b>专项训练</b><small>${g.isTower ? '选择一个普通 / 精良伙伴，品质提升一档（多一条词条），最多到史诗' : '选择一个普通品质的伙伴，直接升到精良'}</small></button>
          ${g.newFlow ? `<button class="btn ev-opt" data-act="train-later"><b>稍后再来</b><small>训练场会一直留在地图上，有了想升的伙伴再来</small></button>
          <button class="btn ev-opt" data-act="train-skip"><b>这次不训练</b><small>离开，训练场消失</small></button>` : `<button class="btn ev-opt" data-act="train-exp"><b>体能训练</b><small>获得 5 点经验</small></button>`}</div>`}</div>`;
      case 'treasure': {
        const fresh = ph.relics.length && this.ui.chestFor !== `${s.segment}-${s.step}`;
        if (fresh) {
          this.ui.chestFor = `${s.segment}-${s.step}`;
          setTimeout(() => this.sfx('trophy'), 700);
        }
        return `<div class="reward treasure${fresh ? ' opening' : ''}">
          ${fresh ? `<div class="chest-show"><div class="chest-beam"></div>${artOrIcon('node_treasure', UI_ICON.treasure, 'chest-img')}</div>` : ''}
          <h2>${svgIcon(UI_ICON.treasure, 'ui-ic gold')} 宝箱</h2>
          ${ph.relics.length ? `<div class="mcards chest-cards">${ph.relics.map((id) => miniRelicHTML(id, `${relicFitHTML(id, g.s.board)}<button class="btn sm pri" data-act="relic" data-id="${id}">${g.s.relics.includes(id) ? `升到 Lv${g.relicLevel(id) + 1}` : '拿取'}</button>`)).join('')}</div>` : '<p>已拿取。</p>'}
          ${ph.shard && ph.relics.length ? `<button class="btn wide stone-take" data-act="treasure-shard">💠 不要秘宝，拿 1 片「${esc(partnerDef(ph.shard).name)}」传说碎片（现有 ${s.shards?.[ph.shard] ?? 0} / ${CONFIG.shard.need}）</button>` : ''}
          ${ph.stone && ph.relics.length ? `<button class="btn wide stone-take" data-act="treasure-stone">${svgIcon(UI_ICON.stone, 'ui-ic')} 不要秘宝，拿 ${CONFIG.treasureStones} 块升华石 + ${CONFIG.treasureStoneGold} 金（现有 ${s.stones ?? 0} 块）</button>` : ''}
          <button class="btn ${ph.relics.length ? 'ghost' : 'pri'} wide" data-act="leave">${ph.relics.length ? '都不要，跳过' : '继续'}</button></div>`;
      }
      case 'battle':
        return `<div class="event prep"><h2>${svgIcon(UI_ICON.duel, 'ui-ic gold')} 准备战斗</h2>
          <p>对手：<b>${esc(ph.enemy.name)}</b> · ${ph.enemy.board.length} 个伙伴 · 生命 ${ph.enemy.maxHp}</p>
          <div class="prep-foe">${gridHTML(ph.enemy.board, unlockedSet(15), { battle: true, side: 1, id: 'prepfoe' })}</div>
          <p class="muted small">在下面的阵型里调整站位、换上仓库里的伙伴，准备好了点开战。点对面伙伴看详情。</p>
          <button class="btn pri wide big" data-act="battle-go">开战</button></div>`;
      default:
        return '';
    }
  }

  // ───────── 弹窗 ─────────
  // ───────── 每日灯谜 ─────────
  private pz?: { p: Puzzle; board: Placed[]; sel?: number; hints: number; bought?: Set<number> };
  private pzAll: { place?: NonNullable<App['pz']>; shop?: NonNullable<App['pz']> } = {};
  private puzzleMeta(shop = !!this.pz?.p.gold) {
    const date = dailyInfo().date;
    const key = shop ? 'puzzleShop' : 'puzzle';
    const old = this.meta[key];
    if (old?.date !== date) this.meta[key] = { date, solved: false, tries: 0, streak: old?.streak ?? 0, last: old?.last, total: old?.total };
    return this.meta[key]!;
  }
  private showPuzzle(kind: 'place' | 'shop' = this.pz?.p.gold ? 'shop' : 'place') {
    const date = dailyInfo().date;
    const cur = this.pzAll[kind];
    if (cur?.p.date !== date) {
      if (kind === 'shop' && !cur) {
        // 采购谜出题要试几百场，先显示一下再算
        this.toast('正在出今天的采购谜…');
        return void setTimeout(() => { try { this.pzAll.shop = { p: makeShopPuzzle(date), board: [], hints: 0, bought: new Set() }; } catch { return this.toast('今天的采购谜出题失败了，明天再来', true); } this.showPuzzle('shop'); }, 60);
      }
      try { this.pzAll[kind] = kind === 'shop' ? { p: makeShopPuzzle(date), board: [], hints: 0, bought: new Set() } : { p: makePuzzle(date), board: [], hints: 0 }; } catch { return this.toast('今天的灯谜出题失败了，明天再来', true); }
    }
    this.pz = this.pzAll[kind];
    this.closeModal();
    this.renderPuzzle();
  }
  private renderPuzzle(msg = '') {
    const pz = this.pz!;
    const pm = this.puzzleMeta();
    audio.music('town');
    const placed = new Set(pz.board.map((b) => b.uid));
    const shop = !!pz.p.gold;
    const spent = shop ? pz.p.pieces.filter((x) => pz.bought!.has(x.uid)).reduce((a, x) => a + (x.price ?? 0), 0) : 0;
    const info = (id: string) => `<i class="pz-info" data-pz-info="${id}" title="详情">i</i>`;
    const tray = pz.p.pieces.filter((x) => !placed.has(x.uid) && (!shop || pz.bought!.has(x.uid))).map((x) => {
      const d = partnerDef(x.defId);
      return `<button class="pz-piece${pz.sel === x.uid ? ' on' : ''}" data-pz-piece="${x.uid}">${info(d.id)}${artOrIcon(d.id, d.art, 'pz-ava', d.icon)}<b>${esc(d.name)}</b>${shapeHTML(d, 8)}</button>`;
    }).join('');
    const offer = shop ? pz.p.pieces.map((x) => {
      const d = partnerDef(x.defId);
      const own = pz.bought!.has(x.uid);
      const poor = !own && spent + (x.price ?? 0) > pz.p.gold!;
      return `<button class="pz-piece pz-offer${own ? ' own' : ''}${poor ? ' poor' : ''}" data-pz-buy="${x.uid}">${info(d.id)}${artOrIcon(d.id, d.art, 'pz-ava', d.icon)}<b>${esc(d.name)}</b><span class="pz-price">${own ? '已买 ✓' : `🪙 ${x.price}`}</span></button>`;
    }).join('') : '';
    const hintCells = new Set<number>();
    if (pz.sel !== undefined) {
      const pc = pz.p.pieces.find((x) => x.uid === pz.sel)!;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if (canPlace(pz.board, new Set(pz.p.cells), pc.defId, r, c, [pc.uid])) hintCells.add(cellKey(r, c));
    }
    this.root.innerHTML = `<div class="puzzle-screen"${bgStyle('title')}>
      <header class="pz-head"><button class="btn sm ghost" data-act="to-title">‹ 返回</button><div><h2>每日灯谜 · ${esc(pz.p.theme)}</h2><small>${pz.p.date} · ${pm.solved ? `已解开 ✅ · 连续 ${pm.streak} 天` : `尝试 ${pm.tries} 次`}${pm.total ? ` · 共解开 ${pm.total} 题` : ''}</small></div></header>
      <div class="pz-tabs"><button class="${shop ? '' : 'on'}" data-act="pz-kind" data-k="place">🧩 摆位谜${this.puzzleMeta(false).solved ? ' ✅' : ''}</button><button class="${shop ? 'on' : ''}" data-act="pz-kind" data-k="shop">🪙 采购谜${this.puzzleMeta(true).solved ? ' ✅' : ''}</button></div>
      <section class="pz-foe"><div class="pz-label">对面：${esc(pz.p.enemy.name)} · 生命 ${pz.p.enemy.maxHp}<small>点伙伴看详情</small></div>${gridHTML(pz.p.enemy.board, unlockedSet(15), { battle: true, side: 1, id: 'pzfoe' })}</section>
      <p class="pz-goal">${msg ? `<b>${msg}</b>` : shop ? `你有 <b>${pz.p.gold} 金币</b>：从下面 ${pz.p.pieces.length} 个精良伙伴里挑着买，再摆进棋盘（生命 ${pz.p.hp}），一场打赢对面。<br>点卡买下 / 退回（全额退款），右上角 i 看详情。钱不够全买，挑对组合是关键。` : `把下面 ${pz.p.pieces.length} 个伙伴摆进你的棋盘（生命 ${pz.p.hp}），一场打赢对面。<br>点伙伴、再点格子放下；点棋盘上的伙伴收回；右上角 i 看详情。同一种摆法结果永远一样。`}</p>
      ${shop ? `<section class="pz-shop"><div class="pz-label"><span>商店 · 剩 <b class="gold">${pz.p.gold! - spent}</b> / ${pz.p.gold} 金币</span><small>点卡买下 / 再点退回</small></div><div class="pz-tray">${offer}</div></section>` : ''}
      <section class="pz-me"><div class="pz-label">你的棋盘 · ${pz.p.cells.length} 格</div>${gridHTML(pz.board, new Set(pz.p.cells), { selected: pz.sel, hints: hintCells, id: 'pzboard' })}</section>
      <div class="pz-tray">${tray || `<span class="muted small">${shop && !pz.bought!.size ? '先在上面的商店买伙伴' : '全部摆好了，开战吧！'}</span>`}</div>
      <div class="pz-btns"><button class="btn" data-act="pz-reset">清空</button><button class="btn" data-act="pz-hint">提示${pz.hints ? ` (${pz.hints})` : ''}</button><button class="btn pri big" data-act="pz-fight">开战</button></div>
      <div class="modal" hidden></div>
    </div>`;
  }
  /** 灯谜里的点击：选伙伴、放到格子、收回、看敌方详情 */
  private pzTap(t: HTMLElement) {
    const pz = this.pz!;
    const inf = t.closest('[data-pz-info]') as HTMLElement | null;
    if (inf) return void this.modal(detailHTML(inf.dataset.pzInfo!, 2));
    const buy = t.closest('[data-pz-buy]') as HTMLElement | null;
    if (buy && pz.bought) {
      const uid = Number(buy.dataset.pzBuy);
      if (pz.bought.has(uid)) {
        pz.bought.delete(uid);
        pz.board = pz.board.filter((b) => b.uid !== uid);
        if (pz.sel === uid) pz.sel = undefined;
      } else {
        const spent = pz.p.pieces.filter((x) => pz.bought!.has(x.uid)).reduce((a, x) => a + (x.price ?? 0), 0);
        const pc = pz.p.pieces.find((x) => x.uid === uid)!;
        if (spent + (pc.price ?? 0) > pz.p.gold!) return this.toast('金币不够，先退掉一个', true);
        pz.bought.add(uid);
        pz.sel = uid;
      }
      return this.renderPuzzle();
    }
    const piece = t.closest('[data-pz-piece]') as HTMLElement | null;
    if (piece) {
      const uid = Number(piece.dataset.pzPiece);
      pz.sel = pz.sel === uid ? undefined : uid;
      return this.renderPuzzle();
    }
    const foeTile = t.closest('#pzfoe .tile') as HTMLElement | null;
    if (foeTile) return void this.modal(detailHTML(foeTile.dataset.def!, 2));
    const tile = t.closest('#pzboard .tile') as HTMLElement | null;
    if (tile) {
      const uid = Number(tile.dataset.uid);
      if (pz.sel === undefined) {
        // 点已放的伙伴：收回并选中，方便直接换位置
        pz.board = pz.board.filter((b) => b.uid !== uid);
        pz.sel = uid;
        return this.renderPuzzle();
      }
    }
    const cell = (t.closest('#pzboard .cell') ?? null) as HTMLElement | null;
    let r: number | undefined, c: number | undefined;
    if (cell) { r = Number(cell.dataset.r); c = Number(cell.dataset.c); }
    else if (tile && pz.sel !== undefined) {
      // 点在别的伙伴上：按点击位置换算格子
      const grid = this.root.querySelector('#pzboard') as HTMLElement;
      const rc = grid.getBoundingClientRect();
      const ev = window.event as MouseEvent | undefined;
      if (ev) { c = Math.floor(((ev.clientX - rc.left) / rc.width) * 5); r = Math.floor(((ev.clientY - rc.top) / rc.height) * 3); }
    }
    if (r === undefined || c === undefined || pz.sel === undefined) return;
    const pc = pz.p.pieces.find((x) => x.uid === pz.sel)!;
    const unl = new Set(pz.p.cells);
    // 放不下时，自动往左 / 上挪一点（点大伙伴的右下格也能放）
    const d = partnerDef(pc.defId);
    const { w, h } = defSpan(d);
    for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) {
      const rr = r - dr, cc = c - dc;
      // 被占的格子：把占位的伙伴退回
      const others = pz.board.filter((b) => b.uid !== pc.uid);
      if (rr < 0 || cc < 0) continue;
      const blockers = others.filter((b) => cellsAt(partnerDef(b.defId), b.r, b.c).some(([a, b2]) => cellsAt(d, rr, cc).some(([x, y]) => x === a && y === b2)));
      if (canPlace(others.filter((b) => !blockers.includes(b)), unl, pc.defId, rr, cc)) {
        pz.board = [...others.filter((b) => !blockers.includes(b)), { uid: pc.uid, defId: pc.defId, star: pc.star, r: rr, c: cc }];
        pz.sel = blockers[0]?.uid;
        return this.renderPuzzle();
      }
    }
    this.toast('这里放不下（注意它占几格、横还是竖）', true);
  }

  private relicBrowse?: { ids: string[]; btns: Record<string, string> };
  /** 秘宝详情弹窗：左右滑动切换 */
  private bindRelicSwipe() {
    const box = this.root.querySelector<HTMLElement>('.modal .relic-browse');
    if (box) bindSwipe(box, (d) => box.querySelectorAll<HTMLElement>('.rb-arrow')[d > 0 ? 1 : 0]?.click());
  }

  private modal(html: string, closeLabel = '关闭') {
    this.lastModal = { html, label: closeLabel };
    let m = this.root.querySelector('.modal') as HTMLElement | null;
    if (!m) {
      // 有些页面没有放弹窗容器：现建一个
      m = document.createElement('div');
      m.className = 'modal';
      (this.root.firstElementChild ?? this.root).appendChild(m);
    }
    // 首页上打开的功能（设置、成就、冠军阵容等）做成全屏页面，顶部有返回
    const sheet = !!this.root.querySelector('.title-screen.home');
    m.classList.toggle('sheet', sheet);
    // 弹窗已经开着时只换内容（切开关、翻页）：不再播放弹出动画，否则每点一下都会闪一下
    m.classList.toggle('no-anim', !m.hidden && !!m.firstElementChild);
    m.hidden = false;
    // 首页滚动过时，功能页会跟着错位：打开时先回到顶部并锁住首页滚动
    const ts = this.root.querySelector('.title-screen.home') as HTMLElement | null;
    if (sheet && ts) { ts.scrollTop = 0; ts.classList.add('sheet-open'); }
    m.innerHTML = sheet
      ? `<div class="modal-card">${html}</div><div class="sheet-bottom"><button class="btn wide big" data-act="close-modal">‹ 返回</button></div>`
      : `<div class="modal-card">${html}${closeLabel ? `<button class="btn ghost wide" data-act="close-modal">${closeLabel}</button>` : ''}</div>`;
    m.scrollTop = 0;
    // 手机的返回手势 / 返回键：先关掉弹窗，而不是直接退出
    if (!this.modalHist) {
      this.modalHist = true;
      try { history.pushState({ hdqxModal: 1 }, ''); } catch { /* 忽略 */ }
    }
  }

  private modalHist = false;
  /** 当前弹窗内容；从图鉴等列表点开详情时记下列表，关闭详情回到列表 */
  private lastModal: { html: string; label: string } | null = null;
  private modalBack: { html: string; label: string; scroll: number } | null = null;
  /** 等待忽略的 popstate 次数（自己调用 history.back 产生的） */
  private skipPop = 0;
  /** 选主角、睡前故事、AI 工坊等全屏页面：返回手势回首页 */
  private screenHist = false;
  private pushScreen() {
    if (this.screenHist) return;
    this.screenHist = true;
    try { history.pushState({ hdqxScreen: 1 }, ''); } catch { /* 忽略 */ }
  }

  private closeModal(fromBack = false) {
    // 从列表（图鉴等）点开的详情：关闭后回到列表
    if (this.modalBack) {
      const back = this.modalBack;
      this.modalBack = null;
      if (fromBack) this.modalHist = false;
      this.modal(back.html, back.label);
      const mm = this.root.querySelector('.modal') as HTMLElement | null;
      if (mm) requestAnimationFrame(() => { mm.scrollTop = back.scroll; (mm.querySelector('.modal-card') as HTMLElement | null)?.scrollTo(0, back.scroll); });
      return;
    }
    const m = this.root.querySelector('.modal') as HTMLElement | null;
    if (m) m.hidden = true;
    this.root.querySelector('.title-screen.home')?.classList.remove('sheet-open');
    if (this.modalHist) {
      this.modalHist = false;
      if (!fromBack) { this.skipPop++; try { history.back(); } catch { this.skipPop--; } }
    }
  }

  /** ★3 进化：选一条路线 */
  private showEvo(uid: number) {
    const g = this.game!;
    const f = g.findUnit(uid);
    if (!f) return;
    const d = partnerDef(f.unit.defId);
    const img = IMAGES[d.id + '_full'] ?? IMAGES[d.id];
    this.modal(`<div class="evo-pick"><div class="evo-hero">${img ? `<img src="${img}" alt="" draggable="false">` : artOrIcon(d.id, d.art, 'evo-ic', d.icon)}<div><small>史诗进化</small><h3>${esc(d.name)}</h3></div></div>
      <p class="muted small">升到史诗了！选一条进化路线（选了就不能改，效果整局有效）：</p>
      <div class="evo-opts">${evoChoices(d).map((id) => `<button class="evo-opt${EVOS[id].owner ? ' own' : ''}" data-act="evo" data-uid="${uid}" data-id="${id}"><span class="evo-ic">${EVOS[id].icon}</span><b>${EVOS[id].name}${EVOS[id].owner ? ' <em class="evo-own">专属</em>' : ''}</b><small>${EVOS[id].desc}</small></button>`).join('')}</div></div>`, '');
  }

  private showRelicReplace() {
    const g = this.game!;
    const id = g.s.pendingRelic!;
    const t = RELIC_MAP[id]?.tier ?? 1;
    const tierFull = g.relicTierFull(t);
    const ok = new Set(g.relicReplaceable(id));
    this.modal(`<h3>${tierFull ? `${RELIC_TIER_NAME[t]}秘宝已带满` : '秘宝栏已满'}</h3><p>新秘宝：</p>${relicCardHTML(id)}
      <p>${tierFull ? `${RELIC_TIER_NAME[t]}秘宝最多带 ${t === 3 ? 2 : 4} 件，只能替换同等级的：` : '选一个要替换掉的秘宝：'}</p>
      <div class="cards">${g.s.relics.map((r, i) => (ok.has(i) ? relicCardHTML(r, `<button class="btn sm warn" data-act="replace-relic" data-i="${i}">替换</button>`) : '')).join('')}</div>
      <button class="btn ghost wide" data-act="cancel-relic">不要新秘宝</button>`, '');
  }

  /** 已拥有伙伴的详情页 */
  private showUnitDetail(uid: number) {
    const g = this.game!;
    const f = g.findUnit(uid);
    if (!f) return;
    const u = f.unit;
    const gearSec = g.s.tower || u.gear?.length || (g.s.gearBag ?? []).length ? `<div class="unit-gear"><b>器物</b> <small class="muted">${(u.gear ?? []).length}/${g.gearSlots(u)} 槽${g.gearSlots(u) < 2 ? '（史诗及以上 2 槽）' : ''}</small>
      ${(u.gear ?? []).map((x) => gearCardHTML(x, `<button class="btn sm" data-act="gear-off" data-uid="${uid}" data-id="${x.id}">卸下</button>`)).join('')}
      ${(g.s.gearBag ?? []).length ? `<button class="btn sm pri" data-act="gear-pick" data-uid="${uid}">从背包装备</button>` : '<small class="muted">背包里没有器物</small>'}
      ${partnerDef(u.defId).cd === undefined ? '<small class="muted">（触发型伙伴：「每次激活」类器物只在被触发时生效）</small>' : ''}</div>` : '';
    const evoLine = u.evo && !g.isTower ? `<div class="evo-line"><span>${EVOS[u.evo].icon}</span><b>进化 · ${EVOS[u.evo].name}</b><small>${EVOS[u.evo].desc}</small></div>` : '';
    const trLine = u.tr ? `<div class="evo-line"><span>🏮</span><b>灯灵特性</b><small>${Object.entries(u.tr).map(([k, v]) => `${TRAIT_NAME[k as keyof typeof TRAIT_NAME]} +${v}${k === 'critDmg' || k === 'crit' || k === 'grievous' || k === 'lifesteal' ? '%' : ''}`).join('、')}</small></div>` : '';
    const fd = partnerDef(u.defId).forge;
    const lu = partnerDef(u.defId).levelUp;
    const forgeLine = fd ? `<div class="evo-line"><span>⚒️</span><b>磨刀成长 +${u.forge ?? 0}</b><small>上限 +${fd.cap[Math.min(2, Math.max(u.star - 1, u.qual ?? 0))]}，在阵上每打赢一场 +${fd.per}</small></div>`
      : lu ? `<div class="evo-line"><span>📈</span><b>成长 ${Math.min(lu.max, u.forge ?? 0)} / ${lu.max} 级（+${Math.min(lu.max, u.forge ?? 0) * lu.pct}%）</b><small>在阵上每打赢一场升 1 级，每级所有效果 +${lu.pct}%</small></div>` : '';
    const ench = forgeLine + evoLine + trLine + affixLinesHTML(u) + enchantLinesHTML(u, u.star) + gearSec + this.livePreviewHTML(uid, f.where === 'board');
    const actions = `<div class="info-btns">
      ${f.where === 'board' ? `<button class="btn" data-act="to-bench" data-uid="${uid}">放回仓库</button>` : `<button class="btn" data-act="auto-place" data-uid="${uid}">上阵</button>`}
      <button class="btn warn" data-act="sell" data-uid="${uid}">出售 +${sellPrice(u)} 金</button>
      ${u.star === 2 && g.ascendable().includes(u.defId) ? `<button class="btn pri" data-act="${(g.s.stones ?? 0) > 0 ? 'ascend' : 'stones'}" data-id="${u.defId}">${(g.s.stones ?? 0) > 0 ? '用升华石升到史诗' : '可升华（缺升华石）'}</button>` : ''}</div>`;
    this.modal(detailHTML(u.defId, u.star, { enchant: ench, actions, owned: true, qual: g.isTower ? u.qual ?? 0 : undefined }));
    cardSay(u.defId, 'open');
    // 左右滑动：看同一处（棋盘 / 仓库）的上一个 / 下一个伙伴
    const list = [...(f.where === 'board' ? g.s.board : g.s.bench)].sort((a, b) => a.r - b.r || a.c - b.c).map((x) => x.uid);
    const card = this.root.querySelector<HTMLElement>('.modal .modal-card');
    const at = list.indexOf(uid);
    if (card && list.length > 1 && at >= 0) {
      card.insertAdjacentHTML('afterbegin', `<div class="swipe-hint">‹ 左右滑动看其他伙伴 · ${at + 1}/${list.length} ›</div>`);
      bindSwipe(card, (d) => this.showUnitDetail(list[(at + d + list.length) % list.length]));
    }
  }

  // ───────── 战斗 ─────────
  private renderBattle() {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'battle') return;
    // 战斗技能：默认手动施放；施放记录写回存档后再结算（重算结果一致）
    g.s.manualSkill = !this.meta.autoSkill;
    ph.casts = undefined;
    ph.skillAuto = undefined;
    if (ph.node === 'arena') addGhost(g.ghostSnapshot());
    const rec: ReplayRecord = {
      id: ph.seed,
      time: Date.now(),
      title: `${NODE_INFO[ph.node].name}${ph.ghost ? ' · 幽灵' : ''} · 第 ${g.s.segment + 1} 段 · ${ph.enemy.name}`,
      player: g.playerLoadout(),
      enemy: ph.enemy,
      playerCells: [...g.unlocked],
      enemyLevel: ph.enemyLevel,
      playerLevel: g.s.level,
      seed: ph.seed,
    };
    // 困难以上赢下擂台 / 首领时的阵容：收集起来，以后做高难度的真实对手
    const snap = (ph.node === 'arena' || ph.node === 'boss') && !g.isTower && !g.isVersus && ['hard', 'nightmare', 'hell'].includes(g.s.difficulty) && !g.s.custom && !g.s.gm && !g.s.story?.length && !g.s.book
      ? { ...g.ghostSnapshot(), cells: [...g.s.cells], bonusHp: g.s.bonusHp } : undefined;
    this.playBattle(rec, false, (won) => {
      if (g.s.phase.kind === 'battle') {
        g.s.phase.casts = rec.player.casts?.map((c) => ({ ...c }));
        g.s.phase.skillAuto = rec.player.skillAuto;
      }
      saveReplay({ ...rec, won });
      if (won && snap) queueLineup({ kind: 'stage', ghost: snap, difficulty: g.s.difficulty, mode: g.isStory ? 'story' : 'classic', segment: g.s.segment, arena: snap.arena, node: ph.node }, this.meta.uploadLineups !== false);
      this.track(() => g.finishBattle(won));
      this.save();
      this.render();
    }, (to) => {
      this.save();
      if (to === 'home') return this.title();
      this.ui.prep = true;
      this.render();
    });
  }

  /** 播放一场战斗（正式或回放）。正式战斗结束后在结算页可以立即回放 */
  /** 主角随机说一句台词 */
  bark(kind: BarkKind, heroId = this.game?.hero.id) {
    const list = heroId ? BARKS[heroId]?.[kind] : undefined;
    if (!list?.length) return;
    const t = list[Math.floor(Math.random() * list.length)];
    audio.say([voiceKey('hero_' + heroId, t)]);
  }

  private playBattle(rec: ReplayRecord, replay: boolean, onDone: (won: boolean) => void, onExit?: (to: 'home' | 'board') => void) {
    this.stopBattle?.();
    this.wx?.destroy();
    this.wx = null;
    this.root.innerHTML = '<div class="battle-root"></div>';
    let result: boolean | null = null;
    if (!replay) window.setTimeout(() => { if (this.root.querySelector('.battle-root')) this.coach(); }, 900);
    this.stopBattle = mountBattle(this.root.querySelector('.battle-root') as HTMLElement, {
      boss: !!rec.enemy.img?.startsWith('boss_') || /冠军阵容|^传说·|之主 · |^本周擂主/.test(rec.enemy.name),
      // 战斗背景：故事按章节、高塔按区域（有图才换）
      bg: (() => { const g = this.game; if (!g) return undefined; if (g.isStory) return IMAGES['bg_battle_' + g.chapter.id] ? 'battle_' + g.chapter.id : `battle_ch${Math.min(5, g.chapters.indexOf(g.chapter) + 1)}`; if (g.isTower) return `battle_z${Math.min(6, Math.floor((g.floor - 1) / 10) + 1)}`; return undefined; })(),
      loot: replay ? 0 : this.game?.battleLoot() ?? 0,
      player: rec.player,
      enemy: rec.enemy,
      playerUnlocked: new Set(rec.playerCells),
      enemyLevel: rec.enemyLevel,
      playerLevel: rec.playerLevel,
      seed: rec.seed,
      title: (replay ? '回放 · ' : '') + rec.title.split(' · ')[0],
      replay,
      speed: this.meta.speed,
      cutIn: this.meta.cutIn !== false,
      onSpeed: (sp) => {
        this.meta.speed = sp;
        saveMeta(this.meta);
      },
      // 正式战斗看完结算后点"回放"：重播一遍，回放结束再回到结算
      // 回放前先记下真实结果：之前没点"继续"就点回放，回放结束会误判成失败
      onReplay: (won) => {
        result ??= won;
        this.playBattle(rec, true, () => onDone(result ?? won));
      },
      onVoice: replay || !rec.player.img?.startsWith('hero_') ? undefined : (k) => this.bark(k, rec.player.img!.slice(5)),
      onDone: (won) => {
        this.stopBattle = null;
        result = won;
        onDone(won);
      },
      onExit: (to) => {
        this.stopBattle?.();
        this.stopBattle = null;
        if (replay) return onDone(result ?? false);
        if (onExit) return onExit(to);
        this.title();
      },
    });
  }

  private showReplays() {
    const list = loadReplays();
    if (!list.length) return this.modal('<h3>战斗回放</h3><p class="muted">还没有战斗记录。打完一场战斗后就能在这里重看。</p>');
    const t = (ms: number) => new Date(ms).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    this.modal(`<h3>战斗回放</h3><p class="muted small">最近 ${list.length} 场，回放不影响存档和奖励</p><div class="ev-opts">${list
      .map((r) => `<div class="rp-row"><button class="btn ev-opt" data-act="play-replay" data-id="${r.id}"><b>${r.won === undefined ? '' : r.won ? '✅ 胜利 · ' : '❌ 失败 · '}${esc(r.title)}</b><small>${t(r.time)} · 我方 ${r.player.board.length} 个伙伴 vs 敌方 ${r.enemy.board.length} 个</small></button><button class="btn sm warn rp-del" data-act="replay-del" data-id="${r.id}" aria-label="删除这场回放">删除</button></div>`)
      .join('')}</div><button class="btn warn wide" data-act="replay-del" data-id="all">清空全部回放</button>`);
  }

  private showMusic() {
    const on = this.meta.music;
    const p = this.meta.musicPrefs ?? { calm: 'shuffle', battle: 'shuffle' };
    const list = (kind: 'calm' | 'battle') => {
      const cur = p[kind];
      const btn = (v: string, label: string, sub = '') => `<button class="btn mus-opt${cur === v ? ' on' : ''}" data-act="music-set" data-k="${kind}" data-v="${v}"${on ? '' : ' disabled'}><b>${cur === v ? '♪ ' : ''}${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
      return btn('shuffle', kind === 'calm' ? '随机轮播' : '随机（首领战用专属曲）', kind === 'calm' ? '一首放完自动换下一首' : '') + TRACKS.filter((t) => t.kind === kind).map((t) => btn(t.id, t.name)).join('');
    };
    this.modal(`<h3>背景音乐</h3>
      <div class="setup-row">
        <button class="btn setup-opt${on ? ' on' : ''}" data-act="music-set" data-k="mode" data-v="on"><b>内置音乐</b><small>${TRACKS.length} 首奇幻配乐</small></button>
        <button class="btn setup-opt${on ? '' : ' on'}" data-act="music-set" data-k="mode" data-v="off"><b>关闭</b><small>用手机音乐 App 听歌</small></button>
      </div>
      ${on ? '' : '<p class="muted small">已关闭内置音乐：游戏不再播放背景音乐，不会打断你手机上正在放的歌。音效是否保留可以在菜单里单独设置。</p>'}
      <h4>平时（地图 / 商店）</h4><div class="mus-list">${list('calm')}</div>
      <h4>战斗</h4><div class="mus-list">${list('battle')}</div>
      <p class="muted small">点一首会立即试听并设为固定曲目。</p>`, '');
    const card = this.root.querySelector('.modal-card');
    card?.insertAdjacentHTML('beforeend', '<button class="btn ghost wide" data-act="music-back">完成</button>');
  }

  /** 升星仪式：两张卡飞到一起、金光爆开、翻面亮出新星级 */
  private mergeFx(defId: string, star: number, qual?: number) {
    const def = partnerDef(defId);
    const host = this.root.querySelector('.game, .title-screen') as HTMLElement | null;
    if (!host) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const art = artOrIcon(def.id, def.art, 'mf-art', def.icon);
    const d = document.createElement('div');
    d.className = 'merge-fx' + (reduced ? ' reduced' : '');
    d.innerHTML = `<div class="mf-rays"></div>
      ${[0, 2].map((i) => `<div class="mf-card c${i}">${art}</div>`).join('')}
      <div class="mf-burst"></div>
      <div class="mf-final t${def.tier}"><div class="mf-face">${art}<i class="t-frame"></i></div><b>${esc(def.name)}</b>
        ${qual !== undefined ? `<div class="mf-stars mf-qual" style="color:${QUALITY_COLOR[qual]}"><span style="animation-delay:1.15s">${QUALITY_NAME[qual]}</span></div>
        <small>品质提升为「${QUALITY_NAME[qual]}」！${qual >= 3 ? '传说已满：等级 +2、词条 +10%' : '多一条词条，所有效果更强'}</small></div>` : `<div class="mf-stars mf-qual" style="color:${['', '#c9b89a', '#5aa8ff', '#c06bff'][star]}"><span style="animation-delay:1.15s">${['', '普通', '精良', '史诗'][star]}</span></div>
        <small>品质提升为「${['', '普通', '精良', '史诗'][star]}」！${star === 2 ? '数值约 ×1.7' : '数值约 ×3.2、冷却缩短 20%'}</small></div>`}`;
    host.appendChild(d);
    const close = () => d.remove();
    d.addEventListener('click', close);
    setTimeout(close, reduced ? 1400 : 2600);
  }

  /** 详情页：按当前阵容算出的实际数值和每项加成来源 */
  private livePreviewHTML(uid: number, onBoard: boolean): string {
    if (!onBoard) return '<div class="live-box muted small">放上阵后会显示含秘宝、主角、相邻伙伴加成的实际数值。</div>';
    const g = this.game!;
    const h = g.hero;
    const sources = [
      { name: `主角「${h.name}」`, fx: h.effect },
      ...(g.s.level >= 5 ? [{ name: `主角 Lv5`, fx: h.lv5Effect }] : []),
      ...g.s.relics.map((id) => ({ name: `秘宝「${RELIC_MAP[id].name}」${g.relicLevel(id) > 1 ? ' Lv' + g.relicLevel(id) : ''}`, fx: g.relicEffect(id) })),
      ...(g.s.nextFx ? [{ name: `技能「${g.skill.name}」`, fx: g.s.nextFx }] : []),
    ];
    // 预览算错也不能挡住详情页
    let pv: ReturnType<typeof previewUnit> = null;
    try { pv = previewUnit(g.playerLoadout(), uid, sources); } catch (e) { console.warn('preview', e); }
    if (!pv) return '';
    const fmt = (n: number) => (n > 0 ? '+' : '') + n;
    const src = (l: { from: string; delta: number }[]) => (l.length ? `<small>${l.map((x) => `${esc(x.from)} ${fmt(x.delta)}`).join('，')}</small>` : '<small class="muted">无加成</small>');
    const rows = pv.lines.map((l) => `<li><b>${l.label}</b><span class="lv-num">${l.base}${l.now !== l.base ? ` → <em>${l.now}</em>` : ''}${l.hits > 1 ? ` ×${l.hits}` : ''}</span>${src(l.sources)}</li>`);
    if (pv.cd) rows.unshift(`<li><b>冷却</b><span class="lv-num">${pv.cd.base}s${pv.cd.now !== pv.cd.base ? ` → <em>${pv.cd.now}s</em>` : ''}</span>${src(pv.cd.sources)}</li>`);
    if (pv.crit.now) rows.push(`<li><b>暴击率</b><span class="lv-num"><em>${pv.crit.now}%</em></span>${src(pv.crit.sources)}</li>`);
    return rows.length ? `<div class="live-box"><div class="lv-title">当前实际数值（开战时）</div><ul>${rows.join('')}</ul><p class="muted small">战斗中的临时成长（例如每次激活 +2）不算在内。</p></div>` : '';
  }

  /** 背包 */
  /** 灯灵：对话记录（只在这一局里保留） */
  private advisorLog: { game: Game | null; items: LampTurn[]; busy: boolean } = { game: null, items: [], busy: false };

  private showAdvisor() {
    const g = this.game!;
    if (this.advisorLog.game !== g) this.advisorLog = { game: g, items: [], busy: false };
    const log = this.advisorLog;
    const fmt = (t: string) => esc(t).replace(/\n/g, '<br>');
    const quick: [string, string][] = [
      ['🔍 分析局面', '帮我看看现在的局面，下一步该怎么做？'],
      ['⬆️ 调难一点', '现在太简单了，把这一局剩下的难度调高一点'],
      ['⬇️ 调简单点', '现在太难了，把这一局剩下的难度调低一点'],
      ['🃏 定制卡牌', '根据我现在的阵容，给我定制一张能配合的伙伴卡'],
      ['🎁 做个道具', '给我做一个适合现在用的道具'],
      ['✨ 提升品质', '把我阵上最核心的那张伙伴提升一档品质'],
    ];
    this.modal(`<div class="lamp-head"><span class="lamp-ava">${artOrIcon('guide_lamp', 'lantern-flame', '', '🏮')}</span><div><h3>灯灵</h3><p class="muted small">这一局有什么事都可以找我：出主意、调难度、定制卡牌、做道具、改金币和生命……想怎么改都行（每次消耗一点 DeepSeek 额度${this.meta.deepseekKey ? '' : '，<b>还没填 API Key</b>，只能用秘籍'}）。</p></div></div>
      ${g.s.gm?.gifts ? `<p class="lamp-note small">🏮 灯灵已帮忙 ${g.s.gm.gifts} 次：这一局的阵容不会上传、不进排行。</p>` : ''}
      ${log.items.length ? `<div class="adv-tools"><button class="btn sm ghost" data-act="adv-clear">🗑 清空对话</button></div>` : ''}
      <div class="adv-log">${log.items.map((x, i) => `<div class="adv-q"><button class="adv-del" data-act="adv-del" data-i="${i}" title="删除这条对话" aria-label="删除这条对话">✕</button>${esc(x.q)}</div><div class="adv-a">${fmt(x.a)}${(x.results ?? []).map((r) => `<div class="lamp-res ${r.ok ? 'ok' : 'bad'}">${r.ok ? '✅' : '⚠️'} ${esc(r.text)}</div>`).join('')}</div>`).join('') || '<p class="muted small">还没有说过话。点下面的快捷按钮，或者直接打字。</p>'}${log.busy ? '<div class="adv-a busy">灯灵正在想……</div>' : ''}</div>
      ${(() => { const mine = PARTNERS.filter((p) => p.id.startsWith('mod_') && !p.token && !p.retired); return mine.length && !g.s.vs ? `<button class="lamp-mine-open" data-act="lamp-mine-pick">${artHTML(mine[mine.length - 1].id)}<span><b>🃏 送我的自制卡</b><small class="muted">共 ${mine.length} 张 · 点开挑一张，直接送到阵上 / 仓库（不用 API Key）</small></span><i class="set-arrow">›</i></button>` : ''; })()}
      <div class="lamp-quick">${quick.map(([l, q]) => `<button class="chip-opt" data-act="advisor-ask" data-q="${esc(q)}"${log.busy ? ' disabled' : ''}>${l}</button>`).join('')}</div>
      <div class="adv-ask"><textarea id="adv-q" rows="2" placeholder="例如：给我做一张会喷火的龙，冷却短一点 / 把敌人血量调高 30% / 这个首领怎么打？"></textarea>
      <button class="btn pri wide" data-act="advisor-ask"${log.busy ? ' disabled' : ''}>告诉灯灵</button></div>`);
    const box = this.root.querySelector('.adv-log');
    if (box) box.scrollTop = box.scrollHeight;
  }

  /** 秘籍 hope 的惊喜演出：灯火绽放、星星和金币落下、伙伴们一个个亮起来 */
  private hopeShow(ids: string[]) {
    document.querySelector('.hope-show')?.remove();
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const stars = Array.from({ length: 28 }, () => `<i class="hs-star" style="left:${rnd(0, 100).toFixed(1)}%;top:${rnd(0, 100).toFixed(1)}%;animation-delay:${rnd(0, 2.5).toFixed(2)}s;--s:${rnd(0.5, 1.4).toFixed(2)}">✦</i>`).join('');
    const coins = Array.from({ length: 24 }, () => `<i class="hs-coin" style="left:${rnd(2, 98).toFixed(1)}%;animation-delay:${rnd(1.2, 3.2).toFixed(2)}s;animation-duration:${rnd(1.6, 2.6).toFixed(2)}s">🪙</i>`).join('');
    const shown = ids.slice(0, 10);
    const cards = shown.map((id, i) => `<div class="hs-card" style="--a:${((360 / Math.max(1, shown.length)) * i).toFixed(0)}deg;animation-delay:${(1.6 + i * 0.12).toFixed(2)}s">${artHTML(id)}<b>+20%</b></div>`).join('');
    const lamp = IMAGES.guide_lamp ? `<img src="${IMAGES.guide_lamp}" alt="">` : '🏮';
    const el = document.createElement('div');
    el.className = 'hope-show';
    el.innerHTML = `<div class="hs-rays"></div>${stars}<div class="hs-lamp">${lamp}</div><div class="hs-ring">${cards}</div>
      <div class="hs-title">希望之光</div>
      <div class="hs-gifts"><span style="animation-delay:2.6s">⚔️ 伙伴 +20%</span><span style="animation-delay:2.9s">🪙 金币 +100</span><span style="animation-delay:3.2s">❤️ 生命 +100</span></div>
      <div class="hs-tip">点一下继续冒险</div>${coins}`;
    document.body.appendChild(el);
    this.sfx('trophy');
    const t1 = setTimeout(() => this.sfx('levelup'), 1500);
    const t2 = setTimeout(() => this.sfx('coin'), 2200);
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
      el.classList.add('out');
      setTimeout(() => el.remove(), 450);
    };
    const t3 = setTimeout(close, 7000);
    setTimeout(() => el.addEventListener('click', close), 600);
  }

  private async askAdvisor(question: string) {
    const g = this.game!;
    const log = this.advisorLog;
    const q = question.trim();
    if (log.busy || !q) return;
    // 秘籍：不需要 DeepSeek
    if (/^hope$/i.test(q)) {
      const ids = [...g.s.board, ...g.s.bench].map((u) => u.defId);
      const results = cheatHope(g);
      this.save();
      log.items.push({ q, a: '✨ 希望之光！你的伙伴们都变强了，加油通关吧！', results });
      if (g.s.phase.kind !== 'battle') this.render();
      this.showAdvisor();
      return this.hopeShow(ids);
    }
    if (!this.meta.deepseekKey) { this.toast('和灯灵聊天需要先填写 DeepSeek API Key（秘籍不需要）', true); return this.act('deepseek', document.body); }
    log.busy = true;
    this.showAdvisor();
    let turn: LampTurn;
    try {
      const r = await askLamp(this.meta.deepseekKey, g, log.items, q);
      const results = this.game === g ? r.ops.map((op) => applyGmOp(g, op)) : [];
      if (results.some((x) => x.ok)) {
        if (g.s.gmDefs?.length) saveGmDefs(g.s.gmDefs);
        this.sfx('levelup');
        this.save();
      }
      turn = { q, a: r.reply || (results.length ? '好啦！' : '……'), results };
    } catch (e) {
      turn = { q, a: '灯灵没有回应：' + (e instanceof Error ? e.message : String(e)) };
    }
    log.items.push(turn);
    log.busy = false;
    if (this.game !== g) return;
    // 有改动时先刷新画面（阵容、金币、背包），再把对话框打开
    if (turn.results?.some((x) => x.ok) && g.s.phase.kind !== 'battle') this.render();
    if (this.root.querySelector('.adv-log') || turn.results?.length) this.showAdvisor();
  }

  /** 高塔：背包里的器物 */
  private showGearBag() {
    const g = this.game!;
    const bag = g.s.gearBag ?? [];
    const worn = g.s.board.filter((u) => u.gear?.length);
    this.modal(`<h3>器物背包 ${bag.length}</h3>
      <p class="small">${g.s.tower ? '' : '灯灵做的器物（只在这一局有效）。'}点「装备」选一个阵上伙伴。每个伙伴 1 个器物槽，史诗及以上 2 个；伙伴被卖掉或合成时，器物自动回到背包。这一局结束后所有器物都会回到塔中仓库。</p>
      ${bag.length ? `<div class="gear-list">${bag.map((x) => gearCardHTML(x, `<button class="btn sm pri" data-act="gear-equip-to" data-id="${x.id}"${g.s.board.length ? '' : ' disabled'}>装备</button>${g.s.tower ? `<button class="btn sm warn" data-act="gear-salvage" data-id="${x.id}">拆解 +${gearSalvage(x)} 星砂</button>` : ''}`)).join('')}</div>` : '<p class="muted">背包里没有器物。</p>'}
      ${worn.length ? `<h4>已装备</h4><ul class="bag-list">${worn.map((u) => `<li><span><b>${esc(partnerDef(u.defId).name)}</b><small>${(u.gear ?? []).map((x) => esc(gearName(x))).join('、')}</small></span></li>`).join('')}</ul>` : ''}`);
  }

  /** 灯火工坊：升级 / 附魔 / 召唤 */
  private workshopHTML(): string {
    const g = this.game!;
    const s = g.s;
    const W = CONFIG.workshop;
    const ups = g.upgradable();
    const free = s.freeUps ?? 0;
    const upCards = ups.map((u) => {
      const p = g.upgradePrice(u.defId);
      return miniCardHTML(u.defId, 2, `${free > 0 ? `<button class="btn sm pri" data-act="ws-up" data-uid="${u.uid}" data-free="1">免费升级</button>` : ''}<button class="btn sm" data-act="ws-up" data-uid="${u.uid}"${s.gold < p ? ' disabled' : ''}>${p} 金</button>`);
    }).join('');
    const asc = g.needStone ? g.ascendable() : [];
    const stones = s.stones ?? 0;
    const tags = g.summonTags();
    const tag = this.ui.wsTag && tags.some((t) => t.id === this.ui.wsTag) ? this.ui.wsTag : undefined;
    const lan = s.lanterns ?? 0;
    const offers = tag ? g.summonOffers(tag) : [];
    const summonSec = `<section class="ws-sec"><h3>🪔 召唤 <small>引魂灯 ×${lan} / ${W.lanternMax}</small></h3>
        <p class="muted small">选你缺的能力，从这局能出现的伙伴（你的种族 + 中立 + 自制卡）里挑一个。花 1 盏引魂灯 + 这张卡的买价，得到普通品质${g.isTower ? '（没有词条；比商店的普通品质贵 30%，跟着楼层物价走）' : ''}。顶级伙伴要等级 ${W.summonT3Level} 起${g.isTower ? '' : '；传说要用碎片合成（见下）'}。<br>引魂灯来源：${g.isTower ? '开局 1 盏，精英 / 塔主输了给 1 盏，打赢精英有几率给' : `精英 / 擂台 / 首领输了给 1 盏，打赢精英有几率给，特殊商人偶尔卖${s.difficulty === 'easy' || s.difficulty === 'normal' ? '，简单 / 普通开局送 1 盏' : ''}`}。</p>
        <div class="hs-row ws-tags">${tags.map((t) => `<button class="chip${t.id === tag ? ' on' : ''}" data-act="ws-tag" data-id="${t.id}">${t.icon} ${esc(t.name)} <small>${t.n}</small></button>`).join('')}</div>
        ${tag ? `<div class="mcards">${offers.map((id) => { const p = g.summonPrice(id); return miniCardHTML(id, 1, `<button class="btn sm pri" data-act="ws-summon" data-tag="${tag}" data-id="${id}"${lan > 0 && s.gold >= p ? '' : ' disabled'}>🪔 + ${p} 金</button>`, 0, g.isTower ? { qual: 0, affixes: [] } : undefined); }).join('')}</div>${lan > 0 ? '' : '<p class="muted small">没有引魂灯，暂时不能召唤。</p>'}` : '<p class="muted small">先点上面一种能力看看候选（打完一场才会换一批）。</p>'}
      </section>`;
    // 高塔：已经有词条工坊 / 训练场，这里只有召唤 + 随身灯器
    if (g.isTower) return `<div class="workshop">
      <div class="st-head"><b>🏮 灯火工坊</b><span><button class="btn sm pri" data-act="leave">回大厅</button></span></div>
      <p class="muted small">随时可来，不占场次。</p>
      ${this.lampSectionHTML()}
      ${summonSec}
    </div>`;
    return `<div class="workshop">
      <div class="st-head"><b>🏮 灯火工坊</b><span><button class="btn sm pri" data-act="leave">回地图</button></span></div>
      <p class="muted small">随时可来，不占步数。卡关时在这里补强：升级伙伴、附魔、召唤商店刷不出来的伙伴。</p>
      <section class="ws-sec"><h3>⬆️ 升级伙伴 <small>免费次数 ×${free}${g.needStone ? ` · 升华石 ×${stones}` : ''}</small></h3>
        <p class="muted small">普通 → 精良。每段旅程送 1 次免费升级（原来的训练场），也可以花「买价 × ${W.upMul}」直接升。${free > 0 ? '<button class="btn sm ghost" data-act="ws-exp">用 1 次免费升级换 5 点经验</button>' : ''}</p>
        ${ups.length ? `<div class="mcards">${upCards}</div><p class="muted small">卡上显示的是升级后的精良数值。</p>` : '<p class="muted small">没有普通品质的伙伴可以升级。</p>'}
        ${g.needStone ? `<p class="small">${svgIcon(UI_ICON.stone, 'ui-ic')} 升华石 ×${stones}：两个同名精良 + 1 块 → 史诗。</p>${asc.length ? `<div class="mcards">${asc.map((id) => miniCardHTML(id, 3, `<button class="btn sm pri" data-act="ascend" data-id="${id}"${stones > 0 ? '' : ' disabled'}>${stones > 0 ? '升华成史诗' : '缺升华石'}</button>`)).join('')}</div>` : '<p class="muted small">凑齐两个同名精良后，这里可以升华。</p>'}` : ''}
      </section>
      <section class="ws-sec"><h3>✨ 附魔 · 生命药剂 <small>附魔还能 ${Math.max(0, g.diff.enchantBuys + (s.bonusEnchantBuys ?? 0) - (s.wsEnch ?? 0))} 次 · 药剂还能 ${g.potionsLeft()} 瓶</small></h3>
        <p class="muted small">随机附魔、生命药剂都在这里买（商店不再卖）。每 2 段旅程恢复一次附魔次数。</p>
        <button class="btn wide" data-act="ws-ench">去附魔台</button>
      </section>
      ${summonSec}
      ${this.shardSectionHTML()}
    </div>`;
  }

  /** 工坊 · 传说碎片：3 片同名合成，2 片别的换 1 片指定的 */
  shardSectionHTML(): string {
    const g = this.game!;
    const S = CONFIG.shard;
    const m = g.s.shards ?? {};
    const pool = g.legendPool();
    const total = Object.values(m).reduce((a, b) => a + b, 0);
    const ids = [...new Set([...Object.keys(m).filter((k) => m[k] > 0), ...pool.map((d) => d.id)])];
    const row = (id: string) => {
      const n = m[id] ?? 0;
      const owned = !pool.some((d) => d.id === id);
      const btns = n >= S.need && !owned
        ? `<button class="btn sm pri" data-act="ws-craft" data-id="${id}">💠 合成传说</button>`
        : !owned && total - n >= S.trade ? `<button class="btn sm ws-trade" data-act="ws-trade" data-id="${id}" title="用 ${S.trade} 片别的碎片换 1 片这个">${S.trade}换1</button>` : '';
      return miniCardHTML(id, 3, `<div class="shard-row"><small>💠 <b>${n}</b>/${S.need}${owned ? ' · 已有' : ''}</small>${btns}</div>`);
    };
    return `<section class="ws-sec"><h3>💠 传说碎片 <small>共 ${total} 片</small></h3>
      ${g.legendCount() >= S.maxLegends ? `<p class="small bad">传说伙伴已经有 ${g.legendCount()} 个（每局最多 ${S.maxLegends} 个），不再掉落碎片；卖掉一个传说后才能再合成。</p>` : ''}
      <p class="muted small">同名碎片凑齐 ${S.need} 片合成这个传说（每局最多 ${S.maxLegends} 个传说）。碎片来源：首领 / 擂台胜利必得 1 片，打赢精英有几率，宝箱可以不要秘宝换 1 片，特殊商人出售。不想要的碎片：${S.trade} 片任意别的碎片换 1 片指定的（从最多的那种扣）。</p>
      ${ids.length ? `<div class="mcards">${ids.sort((a, b) => (m[b] ?? 0) - (m[a] ?? 0)).map(row).join('')}</div>` : '<p class="muted small">这局能拿到的传说你都有了。</p>'}
    </section>`;
  }

  /** 升华石：选一对精良升成史诗 */
  private showStones() {
    const g = this.game!;
    const n = g.s.stones ?? 0;
    const ids = g.ascendable();
    this.modal(`<h3>${svgIcon(UI_ICON.stone, 'ui-ic')} 升华石 ×${n}</h3>
      <p class="small">两个同名的<b>精良</b>伙伴 + 1 块升华石，合成一个<b>史诗</b>（数值约 ×1.9，附魔槽 +1）。升哪个由你决定，石头可以一直留着。</p>
      <p class="muted small">来源：首领 / 擂台必得 1 块，精英一半几率，宝箱可以拿石头代替秘宝，每章第一家商店必有一块。</p>
      ${ids.length ? `<div class="mcards">${ids.map((id) => miniCardHTML(id, 3, `<button class="btn sm pri" data-act="ascend" data-id="${id}"${n > 0 ? '' : ' disabled'}>${n > 0 ? '升华成史诗' : '缺升华石'}</button>`)).join('')}</div><p class="muted small">卡上显示的是升华后的史诗数值。</p>` : '<p class="muted">还没有两个同名的精良伙伴。凑齐后这里会列出来。</p>'}`);
  }

  private showBag() {
    const g = this.game!;
    const items = g.s.items ?? [];
    const res = [
      g.needStone ? `<button class="chip" data-act="stones">${svgIcon(UI_ICON.stone, 'ui-ic')} 升华石 ×${g.s.stones ?? 0}</button>` : '',
      g.newFlow ? `<button class="chip" data-act="open-workshop-bag">🪔 引魂灯 ×${g.s.lanterns ?? 0}</button><button class="chip" data-act="open-workshop-bag">⬆️ 免费升级 ×${g.s.freeUps ?? 0}</button><button class="chip" data-act="open-workshop-bag">💠 传说碎片 ×${Object.values(g.s.shards ?? {}).reduce((a, b) => a + b, 0)}</button>` : '',
    ].join('');
    this.modal(`<h3>背包 ${items.length} / ${BAG_SIZE}</h3>${res ? `<div class="hs-row bag-res">${res}</div><p class="muted small">升华石：两个同名精良 + 1 块 → 史诗。引魂灯 / 免费升级 / 传说碎片在地图上的「工坊」里用。</p>` : ''}
      ${items.length ? `<ul class="bag-list">${items.map((id, i) => { const d = itemDef(id); const block = g.itemBlock(id); return `<li>${isGmItem(id) ? `<span class="bag-ic gm-ic">${esc(GM_ITEMS[id]?.emoji ?? '🏮')}</span>` : artOrIcon('item_' + id, UI_ICON[('item_' + id) as keyof typeof UI_ICON], 'bag-ic')}<span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small>${block ? `<small class="bad">${esc(block)}</small>` : ''}</span><span class="bag-btns"><button class="btn sm ${block ? '' : 'pri'}" data-act="use-item" data-i="${i}"${block ? ' disabled' : ''}>使用</button><button class="btn sm warn" data-act="sell-item" data-i="${i}">出售 +${g.itemSellPrice(id)}</button></span></li>`; }).join('')}</ul>` : '<p class="muted">背包是空的。商店里有时会卖道具（强化石、护盾卷轴、烟雾弹、招募令、秘宝精炼石、探路罗盘）。</p>'}
      ${g.s.skipNext ? '<p class="good small">烟雾弹已准备：下一场野怪 / 精英会被跳过。</p>' : ''}`);
  }

  /** 附魔槽满了：选一个旧附魔替换掉 */
  private askEnchantReplace(uid: number) {
    const g = this.game!;
    const f = g.findUnit(uid)!;
    const es = enchantsOf(f.unit);
    const pk = g.s.pendingEnchant!, plv = g.s.pendingEnchantLv ?? 3;
    this.modal(`<h3>附魔槽已满</h3>
      <p>${esc(partnerDef(f.unit.defId).name)} 只有 ${enchantSlots(g.slotsOf(f.unit))} 个附魔槽（${g.isTower ? '提升品质' : '升星'}可以增加）。要用「${enchantName(pk, plv)}」替换哪一个？</p>
      <div class="ev-opts">${es.map((e, i) => `<button class="btn ev-opt" data-act="ench-replace" data-uid="${uid}" data-i="${i}" style="--ench:${ENCHANT_BASE[e.k].color}"><b>${ENCHANT_BASE[e.k].icon} 替换 ${enchantName(e.k, e.lv)}</b><small>${enchantDesc(e.k, e.lv, e.q ?? 0.5)}</small></button>`).join('')}</div>`, '先不附魔');
  }

  private allChampions(): Champion[] {
    return [...loadChampions(), ...BUILTIN_CHAMPIONS];
  }

  /** 阵容收集：待上传数量、导出收集码 */
  private rivalInfoHTML() {
    const pick = weeklyRival(this.allChampions(), championScore);
    if (!pick) return '还没有冠军阵容。';
    const c = pick.champion;
    const r = this.meta.rival?.week === pick.week && this.meta.rival.id === c.id ? this.meta.rival : undefined;
    const dn = CONFIG.difficulty[c.difficulty as Difficulty]?.name ?? c.difficulty;
    return `本周擂主：<b>${esc(c.name)}</b>（${esc(HERO_MAP[c.heroId]?.name ?? '')} Lv${c.level} · ${c.board.length} 个伙伴 · 原本${dn}通关）。打一局经典模式，<b>最后一座奖杯擂台的对手就是它</b>（强度按你选的难度调整）。每周一换，来自玩家通关的真实阵容。${r ? `<br>本周已挑战 ${r.tries} 次${r.beat ? '，<b>已击败</b> 🏆' : ''}` : ''} <button class="btn sm" data-act="rival-view">看阵容</button>`;
  }

  // ───────── 战前侦察 ─────────
  private scoutCache: Record<string, { key: string; foe?: Loadout; tags: ScoutTag[] }> = {};
  /** 战前侦察：默认看这段的擂台 / 首领；node 传 wild / elite 看清单里下一场野怪 / 精英（v2.14） */
  private scoutInfo(node?: NodeType) {
    const g = this.game;
    if (!g || g.s.phase.kind !== 'map' || g.isTower || g.s.vs) return undefined;
    const t = node ?? g.goal;
    const ri = (g.s.roster ?? []).findIndex((f) => f.node === t);
    const key = `${g.s.segment}|${g.s.loseStreak ?? 0}|${g.s.bossLosses ?? 0}|${g.s.arenas}|${g.goal}|${t}|${ri}|${(g.s.roster ?? []).length}|${JSON.stringify(g.s.adjust ?? {})}|${g.s.evNext?.foeHpPct ?? 0}`;
    if (this.scoutCache[t]?.key !== key) {
      const foe = g.previewFoe(t, loadGhosts(), this.allChampions());
      const pool = new Set(g.pool.map((p) => p.id));
      this.scoutCache[t] = { key, foe, tags: foe ? scoutFoe(foe, (id) => pool.has(id)) : [] };
    }
    return this.scoutCache[t];
  }

  private scoutStripHTML() {
    const sc = this.scoutInfo();
    if (!sc?.foe || !sc.tags.length) return '';
    return `<button class="scout-strip" data-act="scout">${svgIcon(UI_ICON.scout, 'ui-ic gold')}<span>前方${this.game!.goal === 'boss' ? '首领' : '擂台'}：${sc.tags.map((t) => `<b>${t.icon}${esc(t.name)}</b>`).join(' ')}${(sc.foe.traits ?? []).filter(isTrait).length ? ` <i class="sc-tr">${(sc.foe.traits ?? []).filter(isTrait).map((id) => TRAITS[id].icon).join('')}</i>` : ''}${sc.foe.phase2 ? ' <i class="sc-tr">+第二形态</i>' : ''}</span><small>应对 ›</small></button>`;
  }

  private showScout(node?: NodeType) {
    const sc = this.scoutInfo(node);
    const g = this.game;
    if (!sc?.foe || !g) return;
    const isGoal = !node || node === g.goal;
    const foe = sc.foe;
    const mine = new Set(g.allUnits().map((u) => u.defId));
    const ctr = (id: string) => { const p = PARTNER_MAP[id]; return p ? `<button class="sc-ctr r-${p.race}" data-act="detail" data-def="${id}" data-star="1">${artOrIcon(id, p.art, 'sc-art', p.icon)}<b>${esc(p.name)}</b>${mine.has(id) ? '<i>已有</i>' : ''}</button>` : ''; };
    const top = [...foe.board].sort((a, b) => (partnerDef(b.defId).tier ?? 1) * (b.star ?? 1) - (partnerDef(a.defId).tier ?? 1) * (a.star ?? 1)).slice(0, 4);
    this.modal(`<div class="foe-info scout"><div class="fi-head">${avatarHTML(foe.art, foe.icon, 'fi-ava', foe.img)}<div><h2>${esc(foe.name)}</h2><small>生命 ${foe.maxHp} · ${foe.board.length} 个伙伴${foe.phase2 ? ' · 有第二形态' : ''}</small></div></div>
      ${(foe.traits ?? []).length ? `<ul class="fi-traits">${(foe.traits ?? []).filter(isTrait).map((id) => `<li><b>${TRAITS[id].icon} ${esc(TRAITS[id].name)}</b>：${esc(TRAITS[id].desc)}</li>`).join('')}</ul>` : ''}
      <p class="small">主力：${top.map((u) => `${esc(partnerDef(u.defId).name)}${'★'.repeat(u.star ?? 1)}`).join('、')}</p>
      ${sc.tags.map((t) => `<div class="sc-tag"><h4>${t.icon} ${esc(t.name)}</h4><p class="small">${esc(t.tip)}</p>${t.counters.length ? `<div class="sc-ctrs">${t.counters.map(ctr).join('')}</div>` : '<p class="small muted">你这局的种族里没有专门克制它的伙伴，按上面的思路调整阵容。</p>'}</div>`).join('')}
      ${foe.phase2 ? (() => { const p2 = foe.phase2!; const t2 = scoutFoe(p2, (id) => g.pool.some((p) => p.id === id)); const top2 = [...p2.board].sort((a, b) => (partnerDef(b.defId).tier ?? 1) * (b.star ?? 1) - (partnerDef(a.defId).tier ?? 1) * (a.star ?? 1)).slice(0, 4); return `<div class="sc-p2"><h4>第二形态（第一管血打空后满血复活）</h4><p class="small">生命 ${p2.maxHp} · 主力：${top2.map((u) => `${esc(partnerDef(u.defId).name)}${'★'.repeat(u.star ?? 1)}`).join('、')}</p>${t2.length ? `<p class="small">打法：${t2.map((t) => `<b>${t.icon}${esc(t.name)}</b>`).join(' ')}${t2.some((t) => !sc.tags.some((x) => x.id === t.id)) ? '（和第一形态不一样，阵容要两头兼顾）' : ''}</p>` : ''}</div>`; })() : ''}
      <p class="muted small">${isGoal ? `这一段旅程不管怎么走，${g.goal === 'boss' ? '首领' : '擂台'}都是这支队伍；路上再输一场，它会稍微变弱。` : `清单上的这场${node === 'elite' ? '精英' : '野怪'}已经定了，就是这支队伍；输了下次还是它。`}</p>
      ${isGoal ? '' : `<button class="btn wide pri" data-act="node" data-node="${node}">去打它</button>`}</div>`);
  }

  private lineupBoxHTML() {
    const n = lineupQueue().length, sent = lineupSent();
    const auto = !!uploadEndpoint();
    return `<div class="lineup-box"><h4>阵容收集 ${this.meta.uploadLineups === false ? '<small class="muted">（已关闭）</small>' : ''}</h4>
      <p class="small muted">通关的冠军阵容，以及困难以上赢下擂台 / 首领时的阵容，会收集起来做成之后版本里高难度的<b>真实对手</b>。只有阵容和难度，没有任何个人信息。${auto ? '有网时自动上传。' : '目前还没有开通自动上传：点下面的按钮复制收集码，发给开发者即可。'}</p>
      <p class="small">待${auto ? '上传' : '发送'}：<b>${n}</b> 条 · 已${auto ? '上传' : '发出'}：${sent} 条</p>
      ${n ? `<button class="btn wide pri" data-act="lineup-export">复制收集码（${n} 条）</button>` : ''}
      ${n && !auto ? `<button class="btn wide ghost" data-act="lineup-clear" data-n="${n}">已经发给开发者了，清空</button>` : ''}
      <details class="lineup-url"><summary class="small">收集服务器地址${auto ? `：<code>${esc(uploadEndpoint())}</code>${uploadEndpoints().length > 1 ? ' + 备用' : ''}` : '（开发者用）'}</summary>
        <p class="small muted">上传时先试默认地址，连不上（超时或出错）再试备用地址，任一成功就算传上了。在外面用默认的 Cloudflare，在家里局域网可以走中转服务。</p>
        <label class="small">默认地址 <span class="muted">（留空 = 内置 <code>${esc(LINEUP_ENDPOINT)}</code>）</span></label>
        <input id="lineup-url" type="url" placeholder="${esc(LINEUP_ENDPOINT)}" value="${esc(localEndpoint())}">
        <button class="btn wide" data-act="lineup-url-test" data-slot="1">测试并保存默认地址</button>
        <label class="small">备用收集地址 <span class="muted">（可填局域网中转，例如 http://192.168.1.10:8898）</span></label>
        <input id="lineup-url2" type="url" placeholder="http://192.168.x.x:端口" value="${esc(backupEndpoint())}">
        <button class="btn wide" data-act="lineup-url-test" data-slot="2">测试并保存备用地址</button>
        <button class="btn wide ghost" data-act="lineup-url-reset">恢复默认（清掉本机填的两个地址）</button></details></div>`;
  }

  private showChampions() {
    const mine = loadChampions();
    const dn = (d: string) => CONFIG.difficulty[d as Difficulty]?.name ?? d;
    const row = (c: Champion) => `<li class="champ"><div><b><span class="diff-tag d-${c.difficulty}">${dn(c.difficulty)}</span>${esc(c.name)}</b><small>${HERO_MAP[c.heroId].name} Lv${c.level} · ${c.board.length} 个伙伴 · ${c.mode === 'story' ? '故事' : '经典'} · ${c.date}</small></div>
      <span><button class="btn sm" data-act="champ-share" data-id="${c.id}">分享</button>${c.builtin ? '' : ` <button class="btn sm warn" data-act="champ-del" data-id="${c.id}">删除</button>`}</span></li>`;
    this.modal(`<h3>冠军阵容</h3>
      <p class="muted small">通关的阵容会自动保存。开启"冠军擂台"时，经典模式的最后一座擂台会随机对阵其中一支。分享给朋友阵容码，或点"上传"发到云端，之后的版本会把它收录为内置冠军。</p>
      <h4>本机（${mine.length}）</h4><ul class="champ-list">${mine.map(row).join('') || '<li class="muted small">还没有，通关一次就有了</li>'}</ul>
      <h4>内置（${BUILTIN_CHAMPIONS.length}）</h4>
      ${(['easy', 'normal', 'hard', 'nightmare', 'hell'] as Difficulty[]).map((d) => { const l = BUILTIN_CHAMPIONS.filter((c) => c.difficulty === d); return l.length ? `<p class="small muted">${dn(d)}（${l.length}）</p><ul class="champ-list">${l.map(row).join('')}</ul>` : ''; }).join('')}
      ${mine.length ? '<button class="btn wide" data-act="champ-export-all">复制全部本机阵容码</button>' : ''}
      ${this.lineupBoxHTML()}
      <h4>导入阵容码</h4><textarea id="champ-code" rows="2" placeholder="粘贴 HDQX1: 开头的阵容码"></textarea>
      <button class="btn wide" data-act="champ-import">导入</button>`);
  }

  private showShare(c: Champion) {
    const code = encodeChampion(c);
    const body = `游戏版本 v${APP_VERSION}\n主角：${HERO_MAP[c.heroId].name} Lv${c.level}\n模式：${c.mode} / ${c.difficulty}\n\n阵容码：\n\n${code}\n`;
    const dname = CONFIG.difficulty[c.difficulty as Difficulty]?.name ?? c.difficulty;
    const url = `${UPLOAD_URL}?title=${encodeURIComponent(`冠军阵容【${dname}】${c.name}`)}&labels=${encodeURIComponent('champion,' + c.difficulty)}&body=${encodeURIComponent(body)}`;
    this.modal(`<h3>分享「${esc(c.name)}」</h3>
      <textarea id="share-code" rows="4" readonly>${esc(code)}</textarea>
      <button class="btn pri wide" data-act="copy-code">复制阵容码</button>
      <div class="share-ways">
        <p><b>收录进游戏（不用登录）</b>：复制阵容码，直接发给开发者（比如在和 Claude 的对话里粘贴），下次发版本时会收录为内置冠军。</p>
        <p><b>分享给朋友</b>：对方在「冠军阵容 → 导入」里粘贴即可。</p>
        <p><b>自己提交到项目</b>（需要 GitHub 账号）：<a href="${url}" target="_blank" rel="noopener">打开提交页面</a>，阵容码已填好。</p>
      </div>`);
  }

  private mapBg() {
    const g = this.game!;
    if (g.isStory && IMAGES['bg_' + g.chapter.id]) return g.chapter.id;
    return 'map';
  }

  private renderStory() {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'story') return;
    audio.music('town');
    const [chId, part] = ph.scenes[ph.idx].split(':');
    const ch = g.chapters.find((c) => c.id === chId) ?? g.chapter;
    const lines: StoryLine[] = part === 'intro' ? ch.intro : part === 'boss' ? ch.bossIntro : ch.outro;
    const n = g.chapters.indexOf(ch) + 1;
    const bk = !g.s.story?.length && (g.s.book ?? 1) > 1 ? '第二部 · ' : '';
    const title = part === 'intro' ? `${bk}第 ${n} 章 · ${ch.name}` : part === 'boss' ? `${ch.boss.title} · ${ch.boss.name}` : `第 ${n} 章 · 终`;
    const face = (who: string) => who === 'hero' ? avatarHTML(g.hero.art, g.hero.icon, 'st-ava', 'hero_' + g.hero.id)
      : who === 'boss' || who === ch.boss.name ? avatarHTML(ch.boss.art, ch.boss.icon, 'st-ava boss', bossImg(ch.boss)) : '';
    const name = (who: string) => who === 'hero' ? g.hero.name : who === 'boss' ? ch.boss.name : who === 'narrator' ? '' : who;
    const bg = IMAGES['bg_' + ch.id] ? ch.id : IMAGES[ch.bg] ? ch.bg.replace(/^bg_/, '') : 'map';
    this.root.innerHTML = `<div class="story-screen"${bgStyle(bg)}>
      <h2 class="st-title">${esc(title)}</h2>
      ${part === 'boss' ? `<div class="st-boss">${avatarHTML(ch.boss.art, ch.boss.icon, 'hero-big', bossImg(ch.boss))}</div>${(ch.boss.traits ?? []).length ? `<div class="st-traits">${(g.s.difficulty === 'easy' ? (ch.boss.traits ?? []).slice(0, 1) : ch.boss.traits ?? []).filter(isTrait).map((id) => `<span class="h-trait" title="${esc(TRAITS[id].desc)}">${TRAITS[id].icon}${esc(TRAITS[id].name)}：${esc(TRAITS[id].desc)}</span>`).join('')}${g.s.difficulty === 'hard' || g.s.difficulty === 'nightmare' ? '<span class="h-trait">❓另有一个随机技能</span>' : ''}</div>` : ''}` : ''}
      <div class="st-lines">${lines.map((l, i) => `<div class="st-line${l.who === 'narrator' ? ' narr' : l.who === 'hero' ? ' me' : ''}" style="animation-delay:${i * 0.5}s">${face(l.who)}<div>${name(l.who) ? `<b>${esc(name(l.who))}</b>` : ''}<p>${esc(l.text)}</p></div></div>`).join('')}</div>
      <button class="btn pri big st-next" data-act="story-next" style="animation-delay:${lines.length * 0.5}s">${ph.idx < ph.scenes.length - 1 ? '继续' : ph.next === 'boss' ? '迎战！' : ph.next === 'win' ? '完成冒险' : '出发'}</button>
      <div class="toast${this.ui.toast ? ' show' : ''}">${esc(this.ui.toast)}</div>
      <div class="modal" hidden></div>
    </div>`;
    // 语音：逐句朗读，正在说的那句高亮
    const sceneKey = ph.scenes[ph.idx] + ph.idx;
    if (this.ui.voiceScene !== sceneKey) {
      this.ui.voiceScene = sceneKey;
      const bossNames = Object.fromEntries([...CHAPTERS, ...CHAPTERS2].map((c) => [c.boss.name, c.boss.id]));
      const keys = lines.map((l) => voiceKey(speakerOf(l.who, g.hero.id, ch.boss.id, bossNames), l.text));
      setTimeout(() => audio.say(keys, (i) => {
        this.root.querySelectorAll('.st-line').forEach((x, j) => x.classList.toggle('speaking', j === i));
      }), 400);
    }
  }

  private renderOver() {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'over') return;
    audio.music('town');
    const full = IMAGES['hero_' + g.hero.id + '_full'];
    const chip = (v: string | number, k: string) => `<div class="ov-chip"><b>${v}</b><small>${k}</small></div>`;
    this.root.innerHTML = `<div class="over ${ph.won ? 'win' : 'lose'}"${bgStyle(g.isStory ? this.mapBg() : 'title')}>
      ${ph.won && !g.s.vs ? `<div class="lamp-show">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i};--x:${8 + i * 10.5}%;--y:${62 - Math.sin((i / 8) * Math.PI) * 26}%"></i>`).join('')}<p>荒原上，灯一盏接一盏地亮了。</p></div>` : ''}
      ${full ? `<img class="ov-hero" src="${full}" alt="" draggable="false">` : `<div class="ov-ava">${avatarHTML(g.hero.art, g.hero.icon, 'hero-big', 'hero_' + g.hero.id)}</div>`}
      <div class="ov-body">
      <h1 class="ov-title">${g.isTower ? '高塔之旅结束' : g.s.vs ? (ph.won ? '对战胜利' : '对战失败') : ph.won ? '冒险成功' : '旅途终结'}</h1>
      <p class="ov-sub">${ph.note ? esc(ph.note) : ph.won ? (g.isStory ? (g.s.story?.length ? '荒原的灯，全部重新亮起。' : bookOf(g.s.book).ending) : '你集齐了 7 座奖杯！') : '信心耗尽，这次就到这里。'}</p>
      <div class="ov-chips">
        ${chip(g.hero.name, `Lv${g.s.level} · ${CONFIG.difficulty[g.s.difficulty].name}`)}
        ${g.isTower ? chip(`第 ${g.floor} 层`, `通过 ${g.s.trophies} 层 · 最高 ${Math.max(this.meta.towerBest ?? 0, g.floor)}`) : g.s.vs ? chip(`${g.s.vs.lamp[0]} : ${g.s.vs.lamp[1]}`, '灯火') + chip(g.s.vs.history.length, '对决场次') : g.isStory ? chip(`${g.s.bosses ?? 0}/${g.chapters.length}`, '击败首领') : chip(`${g.s.trophies}/${TROPHIES_TO_WIN}`, '奖杯')}
        ${chip(`${g.s.stats.wins}/${g.s.stats.battles}`, '战斗胜场')}
        ${chip(g.s.stats.merges, '合成升星')}
      </div>
      ${this.ui.towerGain ? `<div class="ach-new oil"><b>${this.ui.towerGain.summit ? '登顶！' : ''}星砂 +${this.ui.towerGain.sand}</b><span>共 ${this.tm.sand} 星砂 · 新找到 ${this.ui.towerGain.found} 件器物，${this.ui.towerGain.gear} 件器物已放回塔中仓库${this.ui.towerGain.summit ? ' · 已登顶，下次可以开启轮回（第 2 轮敌人更强、星砂更多）' : this.ui.towerGain.camp ? ` · 下次可以从第 ${this.ui.towerGain.camp + 1} 层营地出发` : ''}</span></div>` : ''}
      ${this.ui.oilGain ? `<div class="ach-new oil"><b>获得灯油 +${this.ui.oilGain}</b><span>共 ${this.meta.lampOil ?? 0} · 首页「灯油天赋」里学习开局加成</span></div>` : ''}
      ${this.ui.newAch?.length ? `<div class="ach-new"><b>解锁成就</b>${this.ui.newAch.map((a) => `<span>★ ${esc(a.name)}</span>`).join('')}</div>` : ''}
      <div class="over-board">${gridHTML(g.s.board, g.unlocked)}</div>
      ${ph.won && this.ui.lastChampion ? `<p class="muted small">这套阵容已存为冠军阵容，之后的冒险会在最后一座擂台遇到它。</p><button class="btn" data-act="champ-share">分享 / 上传这套阵容</button>` : ''}
      ${g.s.custom ? `<div class="ai-over"><p class="small">告诉 DeepSeek 这个挑战（${esc(g.s.custom.title)}）怎么样，下次生成会参考：</p><div class="sv-btns"><button class="btn sm" data-act="ai-fb" data-v="「${esc(g.s.custom.title)}」${ph.won ? '通关了' : `打到第 ${g.s.trophies + 1} 座擂台失败`}，太难了">太难了</button><button class="btn sm" data-act="ai-fb" data-v="「${esc(g.s.custom.title)}」${ph.won ? '通关了' : '没通关'}，难度刚好">刚好</button><button class="btn sm" data-act="ai-fb" data-v="「${esc(g.s.custom.title)}」${ph.won ? '轻松通关' : '没通关'}，太简单了">太简单了</button></div><button class="btn" data-act="ai-studio">回 AI 工坊再来一个</button></div>` : ''}
      <button class="btn pri big" data-act="to-title">再来一局</button>
      </div>
    </div>`;
    // 通关演出：灯一盏盏亮起，光点往上飘，旁白读一句
    if (ph.won && !g.s.vs) {
      const show = this.root.querySelector('.lamp-show') as HTMLElement | null;
      if (show) {
        const layer = new ParticleLayer(show, 1);
        this.wx = layer;
        show.querySelectorAll('i').forEach((lamp, i) => setTimeout(() => {
          const r = show.getBoundingClientRect(), b = lamp.getBoundingClientRect();
          layer.rise(b.left - r.left + b.width / 2, b.top - r.top, 12);
        }, 400 + i * 380));
        setTimeout(() => audio.say([voiceKey('narrator', '荒原上，灯一盏接一盏地亮了。你合上棋匣，伙伴们在里面安静地发着光。')]), 600);
        setTimeout(() => show.classList.add('done'), 6200);
      }
    }
  }

  // ───────── 拖动 ─────────
  /** 奖励页：拖动俘获的伙伴卡 */
  private capDrag: { id: string; startX: number; startY: number; pointerId: number; started: boolean; ghost?: HTMLElement; /** 商店：拖动购买第几件 */ shop?: number; /** 竖滑滚动商店货架时记录的基准 */ scroll?: number } | null = null;

  private onPointerDown(e: PointerEvent) {
    if (!this.game || this.game.s.phase.kind === 'battle' || this.game.s.phase.kind === 'over') return;
    const card = (e.target as HTMLElement).closest('.game .mcard[data-cap]') as HTMLElement | null;
    if (card && e.button <= 0 && !(e.target as HTMLElement).closest('button.btn')) {
      this.capDrag = { id: card.dataset.cap!, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, started: false };
      return;
    }
    const sc = (e.target as HTMLElement).closest('.game .shop .mcard[data-shop]') as HTMLElement | null;
    if (sc && e.button <= 0) {
      const ph = this.game.s.phase;
      const it = ph.kind === 'shop' ? ph.items[Number(sc.dataset.shop)] : undefined;
      if (it) this.capDrag = { id: it.id, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, started: false, shop: Number(sc.dataset.shop) };
      return;
    }
    this.hideQuickTip();
    const tile = (e.target as HTMLElement).closest('.game .tile') as HTMLElement | null;
    if (!tile || e.button > 0) return;
    const uid = Number(tile.dataset.uid);
    const f = this.game.findUnit(uid);
    if (!f) return;
    const def = partnerDef(f.unit.defId);
    const { w, h } = defSpan(def);
    const cell = (tile.closest('#benchgrid, #myboard')?.querySelector('.cell') ?? this.root.querySelector('#myboard .cell')) as HTMLElement;
    const cr = cell.getBoundingClientRect();
    const tr = tile.getBoundingClientRect();
    const gap = 4 * uiK();
    const grabC = Math.max(0, Math.min(w - 1, Math.floor((e.clientX - tr.left) / (cr.width + gap))));
    const grabR = Math.max(0, Math.min(h - 1, Math.floor((e.clientY - tr.top) / (cr.height + gap))));
    const dd: DragState = { uid, startX: e.clientX, startY: e.clientY, started: false, w, h, cellW: cr.width, cellH: cr.height, pointerId: e.pointerId, grabR, grabC };
    this.drag = dd;
    // 长按：显示简要说明（不用点进详情）
    dd.tipTimer = window.setTimeout(() => {
      if (this.drag === dd && !dd.started) {
        dd.tip = true;
        this.showQuickTip(f.unit, tile);
      }
    }, 420);
  }

  private showQuickTip(u: Unit, anchor: HTMLElement) {
    this.hideQuickTip();
    const def = partnerDef(u.defId);
    const d = describe(def, u.star);
    const q = u.qual;
    const tip = document.createElement('div');
    tip.className = 'quick-tip';
    if (q !== undefined) tip.style.setProperty('--qc', QUALITY_COLOR[q]);
    const es = enchantsOf(u);
    tip.innerHTML = `<b>${esc(def.name)}</b> ${u.star > 1 && q === undefined ? ['', '普通', '精良', '史诗'][u.star] : ''}${q !== undefined ? ` <span style="color:${QUALITY_COLOR[q]}">${QUALITY_NAME[q]}</span>` : ''}${(u.lv ?? 1) > 1 ? ` Lv${u.lv}` : ''}
      <div class="qt-sub">${RACE_INFO[def.race].name} · ${d.cd !== undefined ? `冷却 ${d.cd}s` : '触发 / 被动'}</div>
      <ul>${d.lines.map((l) => `<li>${richText(l)}</li>`).join('')}${(u.affixes ?? []).map((a) => `<li style="color:#d8ccff">${esc(AFFIX_CFG[a.k].fmt(a.v))}</li>`).join('')}${es.map((e) => `<li>${ENCHANT_BASE[e.k].icon} ${esc(enchantName(e.k, e.lv))}</li>`).join('')}</ul>
      <div class="qt-sub">松手关闭 · 点一下看完整详情</div>`;
    document.body.appendChild(tip);
    // 松手事件丢了（切后台、系统手势）也不会一直挂着：再点一下屏幕或 6 秒后自动消失
    const kill = () => { tip.remove(); document.removeEventListener('pointerdown', kill, true); };
    setTimeout(() => document.addEventListener('pointerdown', kill, true), 50);
    setTimeout(kill, 6000);
    window.addEventListener('blur', kill, { once: true });
    const r = anchor.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    const x = Math.max(6, Math.min(innerWidth - tr.width - 6, r.left + r.width / 2 - tr.width / 2));
    const y = r.top - tr.height - 8 > 6 ? r.top - tr.height - 8 : Math.min(innerHeight - tr.height - 6, r.bottom + 8);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  private hideQuickTip() {
    document.querySelectorAll('.quick-tip').forEach((x) => x.remove());
  }

  private onPointerMove(e: PointerEvent) {
    const cd = this.capDrag;
    if (cd && e.pointerId === cd.pointerId) {
      if (!cd.started) {
        // 商店超过两排时：在卡上往上 / 竖着滑是滚动货架，不算拖动购买（购买是往下拖到阵上）
        if (cd.shop !== undefined && cd.scroll === undefined) {
          const grid = this.root.querySelector('.game .shop .mcards.plain') as HTMLElement | null;
          const dy = e.clientY - cd.startY, dx = e.clientX - cd.startX;
          if (grid && grid.scrollHeight > grid.clientHeight + 4 && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx) * 1.3 && dy < 0) cd.scroll = grid.scrollTop + cd.startY;
        }
        if (cd.scroll !== undefined) {
          const grid = this.root.querySelector('.game .shop .mcards.plain') as HTMLElement | null;
          if (grid) grid.scrollTop = cd.scroll - e.clientY;
          e.preventDefault();
          return;
        }
        if (Math.hypot(e.clientX - cd.startX, e.clientY - cd.startY) < 10) return;
        cd.started = true;
        const art = this.root.querySelector(cd.shop !== undefined ? `.mcard[data-shop="${cd.shop}"] .mc-art` : `.mcard[data-cap="${cd.id}"] .mc-art`) as HTMLElement | null;
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost cap-ghost';
        ghost.innerHTML = art ? art.innerHTML : '';
        document.body.appendChild(ghost);
        cd.ghost = ghost;
        this.root.querySelector('.game')?.classList.add('dragging');
        this.sfx('pickup');
      }
      e.preventDefault();
      cd.ghost!.style.transform = `translate(${e.clientX - 36}px, ${e.clientY - 36}px)`;
      this.root.querySelectorAll('.drop-ok,.drop-bad,.drop-hot').forEach((n) => n.classList.remove('drop-ok', 'drop-bad', 'drop-hot'));
      const t = this.dropTarget(e.clientX, e.clientY);
      if (cd.shop !== undefined) {
        const over = this.shopDropOk(e.clientX, e.clientY);
        this.root.querySelector('.game')?.classList.toggle('buy-hot', over);
        if (!over || t?.kind !== 'cell' || t.where !== 'board') return;
        const it = (this.game!.s.phase as { items: { type: string }[] }).items[cd.shop];
        if (it?.type !== 'partner') return;
      } else if (t?.kind === 'sell') this.root.querySelector('.sell-zone')?.classList.add('drop-hot');
      else if (t?.kind === 'bench') this.root.querySelector('.bench-btn:not(.bag-btn)')?.classList.add('drop-hot');
      else if (t?.kind === 'cell' && t.where === 'board') {
        const g = this.game!;
        const ok = canPlace(g.s.board, g.unlocked, cd.id, t.r, t.c, []);
        for (const [r, c] of cellsAt(partnerDef(cd.id), t.r, t.c)) this.root.querySelector(`#myboard .cell[data-r="${r}"][data-c="${c}"]`)?.classList.add(ok ? 'drop-ok' : 'drop-bad');
      }
      return;
    }
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (!d.started) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 8) return;
      if (this.game!.s.pendingEnchant || this.ui.mode === 'train') return;
      d.started = true;
      const src = this.root.querySelector(`.game .tile[data-uid="${d.uid}"]`) as HTMLElement;
      const ghost = src.cloneNode(true) as HTMLElement;
      ghost.classList.add('drag-ghost');
      // 拖动的影子放在 body 上（不受缩放影响），按缩放倍数还原卡牌原样
      const k = uiK();
      ghost.style.width = (d.w * d.cellW) / k + (d.w - 1) * 4 + 'px';
      ghost.style.height = (d.h * d.cellH) / k + (d.h - 1) * 4 + 'px';
      ghost.style.transformOrigin = '0 0';
      ghost.style.gridArea = 'auto';
      document.body.appendChild(ghost);
      d.ghost = ghost;
      src.classList.add('drag-src');
      this.root.querySelector('.game')?.classList.add('dragging');
      this.sfx('pickup');
    }
    e.preventDefault();
    const gk = uiK(), gg = 4 * gk;
    d.ghost!.style.transform = `translate(${e.clientX - d.cellW / 2 - d.grabC * (d.cellW + gg)}px, ${e.clientY - d.cellH / 2 - d.grabR * (d.cellH + gg)}px) scale(${gk})`;
    this.highlightDrop(e.clientX, e.clientY);
  }

  /** 商店拖动购买：松手在商店面板外面（阵上 / 仓库 / 主角区）就算买 */
  private shopDropOk(x: number, y: number) {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    return !!el && !!el.closest('.game') && !el.closest('.shop');
  }

  private dropTarget(x: number, y: number): { kind: 'cell'; r: number; c: number; where: 'board' | 'bench' } | { kind: 'bench' } | { kind: 'sell' } | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!el) return null;
    if (el.closest('.sell-zone')) return { kind: 'sell' };
    if (el.closest('.bench-btn')) return { kind: 'bench' };
    const grid = el.closest('#myboard, #benchgrid') as HTMLElement | null;
    if (grid) {
      const where = grid.id === 'benchgrid' ? 'bench' : 'board';
      // 用坐标计算格子（指针可能落在其他棋子上）
      const first = grid.querySelector('.cell[data-r="0"][data-c="0"]') as HTMLElement;
      const fr = first.getBoundingClientRect();
      const gap = 4 * uiK();
      const c = Math.floor((x - fr.left) / (fr.width + gap));
      const r = Math.floor((y - fr.top) / (fr.height + gap));
      const ar = r - (this.drag?.grabR ?? 0);
      const ac = c - (this.drag?.grabC ?? 0);
      if (ar >= 0 && ar < ROWS && ac >= 0 && ac < COLS) return { kind: 'cell', r: ar, c: ac, where };
    }
    return null;
  }

  private highlightDrop(x: number, y: number) {
    const g = this.game!;
    this.root.querySelectorAll('.drop-ok,.drop-bad,.drop-hot').forEach((n) => n.classList.remove('drop-ok', 'drop-bad', 'drop-hot'));
    const t = this.dropTarget(x, y);
    if (!t) return;
    if (t.kind === 'sell') this.root.querySelector('.sell-zone')?.classList.add('drop-hot');
    else if (t.kind === 'bench') this.root.querySelector('.bench-btn')?.classList.add('drop-hot');
    else {
      const f = g.findUnit(this.drag!.uid)!;
      const ok = canPlace(g.gridOf(t.where), g.unlockedOf(t.where), f.unit.defId, t.r, t.c, [f.unit.uid]);
      const gid = t.where === 'bench' ? '#benchgrid' : '#myboard';
      for (const [r, c] of cellsAt(partnerDef(f.unit.defId), t.r, t.c)) {
        this.root.querySelector(`${gid} .cell[data-r="${r}"][data-c="${c}"]`)?.classList.add(ok ? 'drop-ok' : 'drop-bad');
      }
    }
  }

  private onPointerUp(e: PointerEvent) {
    const cd = this.capDrag;
    if (cd && e.pointerId === cd.pointerId) {
      this.capDrag = null;
      if (cd.scroll !== undefined) {
        // 刚才是在滑动货架：吞掉随后的点击，免得误开详情
        const eat = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 400);
        return;
      }
      if (!cd.started) return; // 单纯点一下：交给点击（看详情 / 按钮）
      cd.ghost?.remove();
      this.root.querySelector('.game')?.classList.remove('dragging');
      const g = this.game!;
      const t = this.dropTarget(e.clientX, e.clientY);
      this.root.querySelector('.game')?.classList.remove('buy-hot');
      if (cd.shop !== undefined) {
        if (!this.shopDropOk(e.clientX, e.clientY)) return;
        const before = g.s.nextUid;
        const fake = document.createElement('i');
        fake.dataset.i = String(cd.shop);
        this.act('buy', fake);
        const u = g.allUnits().find((x) => x.uid === before);
        if (u && t?.kind === 'cell' && g.unlockedOf(t.where).has(cellKey(t.r, t.c))) { g.moveUnit(u.uid, t.r, t.c, t.where); this.save(); this.render(); }
        return;
      }
      if (t?.kind === 'sell') {
        const gold = g.sellCapture(cd.id);
        if (gold) { this.sfx('coin'); this.toast(`卖掉了，+${gold} 金`); }
      } else if (t?.kind === 'bench' || t?.kind === 'cell') {
        const before = g.s.nextUid;
        let ok = false;
        this.track(() => (ok = g.takeCapture(cd.id)));
        if (!ok) this.toast('阵上和仓库都放不下了', true);
        else {
          const u = g.allUnits().find((x) => x.uid === before);
          if (u && t.kind === 'bench' && g.findUnit(u.uid)?.where === 'board') g.toBench(u.uid);
          else if (u && t.kind === 'cell') {
            if (g.unlockedOf(t.where).has(cellKey(t.r, t.c))) g.moveUnit(u.uid, t.r, t.c, t.where);
          }
          this.sfx('place');
        }
      }
      this.save();
      this.render();
      return;
    }
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    clearTimeout(d.tipTimer);
    if (d.tip) this.hideQuickTip();
    if (!d.started) {
      this.drag = null;
      if (!d.tip) this.tapUnit(d.uid);
      return;
    }
    const g = this.game!;
    const t = this.dropTarget(e.clientX, e.clientY);
    this.endDrag();
    if (!t) return this.render();
    if (t.kind === 'sell') {
      this.track(() => g.sell(d.uid));
      this.toast('已出售');
    } else if (t.kind === 'bench') {
      const f = g.findUnit(d.uid);
      if (f?.where === 'board') {
        if (g.toBench(d.uid)) {
          this.sfx('place');
          this.toast('已收进仓库');
        } else this.toast('仓库放不下了', true);
      }
    } else {
      if (!g.unlockedOf(t.where).has(cellKey(t.r, t.c))) this.toast('这个格子还没解锁，升级后开放', true);
      else if (g.moveUnit(d.uid, t.r, t.c, t.where)) this.sfx('place');
      else this.toast('放不下：需要足够的已解锁空格', true);
    }
    this.save();
    this.render();
  }

  private endDrag() {
    // 长按说明：拖动被系统打断（滚动、系统菜单）时也要收起，计时器也要停掉
    clearTimeout(this.drag?.tipTimer);
    this.hideQuickTip();
    this.drag?.ghost?.remove();
    this.drag = null;
    this.root.querySelector('.game')?.classList.remove('dragging');
    this.root.querySelectorAll('.drag-src').forEach((n) => n.classList.remove('drag-src'));
  }

  // ───────── 点击 ─────────
  private onClick(e: Event) {
    const target = e.target as HTMLElement;
    const actEl = target.closest('[data-act]') as HTMLElement | null;
    if (actEl) {
      this.sfx('click');
      this.act(actEl.dataset.act!, actEl);
      // 商店卡片：详情弹窗里加「购买」按钮（卡片上没有按钮）
      const sc = actEl.closest('.shop .mcard[data-shop]') as HTMLElement | null;
      const mc = sc && this.root.querySelector('.modal .modal-card');
      if (sc && mc && this.game?.s.phase.kind === 'shop') {
        const i = Number(sc.dataset.shop);
        const it = this.game.s.phase.items[i];
        const p = this.game.priceOf(it);
        const html = `<button class="btn pri wide big shop-buy-modal" data-act="buy-close" data-i="${i}"${this.game.s.gold < p ? ' disabled' : ''}>购买 · ${p} 金</button>`;
        const close = mc.querySelector(':scope > [data-act="close-modal"]');
        if (close) close.insertAdjacentHTML('beforebegin', html);
        else mc.insertAdjacentHTML('beforeend', html);
      }
      return;
    }
    if (target.classList.contains('modal')) this.closeModal();
    if (this.pz && target.closest('.puzzle-screen')) return this.pzTap(target);
    const prepFoe = target.closest('#prepfoe .tile') as HTMLElement | null;
    if (prepFoe) return void this.modal(detailHTML(prepFoe.dataset.def!, Number(prepFoe.className.match(/\bs(\d)\b/)?.[1] ?? 1) as Star));
    const cell = target.closest('#myboard .cell.lock') as HTMLElement | null;
    if (cell && this.game) {
      if (this.game.s.pendingUnlocks > 0 && this.game.unlockCell(Number(cell.dataset.r), Number(cell.dataset.c))) {
        this.sfx('levelup');
        this.toast('格子已解锁');
        this.save();
        this.render();
      } else this.toast('这个格子还锁着，升级后可以选择解锁', true);
    }
  }

  private tapUnit(uid: number) {
    const g = this.game!;
    if (g.s.pendingEnchant) {
      const r = g.applyEnchant(uid);
      if (r === 'ok') {
        this.sfx('buy');
        const e = enchantsOf(g.findUnit(uid)!.unit).slice(-1)[0];
        this.toast(e ? `附魔成功：${enchantDesc(e.k, e.lv, e.q)}` : '附魔成功！');
        this.save();
      } else if (r === 'full') return this.askEnchantReplace(uid);
      else this.toast('被动型伙伴不能附魔', true);
      return this.render();
    }
    if (this.ui.mode === 'item' && g.s.items?.[this.ui.itemIdx ?? -1] === 'inherit') {
      // 传承卷轴：先点给出培养的伙伴，再点接收的伙伴
      if (this.ui.inheritFrom === undefined) {
        const f = g.findUnit(uid)!.unit;
        if ((f.lv ?? 1) <= 1 && !(f.xp ?? 0) && !f.perm) return this.toast('这个伙伴还没有可以传承的等级或成长', true);
        this.ui.inheritFrom = uid;
        this.toast(`已选 ${partnerDef(f.defId).name}（Lv${f.lv ?? 1}），再点接收的伙伴`);
        return this.render();
      }
      if (this.ui.inheritFrom === uid) return this.toast('请点另一个伙伴', true);
      const msg = g.useItem(this.ui.itemIdx ?? -1, this.ui.inheritFrom, uid);
      this.ui.mode = 'normal';
      this.ui.inheritFrom = undefined;
      if (msg) { this.sfx('merge'); this.toast(msg); this.save(); } else this.toast('传承失败', true);
      return this.render();
    }
    if (this.ui.mode === 'item') {
      const msg = g.useItem(this.ui.itemIdx ?? -1, uid);
      this.ui.mode = 'normal';
      if (msg) {
        this.sfx('levelup');
        this.toast(msg);
        this.save();
      } else this.toast('这个伙伴不能用', true);
      return this.render();
    }
    if (this.ui.mode === 'train') {
      let ok = false;
      this.track(() => (ok = g.trainUpgrade(uid)));
      if (ok) {
        this.ui.mode = 'normal';
        this.sfx('merge');
        this.toast(g.isTower ? '训练完成，品质提升！' : '训练完成，提升为精良！');
        this.save();
      } else this.toast(g.isTower ? '训练最多升到史诗，传说要靠两张同名史诗合成' : '只能选择普通品质的伙伴', true);
      return this.render();
    }
    this.sfx('click');
    this.showUnitDetail(uid);
  }

  private act(act: string, el: HTMLElement): void {
    const g = this.game;
    switch (act) {
      case 'pick-mode':
        this.pushScreen();
      case 'new': {
        this.meta.setup ??= { mode: 'classic', difficulty: 'normal', races: [...ALL_RACES] };
        if (el.dataset.mode) this.meta.setup.mode = el.dataset.mode as 'classic' | 'story' | 'versus' | 'tower';
        if (el.dataset.hero) this.ui.newHero = el.dataset.hero;
        this.ui.newHero ??= HEROES[0].id;
        saveMeta(this.meta);
        return this.heroSelect();
      }
      case 'pick-hero':
        this.ui.newHero = el.dataset.hero!;
        return this.heroSelect();
      case 'hero-nav':
        return this.stepHero(Number(el.dataset.d));
      case 'lamp':
        this.ui.lightsOff = !this.ui.lightsOff;
        { const ts = this.root.querySelector('.title-screen'); ts?.classList.remove('intro'); ts?.classList.toggle('lit', !this.ui.lightsOff); }   // 开场动画的结束状态会锁住遮罩，先去掉
        this.sfx(this.ui.lightsOff ? 'click' : 'levelup');
        return;
      case 'setup': {
        const st = this.meta.setup!;
        const k = el.dataset.k!, v = el.dataset.v!;
        if (k === 'mode') st.mode = v as 'classic' | 'story' | 'versus' | 'tower';
        else if (k === 'vskind') st.vsKind = v as 'arena' | 'race' | 'rival';
        else if (k === 'vsai') st.vsAi = Number(v) as 0 | 1 | 2 | 3;
        else if (k === 'diff') st.difficulty = v as Difficulty;
        else if (k === 'champ') this.meta.championFight = v === 'on';
        else if (k === 'remix') this.meta.storyRemix = v === 'on';
        else if (k === 'book') this.meta.storyBook = Number(v);
        else if (k === 'mycards') this.meta.useCustom = v === 'on';
        else if (k === 'bless') st.blessing = v || undefined;
        else if (k === 'twstart') this.tm.startFloor = Number(v);
        else if (k === 'twcycle') this.tm.cycle = Number(v);
        else if (k === 'twmode') this.tm.weeklyMode = v === 'weekly';
        else if (k === 'rmode') {
          st.raceMode = v as 'all' | 'rand3' | 'rand4' | 'custom';
          if (v === 'custom' && st.races.length >= ALL_RACES.length) st.races = [...ALL_RACES];
        }
        else if (k === 'race') {
          if (st.races.includes(v)) { if (st.races.length <= 2) return this.toast('至少保留 2 个种族', true); st.races = st.races.filter((r) => r !== v); }
          else st.races.push(v);
        }
        saveMeta(this.meta);
        return this.heroSelect();
      }
      case 'start-run': {
        const st = this.meta.setup!;
        const newSlot: RunSlot = st.mode === 'versus' ? 'versus' : st.mode === 'story' ? ((this.meta.storyBook ?? 1) > 1 ? 'story2' : 'story') : st.mode === 'tower' ? 'tower' : 'classic';
        if (this.slotSummary(newSlot) && !gameConfirm(`${RUN_SLOT_NAME[newSlot]}已有一局没打完的存档，新开一局会覆盖它。继续吗？`)) return;
        const rm = st.raceMode ?? (st.races.length >= ALL_RACES.length ? 'all' : 'custom');
        const races: Race[] = rm === 'all' ? [...ALL_RACES]
          : rm === 'custom' ? (st.races as Race[])
          : [...ALL_RACES].sort(() => Math.random() - 0.5).slice(0, rm === 'rand3' ? 3 : 4);
        const rivalPick = st.mode === 'versus' && st.vsKind === 'rival' ? weeklyRival(this.allChampions(), championScore) : undefined;
        if (st.mode === 'versus' && st.vsKind === 'rival' && !rivalPick) return this.toast('还没有冠军阵容可以当擂主', true);
        const vsKind = (st.vsKind === 'rival' ? 'arena' : st.vsKind ?? 'arena') as 'arena' | 'race';
        const useLlm = st.mode === 'versus' && st.vsAi === 3;
        if (useLlm && !this.meta.deepseekKey) return this.act('deepseek', el);
        const versus = st.mode === 'versus' && !rivalPick ? { kind: vsKind, aiLevel: (useLlm ? 2 : Math.min(2, st.vsAi ?? 1)) as 0 | 1 | 2, llm: useLlm } : undefined;
        // 高塔远征：旧存档里的器物先收回仓库，再把要带的器物拿出来
        let tower: import('../core/run').TowerStart | undefined;
        const wkTower = st.mode === 'tower' && !versus && this.tm.weeklyMode && this.tm.summits > 0 ? weeklyTower() : undefined;
        if (wkTower) {
          const old = this.slotSummary('tower') ? this.loadSlot('tower') : null;
          if (old) this.returnTowerGear(old);
          tower = { gear: [], talents: {}, mastery: {}, startFloor: 1, cycle: 0, trial: false, weekly: { week: wkTower.week, rule: wkTower.rule, miasma: wkTower.miasma, cap: wkTower.cap, name: wkTower.name } };
          this.game = Game.newRun(wkTower.heroId, wkTower.seed, { tower, mode: 'tower', difficulty: 'hard' });
          this.meta.runs++;
          saveMeta(this.meta);
          this.ui = { mode: 'normal', toast: '', benchOpen: false };
          this.save();
          this.render();
          return this.toast(`每周塔战 · ${wkTower.name}：${wkTower.desc}`);
        }
        if (st.mode === 'tower' && !versus) {
          const tm = this.tm;
          const old = this.slotSummary('tower') ? this.loadSlot('tower') : null;
          if (old) this.returnTowerGear(old);
          const pack = tm.pack.map((id) => tm.stash.find((x) => x.id === id)).filter((x): x is Gear => !!x).slice(0, packLimit(tm));
          tm.stash = tm.stash.filter((x) => !pack.includes(x));
          tm.pack = [];
          const sf = startFloors(tm).includes(tm.startFloor ?? 1) ? tm.startFloor ?? 1 : 1;
          tower = { gear: pack, talents: { ...tm.talents }, mastery: { ...tm.mastery }, startFloor: sf, cycle: Math.min(tm.cycle ?? 0, tm.summits), trial: tm.trialDay !== todayKey() };
        }
        this.game = Game.newRun(this.ui.newHero!, undefined, { tower, noCustom: this.meta.useCustom === false, book: st.mode === 'story' ? this.meta.storyBook : undefined, remix: st.mode === 'story' && !!this.meta.storyWins && this.meta.storyRemix !== false, mode: rivalPick ? 'classic' : versus ? (vsKind === 'arena' ? 'versus' : 'classic') : st.mode, rival: rivalPick ? { id: rivalPick.champion.id, week: rivalPick.week } : undefined, difficulty: versus && vsKind === 'arena' ? 'normal' : st.difficulty, races, raceRandom: rm === 'rand3' || rm === 'rand4', versus, championFight: !!rivalPick || (!versus && st.mode === 'classic' && this.meta.championFight !== false), blessing: st.blessing && BLESSINGS.some((b) => b.id === st.blessing && (this.meta.ach ?? []).includes(b.ach)) ? st.blessing : undefined });
        // 从营地出发：用营地存档继续
        const campSnap = tower && tower.startFloor > 1 ? this.tm.camps?.[tower.startFloor - 1] : undefined;
        if (tower && campSnap) {
          this.game = new Game(JSON.parse(JSON.stringify(campSnap)));
          this.game.initTower(tower, false);
        } else if (tower && tower.startFloor > 1) {
          tower.startFloor = 1;
          this.game = Game.newRun(this.ui.newHero!, undefined, { tower, mode: 'tower', difficulty: st.difficulty, races, raceRandom: rm === 'rand3' || rm === 'rand4' });
        }
        if (!versus && !campSnap && this.meta.useTalents !== false && this.meta.talents) applyTalents(this.game, this.meta.talents);
        if (!versus && !campSnap && this.meta.boons) { const used = applyBoons(this.game, this.meta.boons); if (used.length) setTimeout(() => this.toast('灯油补给：' + used.join('、')), 900); }
        if (rm === 'rand3' || rm === 'rand4') setTimeout(() => this.toast('本局种族：' + this.game!.s.races.map((r) => RACE_INFO[r].name).join('、')), 300);
        this.meta.runs++;
        saveMeta(this.meta);
        this.ui = { mode: 'normal', toast: '', benchOpen: false };
        this.save();
        this.render();
        if (this.meta.runs === 1) { this.modal(RULES_HTML); enhanceRules(this.root); }
        return;
      }
      case 'continue': {
        const g2 = this.loadSlot(el.dataset.slot as RunSlot);
        if (!g2) return this.toast('存档读取失败', true);
        this.game = g2;
        this.ui = { mode: 'normal', toast: '', benchOpen: false, prep: g2.s.phase.kind === 'battle' };
        return this.render();
      }
      case 'tales':
        this.pushScreen();
        this.stopBattle?.();
        audio.music(null);
        void import('./tales').then(({ mountTales }) => mountTales(this.root, { onBack: () => this.title(), awakeDefault: this.meta.awake !== false, deepseekKey: this.meta.deepseekKey, onNeedKey: () => { this.title(); this.act('deepseek', document.body); } }), () => this.toast('加载失败，请检查网络后重试', true));
        return;
      case 'ai-studio':
        this.pushScreen();
        return this.openAiStudio((el.dataset.tab as 'story' | undefined) ?? 'challenge');
      case 'ai-fb': {
        remember(el.dataset.v!, 'auto');
        el.closest('.ai-over')?.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = true));
        return this.toast('已记下，下次生成挑战时 DeepSeek 会参考');
      }
      case 'talents': {
        const lv = this.meta.talents ?? {};
        const oil = this.meta.lampOil ?? 0;
        return this.modal(`<h3>灯油天赋</h3>
          <p class="muted small">每局结束都能得到灯油（经典按奖杯、故事按首领、爬塔按层数，通关额外 +10，难度越高越多），用来永久解锁开局加成。经典 / 故事 / 爬塔生效，每日 / 每周挑战和对战不生效。</p>
          <p>现有灯油 <b class="gold">${oil}</b> · <button class="btn sm ghost" data-act="talents-toggle">${this.meta.useTalents === false ? '天赋：已关闭（点击开启）' : '天赋：已开启（点击关闭）'}</button></p>
          <ul class="talent-list">${TALENTS.map((t) => {
            const n = lv[t.id] ?? 0;
            const max = n >= t.cost.length;
            const price = t.cost[n];
            return `<li class="${n ? 'on' : ''}"><span class="tl-ic">${svgIcon(UI_ICON[t.icon as keyof typeof UI_ICON] ?? UI_ICON.relic, 'bag-ic')}</span><span><b>${esc(t.name)} <small>${n}/${t.cost.length}</small></b><small>${n ? esc(t.desc(n)) : '未学'}${!max ? ` → ${esc(t.desc(n + 1))}` : ''}</small></span>${max ? '<span class="muted small">已满</span>' : `<button class="btn sm ${oil >= price ? 'pri' : ''}" data-act="talent-buy" data-id="${t.id}"${oil >= price ? '' : ' disabled'}>${price} 灯油</button>`}</li>`;
          }).join('')}</ul>
          <h4>🏮 灯油补给 <small class="muted">一次性：花灯油存下，下一局开局用掉（每种最多存 ${BOON_MAX} 份）。天赋学满后多余的灯油可以花在这里。</small></h4>
          <ul class="talent-list">${BOONS.map((b) => {
            const n = this.meta.boons?.[b.id] ?? 0;
            const full = n >= BOON_MAX;
            return `<li class="${n ? 'on' : ''}"><span class="tl-ic">${svgIcon(UI_ICON[b.icon as keyof typeof UI_ICON] ?? UI_ICON.relic, 'bag-ic')}</span><span><b>${esc(b.name)} <small>已存 ${n}/${BOON_MAX}</small></b><small>${esc(b.desc)}</small></span>${full ? '<span class="muted small">已满</span>' : `<button class="btn sm ${oil >= b.cost ? 'pri' : ''}" data-act="boon-buy" data-id="${b.id}"${oil >= b.cost ? '' : ' disabled'}>${b.cost} 灯油</button>`}</li>`;
          }).join('')}</ul>`);
      }
      case 'boon-buy': {
        const b = BOONS.find((x) => x.id === el.dataset.id);
        const m = (this.meta.boons ??= {});
        if (!b || (m[b.id] ?? 0) >= BOON_MAX || (this.meta.lampOil ?? 0) < b.cost) return;
        this.meta.lampOil = (this.meta.lampOil ?? 0) - b.cost;
        m[b.id] = (m[b.id] ?? 0) + 1;
        saveMeta(this.meta);
        this.sfx('coin');
        return this.act('talents', el);
      }
      case 'talent-buy': {
        const t = TALENTS.find((x) => x.id === el.dataset.id);
        const lv = (this.meta.talents ??= {});
        const n = lv[t?.id ?? ''] ?? 0;
        if (!t || n >= t.cost.length || (this.meta.lampOil ?? 0) < t.cost[n]) return;
        this.meta.lampOil = (this.meta.lampOil ?? 0) - t.cost[n];
        lv[t.id] = n + 1;
        saveMeta(this.meta);
        this.sfx('levelup');
        return this.act('talents', el);
      }
      case 'talents-toggle':
        this.meta.useTalents = this.meta.useTalents === false;
        saveMeta(this.meta);
        return this.act('talents', el);
      case 'weekly': {
        const w = weeklyInfo();
        const r = this.meta.weekly?.week === w.week ? this.meta.weekly : { week: w.week, trophies: 0, won: false, tries: 0 };
        const ai = this.meta.aiWeekly?.week === w.week ? this.meta.aiWeekly : undefined;
        const aiTag = w.week + '-ai';
        const aiCont = this.contOk('aiweekly', (g) => g.s.weekly === aiTag);
        return this.modal(`<h3>每周挑战 · ${w.week}</h3>
          <div class="wk-box"><h4>🌐 本周公共挑战</h4>
          <p class="muted small">这一周所有人用同一个随机种子和同一条规则，可以和朋友比成绩。</p>
          <ul class="rw-lines"><li>规则：<b>${esc(w.mod.name)}</b>——${esc(w.mod.desc)}</li><li>主角：${HERO_MAP[w.heroId].name} · 经典模式 · 普通难度</li>
          <li>本周记录：${r.won ? '已通关 🏆' : `最佳 ${r.trophies} 杯`}（尝试 ${r.tries} 次）</li></ul>
          ${this.contBtn('weekly', (g) => g.s.weekly === w.week)}
          <button class="btn ${this.contOk('weekly', (g) => g.s.weekly === w.week) ? '' : 'pri '}wide big" data-act="weekly-start">${this.contOk('weekly', (g) => g.s.weekly === w.week) ? '重新开始（放弃上面的进度）' : '开始挑战'}</button></div>
          <div class="wk-box ai"><h4>🤖 AI 本周挑战</h4>
          ${ai ? `<p><b>「${esc(ai.name)}」</b>${ai.story ? `<br><span class="muted small">${esc(ai.story)}</span>` : ''}</p>
            <ul class="rw-lines"><li>规则：${esc(fxText(ai.fx))}</li><li>主角：${HERO_MAP[ai.heroId]?.name ?? ''} · 经典模式 · 普通难度</li><li>记录：${ai.won ? '已通关 🏆' : `最佳 ${ai.trophies} 杯`}（尝试 ${ai.tries} 次）</li></ul>
            ${this.contBtn('aiweekly', (g) => g.s.weekly === aiTag)}
            <div class="row-btns"><button class="btn ${aiCont ? '' : 'pri '}" data-act="aiweekly-start">${aiCont ? '重新开始' : '开始 AI 挑战'}</button><button class="btn" data-act="aiweekly-gen">换一条规则</button></div>`
          : `<p class="muted small">用你的 DeepSeek 每周设计一条新规则（只在你这台设备上，和别人的不一样）。规则只能从游戏已有的效果里组合，数值有上限，不会做出玩不了的关卡。</p>
            ${this.meta.deepseekKey ? '<button class="btn pri wide" data-act="aiweekly-gen">生成本周 AI 挑战</button>' : '<button class="btn wide" data-act="deepseek">先设置 DeepSeek API Key</button>'}`}
          </div>`);
      }
      case 'aiweekly-gen': {
        const key = this.meta.deepseekKey;
        if (!key) return this.act('deepseek', el);
        const w = weeklyInfo();
        const avoid = this.meta.aiWeekly?.week === w.week ? this.meta.aiWeekly.name : w.mod.name;
        if (this.meta.aiWeekly?.week === w.week && this.contOk('aiweekly', (g) => g.s.weekly === w.week + '-ai') && !gameConfirm('换规则会放弃 AI 挑战里没打完的进度，继续吗？')) return;
        this.modal('<h3>AI 本周挑战</h3><p class="muted">DeepSeek 正在设计本周规则…（约 10～30 秒）</p>');
        void genAiWeekly(key, w.week, avoid).then((a) => {
          this.meta.aiWeekly = a;
          saveMeta(this.meta);
          saveRun('aiweekly', null);
          this.act('weekly', el);
        }).catch((e) => this.modal(`<h3>AI 本周挑战</h3><p class="bad">生成失败：${esc(String((e as Error)?.message ?? e))}</p><button class="btn pri wide" data-act="aiweekly-gen">再试一次</button><button class="btn wide" data-act="weekly">‹ 返回</button>`));
        return;
      }
      case 'aiweekly-start': {
        const w = weeklyInfo();
        const a = this.meta.aiWeekly;
        if (!a || a.week !== w.week) return this.act('weekly', el);
        const races = fxRaces(a.fx, a.seed, HERO_MAP[a.heroId]?.race);
        this.game = Game.newRun(a.heroId, a.seed, { mode: 'classic', difficulty: 'normal', championFight: true, races });
        this.game.s.weekly = w.week + '-ai';
        applyFx(this.game, a.fx, 'AI 本周挑战');
        a.tries++;
        this.meta.runs++;
        saveMeta(this.meta);
        this.ui = { mode: 'normal', toast: '', benchOpen: false };
        this.save();
        return this.render();
      }
      case 'weekly-start': {
        const w = weeklyInfo();
        const heroRace = HERO_MAP[w.heroId].race;
        const races = fxRaces(w.mod.fx, w.seed, heroRace);
        this.game = Game.newRun(w.heroId, w.seed, { mode: 'classic', difficulty: 'normal', championFight: true, races });
        this.game.s.weekly = w.week;
        applyFx(this.game, w.mod.fx);
        const r = this.meta.weekly?.week === w.week ? this.meta.weekly : { week: w.week, trophies: 0, won: false, tries: 0 };
        r.tries++;
        this.meta.weekly = r;
        this.meta.runs++;
        saveMeta(this.meta);
        this.ui = { mode: 'normal', toast: '', benchOpen: false };
        this.save();
        return this.render();
      }
      case 'daily': {
        const d = dailyInfo();
        const r = this.meta.daily?.date === d.date ? this.meta.daily : { date: d.date, trophies: 0, won: false, tries: 0 };
        return this.modal(`<h3>每日挑战 · ${d.date}</h3>
          <p>今天所有人都用同一个随机种子：同样的路线、商店和对手。</p>
          <ul class="rw-lines"><li>主角：${HERO_MAP[d.heroId].name}</li><li>经典模式 · 普通难度 · 全部种族 · 冠军擂台开启</li>
          <li>今日记录：${r.won ? '已通关 🏆' : `最佳 ${r.trophies} 杯`}（尝试 ${r.tries} 次）</li></ul>
          ${this.contBtn('daily', (g) => g.s.daily === d.date)}
          <button class="btn ${this.contOk('daily', (g) => g.s.daily === d.date) ? '' : 'pri '}wide big" data-act="daily-start">${this.contOk('daily', (g) => g.s.daily === d.date) ? '重新开始（放弃上面的进度）' : '开始挑战'}</button>`);
      }
      case 'puzzle':
        return this.showPuzzle();
      case 'evo': {
        if (g?.chooseEvo(Number(el.dataset.uid), el.dataset.id as EvoId)) {
          this.sfx('levelup');
          this.toast(`进化为「${EVOS[el.dataset.id as EvoId].name}」：${EVOS[el.dataset.id as EvoId].desc}`);
          this.save();
        }
        this.closeModal();
        return this.render();
      }
      case 'pz-reset':
        if (this.pz) { this.pz.board = []; this.pz.sel = undefined; this.pz.bought?.clear(); this.renderPuzzle(); }
        return;
      case 'pz-kind':
        return this.showPuzzle(el.dataset.k as 'place' | 'shop');
      case 'pz-hint': {
        const pz = this.pz;
        if (!pz) return;
        if (pz.bought) {
          const want = new Set(pz.p.solution.map((x) => x.uid));
          if ([...want].some((u) => !pz.bought!.has(u)) || pz.bought.size !== want.size) {
            pz.bought = want;
            pz.board = pz.board.filter((b) => want.has(b.uid));
            pz.sel = undefined;
            pz.hints++;
            this.toast(`提示：买这 ${want.size} 个（${[...want].map((u) => partnerDef(pz.p.pieces.find((x) => x.uid === u)!.defId).name).join('、')}）`);
            return this.renderPuzzle();
          }
        }
        const done = pz.board.filter((b) => pz.p.solution.some((x) => x.uid === b.uid && x.r === b.r && x.c === b.c)).length;
        const h = pz.p.solution.find((x) => !pz.board.some((b) => b.uid === x.uid && b.r === x.r && b.c === x.c));
        if (!h) return this.toast('现在的摆法已经和答案一样了，开战吧！');
        // 把提示的伙伴直接摆到答案位置（占了它位置的伙伴退回待放区）
        const occupied = new Set(cellsAt(partnerDef(h.defId), h.r, h.c).map(([r, c]) => cellKey(r, c)));
        pz.board = pz.board.filter((b) => b.uid !== h.uid && !cellsAt(partnerDef(b.defId), b.r, b.c).some(([r, c]) => occupied.has(cellKey(r, c))));
        pz.board.push({ ...h });
        pz.hints++;
        this.toast(`提示：${partnerDef(h.defId).name}放在这里（已对 ${done + 1} / ${pz.p.solution.length}）`);
        return this.renderPuzzle();
      }
      case 'pz-fight': {
        const pz = this.pz;
        if (!pz) return;
        if (pz.bought && !pz.bought.size) return this.toast('先在商店买伙伴', true);
        if (pz.board.length < (pz.bought ? pz.bought.size : pz.p.pieces.length)) return this.toast('还有伙伴没摆上棋盘', true);
        const pm = this.puzzleMeta();
        pm.tries++;
        saveMeta(this.meta);
        const rec = { id: Date.now(), time: Date.now(), title: `每日${pz.bought ? '采购谜' : '灯谜'} · ${pz.p.theme}`, player: puzzleLoadout(pz.p, pz.board), enemy: pz.p.enemy, playerCells: pz.p.cells, enemyLevel: 3, playerLevel: 3, seed: pz.p.seed };
        return this.playBattle(rec, false, (won) => {
          if (won && !pm.solved) {
            pm.solved = true;
            const y = new Date(pz.p.date + 'T00:00:00'); y.setDate(y.getDate() - 1);
            const yd = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
            pm.streak = pm.last === yd ? pm.streak + 1 : 1;
            pm.last = pz.p.date;
            pm.total = (pm.total ?? 0) + 1;
            pm.hints = pz.hints;
            saveMeta(this.meta);
          }
          this.renderPuzzle(won ? `🎉 解开了！${pz.hints ? `（用了 ${pz.hints} 次提示）` : ''}第 ${pm.tries} 次尝试 · 连续 ${pm.streak} 天` : '没打过，换个摆法再试试（相邻、同行、同列的伙伴会互相联动）');
        }, () => this.renderPuzzle());
      }
      case 'daily-start': {
        const d = dailyInfo();
        this.game = Game.newRun(d.heroId, d.seed, { mode: 'classic', difficulty: 'normal', championFight: true, daily: d.date });
        const r = this.meta.daily?.date === d.date ? this.meta.daily : { date: d.date, trophies: 0, won: false, tries: 0 };
        r.tries++;
        this.meta.daily = r;
        this.meta.runs++;
        saveMeta(this.meta);
        this.ui = { mode: 'normal', toast: '', benchOpen: false };
        this.save();
        return this.render();
      }
      case 'champions':
        return this.showChampions();
      case 'gallery':
        return this.showGallery();
      case 'gal-filter': {
        const k = el.dataset.k, v = el.dataset.v ?? 'all';
        if (k === 'race') this.galRace = v;
        else this.galTier = v;
        return this.showGallery();
      }
      case 'mods': {
        this.stopBattle?.();
        const inRun = !!this.game && this.game.s.phase.kind !== 'over';
        void import('./modEditor').then(({ mountModEditor }) => mountModEditor(this.root, () => (inRun ? this.render() : this.title())), () => this.toast('加载失败，请检查网络后重试', true));
        return;
      }
      case 'cardmaker': {
        this.stopBattle?.();
        const inRun2 = !!this.game && this.game.s.phase.kind !== 'over';
        void import('./cardMaker').then(({ mountCardMaker }) => mountCardMaker(this.root, () => (inRun2 ? this.render() : this.title())), () => this.toast('加载失败，请检查网络后重试', true));
        return;
      }
      case 'tuner': {
        this.stopBattle?.();
        const inRun = !!this.game && this.game.s.phase.kind !== 'over';
        void import('./tuner').then(({ mountTuner }) => mountTuner(this.root, () => (inRun ? this.render() : this.title())), () => this.toast('加载失败，请检查网络后重试', true));
        return;
      }
      case 'champ-share': {
        const c = this.allChampions().find((x) => x.id === el.dataset.id) ?? this.ui.lastChampion;
        if (c) this.showShare(c);
        return;
      }
      case 'lineup-export': {
        const code = exportLineups();
        navigator.clipboard?.writeText(code).then(() => this.toast(`已复制 ${lineupQueue().length} 条阵容的收集码，直接粘贴发给开发者`), () => this.modal(`<h3>收集码</h3><textarea rows="6" readonly>${esc(code)}</textarea>`));
        return;
      }
      case 'scout':
        return this.showScout((el.dataset.node as NodeType | undefined) || undefined);
      case 'rival-view': {
        const pick = weeklyRival(this.allChampions(), championScore);
        if (!pick) return;
        const c = pick.champion;
        const unl = new Set(c.board.flatMap((u) => cellsAt(partnerDef(u.defId), u.r, u.c).map(([r, cc]) => cellKey(r, cc))));
        return this.modal(`<div class="foe-info"><div class="fi-head">${avatarHTML(HERO_MAP[c.heroId]?.art, HERO_MAP[c.heroId]?.icon ?? '', 'fi-ava', 'hero_' + c.heroId)}<div><h2>本周擂主 · ${esc(c.name)}</h2><small>${esc(HERO_MAP[c.heroId]?.name ?? '')} Lv${c.level} · 秘宝 ${c.relics.map((id) => RELIC_MAP[id]?.name).filter(Boolean).join('、') || '无'}</small></div></div>${gridHTML(c.board, unl)}<p class="muted small">真正上场时强度会按你选的难度调整。</p></div>`);
      }
      case 'nudge-ok':
        this.nudged = this.nudgeKey;
        this.root.querySelector('.coach')?.remove();
        return;
      case 'nudge-off':
        this.meta.nudgeOff = true;
        saveMeta(this.meta);
        this.root.querySelector('.coach')?.remove();
        return this.toast('灯灵不再战前提醒（设置 → 新手提示 重新打开）');
      case 'coach-ok': {
        const id = (el.closest('.coach') as HTMLElement | null)?.dataset.id;
        if (id) { this.meta.tips = [...new Set([...(this.meta.tips ?? []), id])]; saveMeta(this.meta); }
        return this.coach();
      }
      case 'coach-off':
        this.meta.tipsOff = true;
        saveMeta(this.meta);
        this.root.querySelector('.coach')?.remove();
        return this.toast('新手提示已关闭，可以在设置里重新打开');
      case 'toggle-tips':
        this.meta.tipsOff = !this.meta.tipsOff;
        if (!this.meta.tipsOff) { this.meta.tips = []; this.meta.nudgeOff = false; }
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'lineup-url-test': {
        const slot = el.dataset.slot === '2' ? 2 : 1;
        const save = slot === 2 ? setBackupEndpoint : setLocalEndpoint;
        const name = slot === 2 ? '备用地址' : '默认地址';
        const inp = this.root.querySelector<HTMLInputElement>(slot === 2 ? '#lineup-url2' : '#lineup-url');
        const url = inp?.value.trim() ?? '';
        if (!url) { save(''); this.toast(slot === 2 ? '已清除备用地址' : '已清除本机默认地址，改用内置地址'); return this.showChampions(); }
        this.toast(`正在测试${name}…`);
        void testEndpoint(url).then((err) => {
          if (err) return this.modal(`<h3>${name}没连上</h3><p>${esc(err)}</p>`);
          save(url);
          void flushLineups();
          this.toast(`${name}连上了，已保存`);
          this.showChampions();
        });
        return;
      }
      case 'lineup-url-reset':
        resetEndpoints();
        this.toast('已恢复默认：只用内置地址');
        return this.showChampions();
      case 'lineup-clear':
        clearLineupQueue(Number(el.dataset.n ?? 0));
        return this.showChampions();
      case 'toggle-upload':
        this.meta.uploadLineups = this.meta.uploadLineups === false;
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'champ-export-all': {
        const txt = loadChampions().map((c) => `【${CONFIG.difficulty[c.difficulty as Difficulty]?.name ?? c.difficulty}】${c.name}\n${encodeChampion(c)}`).join('\n\n');
        navigator.clipboard?.writeText(txt).then(() => this.toast(`已复制 ${loadChampions().length} 个阵容码，可以一次全部发出去`), () => this.toast('复制失败，请逐个分享', true));
        return;
      }
      case 'champ-del':
        deleteChampion(el.dataset.id!);
        return this.showChampions();
      case 'champ-import': {
        const ta = this.root.querySelector('#champ-code') as HTMLTextAreaElement | null;
        const c = decodeChampion(ta?.value ?? '');
        if (!c) return this.toast('阵容码无效（或包含当前版本没有的伙伴）', true);
        c.id = 'import-' + Date.now().toString(36);
        c.builtin = false;
        saveChampion(c);
        this.toast('已导入：' + c.name);
        return this.showChampions();
      }
      case 'copy-code': {
        const ta = this.root.querySelector('#share-code') as HTMLTextAreaElement | null;
        if (!ta) return;
        ta.select();
        navigator.clipboard?.writeText(ta.value).then(() => this.toast('已复制阵容码'), () => this.toast('请长按文本框手动复制'));
        return;
      }
      case 'achievements': {
        const have = this.meta.ach ?? [];
        return this.modal(`<h3>成就 ${have.length} / ${ACHIEVEMENTS.length}</h3><p class="muted small">完成成就会解锁「开局祝福」，在选主角页面选择使用。</p><ul class="ach-list">${ACHIEVEMENTS.map((a) => { const b = blessingFor(a.id); return `<li class="${have.includes(a.id) ? 'got' : ''}"><b>${have.includes(a.id) ? '★' : '☆'} ${esc(a.name)}</b><small>${esc(a.desc)}</small>${b ? `<small class="ach-rw">奖励：祝福「${esc(b.name)}」— ${esc(b.desc)}</small>` : ''}</li>`; }).join('')}</ul>`);
      }
      case 'story-next':
        audio.stopVoice();
        this.ui.voiceScene = undefined;
        this.game!.continueStory();
        if (this.game!.s.phase.kind === 'over') return this.endRun();
        this.save();
        return this.render();
      case 'rules':
        this.modal(RULES_HTML);
        return enhanceRules(this.root);
      case 'close-modal':
        return this.closeModal();
      case 'settings':
      case 'menu':
        {
          const row = (act2: string, icon: string, label: string, sub: string, right = '<i class="set-arrow">›</i>', cls = '') =>
            `<button class="set-row${cls}" data-act="${act2}">${svgIcon(icon, 'set-ic')}<span class="set-txt"><b>${label}</b><small>${sub}</small></span>${right}</button>`;
          const sw = (on: boolean) => `<span class="sw${on ? ' on' : ''}"><i></i></span>`;
          const inRun = g && act === 'menu';
          return this.modal(`<div class="settings">
            <h3>${inRun ? '暂停' : '设置'}</h3>
            ${inRun ? `<div class="set-run">${avatarHTML(g!.hero.art, g!.hero.icon, 'set-ava', 'hero_' + g!.hero.id)}<div><b>${esc(g!.hero.name)} · Lv${g!.s.level}</b><small>${g!.isStory ? `${g!.chapter.name}` : `奖杯 ${g!.s.trophies}/${TROPHIES_TO_WIN}`} · ${CONFIG.difficulty[g!.s.difficulty].name} · 进度自动保存</small></div></div>` : ''}
            <div class="set-group"><div class="set-title">声音</div>
              ${row('music-menu', UI_ICON.music, '背景音乐', this.meta.music ? '内置音乐 · 点这里选曲' : '已关闭 · 可以边用音乐 App 听歌', `<span class="set-val">${this.meta.music ? '开' : '关'}</span><i class="set-arrow">›</i>`)}
              ${row('toggle-sfx', this.meta.sfx ? UI_ICON.speaker : UI_ICON.speakerOff, '音效', '攻击、合成、金币等声音', sw(this.meta.sfx))}
              ${row('toggle-voice', this.meta.voice !== false ? UI_ICON.speaker : UI_ICON.speakerOff, '语音', '剧情对白、主角战斗台词', sw(this.meta.voice !== false))}
              ${row('toggle-card-voice', this.meta.cardVoice !== false ? UI_ICON.speaker : UI_ICON.speakerOff, '伙伴语音', '伙伴上阵、点开卡牌时说一句（自制卡播放你录的声音）', sw(this.meta.cardVoice !== false))}
            </div>
            <div class="set-group"><div class="set-title">战斗与画面</div>
              ${row('toggle-autoskill', UI_ICON.enchant, '战斗技能自动施放', '关闭时（默认）在战斗中点主角旁的技能按钮手动施放；打开后按情况自动施放。跳过战斗时剩下的技能点会自动施放', sw(!!this.meta.autoSkill))}
              ${row('toggle-cutin', UI_ICON.flame, '史诗登场演出', '史诗 / 塔内高品质伙伴第一次出手时，放大立绘亮相（每场最多 3 次，不是暴击）', sw(this.meta.cutIn !== false))}
              ${row('toggle-glfx', UI_ICON.flame, 'GPU 战斗特效', '用显卡（WebGL）画弹道和粒子；手机上反而卡时可以关掉', sw(fxGLOn()))}
              ${row('toggle-awake', UI_ICON.flame, '屏幕常亮', '玩游戏时手机不自动熄屏', sw(this.meta.awake !== false))}
              ${deskWin() ? row('win-size', UI_ICON.expand, '窗口大小', '全屏、最大化或选一个分辨率（电脑版）') : (window as unknown as { hdqxDesktop?: unknown }).hdqxDesktop ? row('win-old', UI_ICON.expand, '全屏 / 窗口大小', document.fullscreenElement ? '现在是全屏 · 点这里退出' : '点这里全屏（F11 也可以）；选分辨率需要新版外壳') : ''}
              ${!deskWin() && !isNative() && 'requestFullscreen' in document.documentElement ? row('fullscreen', UI_ICON.expand, document.fullscreenElement ? '退出全屏' : '全屏模式', '隐藏浏览器地址栏') : ''}
            </div>
            <div class="set-group"><div class="set-title">AI 功能（DeepSeek）</div>
              ${row('deepseek', UI_ICON.duel, 'DeepSeek API Key', this.meta.deepseekKey ? '已设置 ✓ · 灯灵聊天、AI 挑战、AI 故事、大模型对手都能用' : '<b class="gold">未设置</b> · 填了才能用灯灵聊天、AI 挑战、AI 故事、大模型对手', `<span class="set-val">${this.meta.deepseekKey ? '已设置' : '去设置'}</span><i class="set-arrow">›</i>`)}
              ${inRun && !g!.s.vs ? row('advisor', UI_ICON.duel, '灯灵（DeepSeek）', this.meta.deepseekKey ? '有事找灯灵：出主意、调难度、定制卡牌、做道具、改金币生命，想怎么改都行' : '聊天需要 DeepSeek API Key；秘籍不需要') : ''}
            </div>
            <div class="set-group"><div class="set-title">游戏</div>
              ${inRun && !g!.s.vs ? row('adjust', UI_ICON.boss, '难度微调', g!.s.adjust && (g!.s.adjust.hp || g!.s.adjust.atk) ? `之后的敌人：生命 ${g!.s.adjust.hp >= 0 ? '+' : ''}${g!.s.adjust.hp}%、效果 ${g!.s.adjust.atk >= 0 ? '+' : ''}${g!.s.adjust.atk}%` : '觉得太简单 / 太难？直接调整剩下关卡的敌人，或问 DeepSeek') : ''}
              ${row('rules', UI_ICON.rules, '玩法说明', '规则、种族、附魔、模式')}
              ${row('replays', UI_ICON.replay, '战斗回放', '重看最近 10 场战斗')}
              ${row('toggle-tips', UI_ICON.book, '新手提示', '第一次遇到商店、合成、秘宝等系统时，小灯会讲一句怎么用（重新打开会从头再讲）', sw(!this.meta.tipsOff))}
              ${row('toggle-upload', UI_ICON.duel, '收集我的阵容', '把通关 / 高难度擂台的阵容（匿名）收集起来，做成更强的真实对手', sw(this.meta.uploadLineups !== false))}
            </div>
            <div class="set-group"><div class="set-title">创作工具</div>
              ${row('cardmaker', UI_ICON.tuner, '制作卡牌', '上传照片定制自己的伙伴卡，加入游戏')}
              ${row('mods', UI_ICON.book, '内容编辑器', '新增 / 修改伙伴和秘宝、换图片，导入导出模组')}
              ${row('tuner', UI_ICON.tuner, '数值调整', '改伙伴 / 经济 / 难度，跑模拟测试平衡')}
            </div>
            <div class="set-group"><div class="set-title">更新与存档</div>
              ${row('check-update', UI_ICON.update, '检查更新', `当前版本 v${APP_VERSION}`)}
              ${row('save-io', UI_ICON.treasure, '存档管理', '备份 / 恢复存档，删除回放、冠军阵容等数据')}
              ${row('credits', UI_ICON.credits, '素材致谢', '图标、音乐、美术来源')}
            </div>
            ${inRun ? `<div class="set-group danger">
              ${row('to-title', UI_ICON.home, '返回标题', '进度已自动保存，可随时继续')}
              ${row('abandon', UI_ICON.abandon, '放弃本局', '直接结束这次冒险', '<i class="set-arrow">›</i>', ' warn')}
            </div>` : ''}
          </div>`, inRun ? '继续游戏' : '关闭');
        }
      case 'ench-replace': {
        const r = g!.applyEnchant(Number(el.dataset.uid), Number(el.dataset.i));
        this.closeModal();
        if (r === 'ok') {
          this.sfx('buy');
          this.toast('附魔成功！');
          this.save();
        }
        return this.render();
      }
      case 'save-io': {
        this.save();
        const code = exportSave();
        return this.modal(`<h3>存档管理</h3>
          <p class="muted small">游戏进度自动保存在本机（手机 App 或这个浏览器里）。重装 App、换手机、换浏览器前，先备份存档；之后在这里导入即可恢复。存档大小 ${Math.round(code.length / 1024)} KB。</p>
          <h4>备份</h4>
          <div class="sv-btns"><button class="btn pri" data-act="save-download">下载存档文件</button><button class="btn" data-act="copy-code">复制存档文字</button></div>
          <textarea id="share-code" rows="3" readonly>${esc(code)}</textarea>
          <h4>恢复</h4>
          <div class="sv-btns"><button class="btn" data-act="save-file">从存档文件导入</button></div>
          <textarea id="save-in" rows="2" placeholder="或者粘贴 HDQXSAVE1: 开头的存档文字"></textarea>
          <button class="btn wide" data-act="save-import">导入文字（会覆盖当前进度）</button>
          <h4>清除数据</h4>
          <div class="sv-clear">${DATA_KINDS.map((d) => `<button class="btn sm${d.k === 'all' ? ' warn' : ''}" data-act="data-clear" data-k="${d.k}"><b>${d.name}</b><small>${d.desc}</small></button>`).join('')}</div>`);
      }
      case 'save-import': {
        const ta = this.root.querySelector('#save-in') as HTMLTextAreaElement | null;
        const n = importSave(ta?.value ?? '');
        if (!n) return this.toast('存档文字不对，请完整复制后再试', true);
        this.frozen = true;
        this.toast(`已导入 ${n} 项数据，正在重新载入…`);
        setTimeout(() => location.reload(), 800);
        return;
      }
      case 'music-menu':
        return this.showMusic();
      case 'music-set': {
        const k = el.dataset.k!, v = el.dataset.v!;
        if (k === 'mode') {
          this.meta.music = v === 'on';
          audio.setMusic(this.meta.music);
        } else {
          const p = (this.meta.musicPrefs ??= { calm: 'shuffle', battle: 'shuffle' });
          p[k as 'calm' | 'battle'] = v;
          audio.setPrefs(p);
          if (this.meta.music && v !== 'shuffle') audio.preview(v);
        }
        saveMeta(this.meta);
        return this.showMusic();
      }
      case 'music-back':
        audio.setPrefs(this.meta.musicPrefs ?? { calm: 'shuffle', battle: 'shuffle' }); // 回到当前场景的音乐
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-music':
        this.meta.music = !this.meta.music;
        audio.setMusic(this.meta.music);
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'adjust': {
        if (!g) return;
        const a = g.s.adjust ?? { hp: 0, atk: 0 };
        this.ui.adj = { hp: a.hp, atk: a.atk };
        return this.adjustModal();
      }
      case 'adj-pick': {
        const k = el.dataset.k as 'hp' | 'atk';
        this.ui.adj = { ...(this.ui.adj ?? { hp: 0, atk: 0 }), [k]: Number(el.dataset.v) };
        return this.adjustModal();
      }
      case 'adj-apply': {
        if (!g || !this.ui.adj) return;
        g.setAdjust(this.ui.adj.hp, this.ui.adj.atk, '手动调整');
        this.save();
        this.closeModal();
        return this.toast(`已调整：之后的敌人生命 ${g.s.adjust!.hp >= 0 ? '+' : ''}${g.s.adjust!.hp}%、效果 ${g.s.adjust!.atk >= 0 ? '+' : ''}${g.s.adjust!.atk}%`);
      }
      case 'adj-ai': {
        if (!g) return;
        if (!this.meta.deepseekKey) return this.act('deepseek', el);
        const wish = (this.root.querySelector('.adj-wish') as HTMLInputElement | null)?.value.trim() || '我觉得现在太简单了，请把剩下的关卡调难一点';
        const box = this.root.querySelector('.adj-ai-out') as HTMLElement | null;
        if (box) box.textContent = 'DeepSeek 思考中…';
        void askAdjust(this.meta.deepseekKey, g, wish).then(
          (r) => {
            this.ui.adj = { hp: r.hp, atk: r.atk };
            remember(`局内难度：${wish} → 敌人生命 ${r.hp}%、效果 ${r.atk}%`, 'auto');
            this.adjustModal(r.reply);
          },
          (e: Error) => { if (box) box.textContent = '出错了：' + e.message; },
        );
        return;
      }
      case 'deepseek': {
        const k = this.meta.deepseekKey ?? '';
        return this.modal(`<h3>DeepSeek API Key</h3>
          <p class="small">游戏里的 AI 功能都用 DeepSeek 大模型：<b>灯灵</b>（局内出主意、定制卡牌、调难度）、<b>AI 挑战</b>（设计关卡）、<b>AI 故事</b>（现写剧情）、对战模式的<b>大模型对手</b>。不填也能正常玩，只是这些功能用不了（灯灵的秘籍和送自制卡不需要 Key）。</p>
          <p class="muted small">需要你自己的 API Key：到 platform.deepseek.com 注册、充值后创建。Key 只保存在这台设备上，只发给 DeepSeek。每局大约花几分钱。</p>
          <input id="ds-key" class="ds-key" type="password" autocomplete="off" placeholder="sk-..." value="${esc(k)}">
          <div class="sv-btns"><button class="btn pri" data-act="deepseek-save">保存</button><button class="btn" data-act="deepseek-test">测试连接</button>${k ? '<button class="btn warn" data-act="deepseek-clear">清除</button>' : ''}</div>
          <p class="small" id="ds-msg"></p>`);
      }
      case 'deepseek-save':
      case 'deepseek-test': {
        const v = (this.root.querySelector('#ds-key') as HTMLInputElement | null)?.value.trim() ?? '';
        if (!v) return this.toast('请先填写 API Key', true);
        this.meta.deepseekKey = v;
        saveMeta(this.meta);
        if (act === 'deepseek-save') {
          this.closeModal();
          this.toast('已保存 DeepSeek API Key');
          if (this.root.querySelector('.hero-select')) this.heroSelect();
          return;
        }
        const msg = this.root.querySelector('#ds-msg');
        if (msg) msg.textContent = '正在连接 DeepSeek…';
        testKey(v).then((say) => { if (msg) msg.textContent = `连接成功，DeepSeek 说：「${say}」`; }, (e: Error) => { if (msg) msg.textContent = '连接失败：' + (e.message || '网络问题'); });
        return;
      }
      case 'deepseek-clear':
        this.meta.deepseekKey = undefined;
        saveMeta(this.meta);
        this.closeModal();
        return this.toast('已清除 API Key');
      case 'toggle-glfx':
        try { localStorage.setItem('hdqx-fx', fxGLOn() ? 'dom' : 'gl'); } catch { /* 无存储 */ }
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-autoskill':
        this.meta.autoSkill = !this.meta.autoSkill;
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-cutin':
        this.meta.cutIn = this.meta.cutIn === false;
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-awake':
        this.meta.awake = this.meta.awake === false;
        setKeepAwake(this.meta.awake);
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-card-voice':
        this.meta.cardVoice = this.meta.cardVoice === false;
        audio.cardVoiceOn = this.meta.cardVoice;
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-voice':
        this.meta.voice = this.meta.voice === false;
        audio.setVoice(this.meta.voice);
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'toggle-sfx':
        this.meta.sfx = !this.meta.sfx;
        audio.setSfx(this.meta.sfx);
        saveMeta(this.meta);
        return this.act(g && this.root.querySelector('.game') ? 'menu' : 'settings', el);
      case 'credits':
        return this.modal(CREDITS_HTML);
      case 'replays':
        return this.showReplays();
      case 'replay-del': {
        const id = el.dataset.id === 'all' ? 'all' : Number(el.dataset.id);
        if (id === 'all' && !gameConfirm('清空全部战斗回放？')) return;
        deleteReplay(id);
        this.toast(id === 'all' ? '已清空回放' : '已删除这场回放');
        return this.showReplays();
      }
      case 'save-download': {
        this.save();
        const fname = `荒灯棋匣存档-${new Date().toISOString().slice(0, 10)}.txt`;
        // 在 claude.ai 试玩页里：页面不能直接下载，要走平台的下载功能
        const cl = (window as unknown as { claude?: { use(n: string): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude;
        if (cl?.use) {
          cl.use('downloads').then((dl) => {
            if (!dl) return this.toast('这里不能下载文件，请用"复制存档"', true);
            dl.save({ filename: fname, data: new Blob([exportSave()], { type: 'text/plain' }) }).then(
              () => this.toast('已保存存档文件'),
              (e: { code?: string }) => this.toast(e?.code === 'declined' ? '已取消下载' : '下载失败，请用"复制存档"', true),
            );
          });
          return;
        }
        const blob = new Blob([exportSave()], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fname;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        return this.toast('已下载存档文件（手机 App 里如果没反应，请用上面的"复制存档"）');
      }
      case 'save-file': {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.txt,text/plain';
        inp.onchange = async () => {
          const f = inp.files?.[0];
          if (!f) return;
          const n = importSave(await f.text());
          if (!n) return this.toast('这个文件不是荒灯棋匣的存档', true);
          this.frozen = true;
          this.toast(`已导入 ${n} 项数据，正在重新载入…`);
          setTimeout(() => location.reload(), 800);
        };
        inp.click();
        return;
      }
      case 'data-clear': {
        const k = el.dataset.k as DataKind;
        const info = DATA_KINDS.find((x) => x.k === k)!;
        if (!gameConfirm(`确定清除「${info.name}」？\n${info.desc}\n清除后无法恢复，建议先下载存档备份。`)) return;
        if (k === 'all' && !gameConfirm('再确认一次：清除全部数据，游戏会恢复成刚安装的样子。')) return;
        clearData(k);
        if (k === 'replays' || k === 'champions') return this.toast(`已清除${info.name}`);
        this.frozen = true;
        this.toast(`已清除${info.name}，正在重新载入…`);
        setTimeout(() => location.reload(), 700);
        return;
      }
      case 'play-replay': {
        const r = loadReplays().find((x) => x.id === Number(el.dataset.id));
        if (!r) return;
        // 从标题页打开就回标题页，否则回到当前冒险
        const fromTitle = !!this.root.querySelector('.title-screen') || !this.game;
        return this.playBattle(r, true, () => (fromTitle ? this.title() : this.render()));
      }
      case 'win-old':
        return this.modal(`<h3>全屏 / 窗口大小</h3><button class="btn pri wide" data-act="fullscreen">${document.fullscreenElement ? '退出全屏' : '进入全屏'}</button><p class="muted small">也可以按 F11 切换全屏，或双击标题栏最大化；画面会按窗口大小自动排版。</p><p>选分辨率、默认最大化是新版电脑版「外壳」的功能。外壳是安装程序本身，联网升级只换游戏内容、换不了它，需要装一次新的安装包（pc-v2.9.0 起）。装上新外壳后，以后外壳再有更新会自动下载安装包，点一下就行。存档不会丢。</p><a class="btn wide" href="${RELEASES_URL}" target="_blank" rel="noopener">打开发布页下载</a>`);
      case 'win-size':
      case 'win-set': {
        const dw = deskWin();
        if (!dw) return;
        const done = el.dataset.v ? dw.setWindow(el.dataset.v) : dw.setWindow('');
        return void done.then((cur) => {
          const opts: [string, string][] = [['full', '全屏'], ['max', '最大化'], ['1280x720', '1280×720'], ['1366x768', '1366×768'], ['1600x900', '1600×900'], ['1920x1080', '1920×1080'], ['2560x1440', '2560×1440']];
          this.modal(`<h3>窗口大小</h3><p class="muted small">游戏画面会按窗口自动排版：宽窗口是左右两栏，窄窗口是竖屏。按 F11 也能切换全屏。</p><div class="chips">${opts.map(([v, l]) => `<button class="chip-opt${cur === v ? ' on' : ''}" data-act="win-set" data-v="${v}">${l}</button>`).join('')}</div>`);
        });
      }
      case 'fullscreen':
        this.closeModal();
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => this.toast('当前浏览器不支持全屏', true));
        return;
      case 'check-update':
        return void this.checkForUpdate(true);
      case 'do-update':
        return void this.doUpdate();
      case 'to-title':
        return this.title();
      case 'battle-go':
        this.ui.prep = false;
        return this.render();
      case 'abandon':
        if (g) {
          g.s.phase = { kind: 'over', won: false };
          this.endRun();
        }
        return;
      case 'shop-detail': {
        // 爬塔商店：详情里带上品质和词条
        const ph = g?.s.phase;
        const it = ph?.kind === 'shop' ? ph.items[Number(el.dataset.i)] : undefined;
        if (!it || it.type !== 'partner') return;
        const star = (it.star ?? 1) as Star;
        cardSay(it.id, 'open');
        return this.modal(detailHTML(it.id, star, { enchant: affixLinesHTML({ qual: it.qual, affixes: it.affixes, star }), qual: it.qual }));
      }
      case 'detail': {
        const star = Number(el.dataset.star ?? 1) as Star;
        const mo = this.root.querySelector('.modal') as HTMLElement | null;
        if (el.closest('.gallery') && this.lastModal && mo) this.modalBack = { ...this.lastModal, scroll: Math.max(mo.scrollTop, (mo.querySelector('.modal-card') as HTMLElement | null)?.scrollTop ?? 0) };
        cardSay(el.dataset.def!, 'open');
        return this.modal(detailHTML(el.dataset.def!, star));
      }
      case 'item-info': {
        const d = el.dataset;
        return this.modal(`<div class="detail"><div class="dt-hero relic"><span class="relic-art t2 big">${artOrIcon(d.img ?? '', d.icon ?? '')}</span><div class="dt-name"><h2>${esc(d.name ?? '')}</h2><div class="muted">道具</div></div></div><p class="flavor rich">${richText(d.desc ?? '')}</p></div>`);
      }
      case 'relic-info': {
        // 左右浏览：从卡片 / 秘宝栏点开时，记下同一排的秘宝（和它们的选择按钮），弹窗里可以左右滑动或点箭头切换
        if (!el.closest('.modal')) {
          const box = el.closest('.mcards, .hud-relics, .relic-row, .modal-body') ?? el.parentElement;
          const ids: string[] = [], btns: Record<string, string> = {};
          for (const x of Array.from(box?.querySelectorAll<HTMLElement>('[data-act="relic-info"][data-id]') ?? [])) {
            const xid = x.dataset.id!;
            if (!RELIC_MAP[xid] || ids.includes(xid)) continue;
            ids.push(xid);
            const b = x.closest('.mcard')?.querySelector<HTMLElement>('button.btn');
            if (b) btns[xid] = b.outerHTML;
          }
          this.relicBrowse = { ids: ids.length ? ids : [el.dataset.id!], btns };
        }
        const rb = this.relicBrowse ?? { ids: [el.dataset.id!], btns: {} };
        const r = RELIC_MAP[el.dataset.id!];
        const owned = !!g && g.s.relics.includes(r.id);
        const lv = owned ? g!.relicLevel(r.id) : 1;
        const i = Math.max(0, rb.ids.indexOf(r.id)), n = rb.ids.length;
        const nav = n > 1 ? `<div class="rb-nav"><button class="rb-arrow" data-act="relic-info" data-id="${rb.ids[(i + n - 1) % n]}" aria-label="上一个">‹</button><span>${i + 1} / ${n} · 左右滑动切换</span><button class="rb-arrow" data-act="relic-info" data-id="${rb.ids[(i + 1) % n]}" aria-label="下一个">›</button></div>` : '';
        const next = owned && lv < 3 ? `<p class="rb-next"><b>升到 Lv${lv + 1}</b>：${richText(relicDescAt(r, lv + 1))}</p>` : '';
        const all = `<p class="muted small">各级效果：Lv1 ${esc(r.desc)}；Lv2 ${esc(relicDescAt(r, 2))}；Lv3 ${esc(relicDescAt(r, 3))}</p>`;
        const out = this.modal(`<div class="detail relic-browse">${nav}<div class="dt-hero relic">${relicArt(r.id, 'big')}<div class="dt-name"><h2>${esc(r.name)}${owned ? ` <small>Lv${lv}</small>` : ''}</h2><div class="muted"><span class="rtag t${r.tier}">${RELIC_TIER_NAME[r.tier]}秘宝</span></div></div></div><p class="flavor rich">${richText(relicDescAt(r, lv))}</p>${next}${all}${rb.btns[r.id] ? `<div class="rb-act">${rb.btns[r.id]}</div>` : ''}
          <p class="muted small">秘宝可以升级：再次获得同一个秘宝，或在商店偶尔买到的「秘宝精炼」升 1 级（精炼只能升普通 / 稀有秘宝，越买越贵）。商店不卖传说秘宝。Lv2 效果 ×1.5，Lv3 效果 ×2。最多带 2 件传说秘宝、4 件稀有秘宝。${owned ? `当前 Lv${lv}${lv > 1 ? `，效果 ×${[1, 1, 1.5, 2][lv]}` : ''}。` : ''}</p></div>`);
        this.bindRelicSwipe();
        return out;
      }
      case 'bag':
        return this.showBag();
      case 'stones':
        return this.showStones();
      case 'advisor':
        return this.showAdvisor();
      case 'advisor-ask': {
        const q = el.dataset.q ?? ((this.root.querySelector('#adv-q') as HTMLTextAreaElement | null)?.value ?? '').trim();
        if (!q) return this.toast('先写点什么吧', true);
        void this.askAdvisor(q);
        return;
      }
      case 'gear-bag':
        return this.showGearBag();
      case 'gear-pick': {
        const uid = Number(el.dataset.uid);
        const bag = g!.s.gearBag ?? [];
        return this.modal(`<h3>选一件器物装备</h3><div class="gear-list">${bag.map((x) => gearCardHTML(x, `<button class="btn sm pri" data-act="gear-on" data-uid="${uid}" data-id="${x.id}">装备</button>`)).join('')}</div>`);
      }
      case 'gear-on':
        if (g!.equipGear(Number(el.dataset.uid), el.dataset.id!)) { this.save(); this.render(); this.showUnitDetail(Number(el.dataset.uid)); }
        return;
      case 'gear-off':
        if (g!.unequipGear(Number(el.dataset.uid), el.dataset.id!)) { this.save(); this.render(); this.showUnitDetail(Number(el.dataset.uid)); }
        return;
      case 'gear-salvage': {
        const bag = g!.s.gearBag ?? [];
        const i = bag.findIndex((x) => x.id === el.dataset.id);
        if (i < 0 || !g!.s.tower) return;
        const x = bag[i];
        if (x.q >= 2 && !gameConfirm(`拆解「${gearName(x)}」？${GEAR_QUALITY_NAME[x.q]}器物拆了就没了。`)) return;
        bag.splice(i, 1);
        g!.s.tower.sand += gearSalvage(x);
        this.toast(`拆解得到 ${gearSalvage(x)} 星砂`);
        this.save();
        this.render();
        if (this.root.querySelector('.modal:not([hidden])') || el.closest('.modal')) this.showGearBag();
        return;
      }
      case 'gear-equip-to': {
        const id = el.dataset.id!;
        const units = g!.s.board;
        return this.modal(`<h3>装备给谁？</h3><div class="ev-opts">${units.map((u) => `<button class="btn ev-opt" data-act="gear-on" data-uid="${u.uid}" data-id="${id}"><b>${esc(partnerDef(u.defId).name)}</b><small>${(u.gear ?? []).length}/${g!.gearSlots(u)} 槽${(u.gear ?? []).length >= g!.gearSlots(u) ? '（会换下最早的一件）' : ''}</small></button>`).join('')}</div>`);
      }
      case 'tw-hall':
        return this.modal(hallHTML(this.tm));
      case 'hall-share': {
        const e = el.dataset.w !== undefined ? (this.tm.weeklyBoard ?? [])[Number(el.dataset.w)] : (this.tm.hall ?? [])[Number(el.dataset.i)];
        if (!e) return;
        const code = hallCode(e);
        navigator.clipboard?.writeText(code).then(() => this.toast('已复制高塔分享码'), () => this.modal(`<h3>高塔分享码</h3><textarea rows="5" style="width:100%">${esc(code)}</textarea>`));
        return;
      }
      case 'hall-import': {
        const e = decodeHall((this.root.querySelector('#hall-code') as HTMLTextAreaElement | null)?.value ?? '');
        if (!e) return this.toast('分享码不对', true);
        if (e.weekly) {
          if (e.weekly !== weeklyTower().week) return this.toast('这是别的周的塔战成绩，排行只收本周的', true);
          const who = ((this.root.querySelector('#hall-who') as HTMLInputElement | null)?.value ?? '').trim().slice(0, 12);
          const entry = { ...e, me: false, who: who || e.who || '朋友' };
          const tm = this.tm;
          tm.weeklyBoard = [...(tm.weeklyBoard ?? []).filter((x) => !(x.me === false && x.weekly === e.weekly && x.who === entry.who)), entry].slice(-40);
          saveMeta(this.meta);
          this.toast(`已把「${entry.who}」第 ${e.floor} 层加进本周排行`);
          return this.modal(hallHTML(tm));
        }
        return this.modal(`<h3>别人的高塔阵容</h3><ul class="hall-list">${`<li class="hall-row"><div><b>${e.summit ? '🏆 登顶' : `第 ${e.floor} 层`}${e.cycle ? ` · 第 ${e.cycle + 1} 轮` : ''} · ${esc(HERO_MAP[e.heroId]?.name ?? '')}</b><small>${esc(e.date)}</small></div><div class="hall-units">${e.board.map((u) => `<span class="hall-u">${esc(partnerDef(u.defId)?.name ?? u.defId)} ${['普通', '精良', '史诗', '传说'][u.qual] ?? ''} Lv${u.lv}${u.gear.length ? ` · ${esc(u.gear.join('、'))}` : ''}</span>`).join('')}</div><small>秘宝：${e.relics.map((id) => esc(RELIC_MAP[id]?.name ?? id)).join('、') || '无'}</small></li>`}</ul>`);
      }
      case 'tw-talents':
        return this.modal(towerTalentsHTML(this.tm));
      case 'tw-talent-buy': {
        const t = TOWER_TALENT_MAP[el.dataset.id!];
        const tm = this.tm;
        const lv = tm.talents[t.id] ?? 0;
        if (!t || lv >= t.cost.length || tm.sand < t.cost[lv]) return;
        tm.sand -= t.cost[lv];
        tm.talents[t.id] = lv + 1;
        saveMeta(this.meta);
        this.sfx('buy');
        this.heroSelect();
        return this.modal(towerTalentsHTML(tm));
      }
      case 'tw-stash':
        return this.modal(towerStashHTML(this.tm));
      case 'tw-pack': case 'tw-up': case 'tw-reroll': case 'tw-salvage': {
        const tm = this.tm;
        const x = tm.stash.find((y) => y.id === el.dataset.id);
        if (!x) return;
        if (act === 'tw-pack') {
          if (tm.pack.includes(x.id)) tm.pack = tm.pack.filter((y) => y !== x.id);
          else if (tm.pack.filter((id) => tm.stash.some((y) => y.id === id)).length >= packLimit(tm)) return this.toast(`最多带 ${packLimit(tm)} 件（星砂天赋「大行囊」可以加）`, true);
          else tm.pack.push(x.id);
        } else if (act === 'tw-up') {
          if (x.lv >= GEAR_MAX_LV || tm.sand < gearUpgradeCost(x)) return;
          tm.sand -= gearUpgradeCost(x);
          x.lv++;
          this.toast(`${gearName(x)}！`);
        } else if (act === 'tw-reroll') {
          if (!x.affixes.length || tm.sand < gearRerollCost(x)) return;
          tm.sand -= gearRerollCost(x);
          const rng = new GearRng(Date.now() >>> 0);
          const i = rng.int(x.affixes.length);
          const used = x.affixes.map((a) => a.k);
          const k = rng.pick(GEAR_AFFIX_KINDS.filter((kk) => !used.includes(kk) || kk === x.affixes[i].k));
          x.affixes[i] = { k, v: gearAffixValue(rng, k, Math.max(1, x.q) as 1 | 2 | 3) };
        } else {
          if (!gameConfirm(`拆解「${gearName(x)}」得到 ${gearSalvage(x)} 星砂？`)) return;
          tm.sand += gearSalvage(x);
          tm.stash = tm.stash.filter((y) => y !== x);
          tm.pack = tm.pack.filter((y) => y !== x.id);
        }
        saveMeta(this.meta);
        this.heroSelect();
        return this.modal(towerStashHTML(tm));
      }
      case 'tw-sweep': {
        const r = sweep(this.tm);
        if (!r) return;
        saveMeta(this.meta);
        this.heroSelect();
        return this.modal(`<h3>扫荡完成</h3><p>你重走了一遍已经打通的楼层：星砂 +${r.sand}，还捡到一件器物（已放进塔中仓库）：</p>${gearCardHTML(r.gear)}`);
      }
      case 'ascend': {
        const id = el.dataset.id!;
        if (g!.ascend(id)) {
          this.closeModal();
          this.save();
          this.render();
          this.toast(`${partnerDef(id).name}升华成了史诗！`);
          this.sfx('trophy');
        }
        return;
      }
      case 'treasure-shard':
        if (g!.takeTreasureShard()) { this.save(); this.render(); }
        return;
      case 'treasure-stone':
        if (g!.takeTreasureStone()) { this.save(); this.render(); }
        return;
      case 'use-item': {
        const i = Number(el.dataset.i);
        const id = g!.s.items?.[i];
        if (!id) return;
        const d = itemDef(id);
        const block = g!.itemBlock(id);
        if (block) return this.toast(block, true);
        if (d.target === 'unit') {
          this.closeModal();
          this.ui.mode = 'item';
          this.ui.itemIdx = i;
          this.toast('点一个伙伴使用');
          return this.render();
        }
        if (d.target === 'relic') {
          return this.modal(`<h3>精炼哪个秘宝？</h3><div class="ev-opts">${g!.refinable.map((r) => `<button class="btn ev-opt" data-act="refine-relic" data-i="${i}" data-id="${r}"><b>${esc(RELIC_MAP[r].name)} Lv${g!.relicLevel(r)} → Lv${g!.relicLevel(r) + 1}</b><small>${esc(relicDescAt(RELIC_MAP[r], g!.relicLevel(r)))} → ${esc(relicDescAt(RELIC_MAP[r], g!.relicLevel(r) + 1))}</small></button>`).join('')}</div>`);
        }
        const msg = g!.useItem(i);
        this.closeModal();
        if (msg) { this.sfx('levelup'); this.toast(msg); this.save(); }
        break;
      }
      case 'sell-item': {
        const gold = g!.sellItem(Number(el.dataset.i));
        if (!gold) return;
        this.sfx('coin');
        this.toast(`卖出道具 +${gold} 金`);
        this.save();
        this.render();
        return this.showBag();
      }
      case 'refine-relic': {
        const msg = g!.useItem(Number(el.dataset.i), el.dataset.id);
        this.closeModal();
        if (msg) { this.sfx('merge'); this.toast(msg); this.save(); }
        break;
      }
      case 'vs-foe': {
        const vs = g?.s.vs;
        if (!vs) return;
        const h = HERO_MAP[vs.ai.heroId];
        const foe = vs.lastFoe;
        const relics = (foe?.relicIds ?? []).map((id) => RELIC_MAP[id]?.name).filter(Boolean);
        return this.modal(`<div class="foe-info"><div class="fi-head">${avatarHTML(h.art, h.icon, 'fi-ava', 'hero_' + h.id)}<div><h2>${esc(g!.vsFoeTitle)} · ${esc(h.name)}</h2><small>灯火 ${vs.lamp[1]} / ${VS_LAMP} · Lv${vs.ai.level}</small></div></div>
          ${foe ? `<h4>上一场对决的阵容</h4>${gridHTML(foe.board, new Set(vs.ai.cells))}<p class="muted small">秘宝：${relics.length ? esc(relics.join('、')) : '无'}</p>` : '<p class="muted">还没有交过手。第一场对决之后，这里能看到对手上一场的阵容。</p>'}
          ${vs.llm && this.ui.llmLog ? `<p class="small">DeepSeek 本回合：${esc(this.ui.llmLog)}</p>` : ''}
          <p class="muted small">${vs.kind === 'arena' ? '每回合双方同时备战，看不到对手这一回合的新阵容。' : '对手按自己的路线发展，每到奖杯擂台后和你对决。'}</p></div>`);
      }
      case 'hero-info': {
        if (!g) return;
        const h = HERO_MAP[g.s.heroId];
        const full = IMAGES['hero_' + h.id + '_full'];
        const head = full
          ? `<div class="dt-full t3"><img src="${full}" alt="${h.name}全身立绘" draggable="false"><div class="dt-full-name"><h2>${h.name}</h2><div class="muted">Lv${g.s.level} · 生命 ${g.maxHp}</div></div></div>`
          : `<div class="dt-hero hero">${avatarHTML(h.art, h.icon, 'hero-big', 'hero_' + h.id)}<div class="dt-name"><h2>${h.name}</h2><div class="muted">Lv${g.s.level} · 生命 ${g.maxHp}</div></div></div>`;
        return this.modal(`<div class="detail">${head}
          <p class="flavor rich">${richText(h.desc)}</p><p class="${g.s.level >= 5 ? 'good' : 'muted'}">${richText(h.lv5)}${g.s.level >= 5 ? '（已生效）' : ''}</p>${h.skill ? `<p><b>主动技能「${esc(h.skill.name)}」</b>：${esc(h.skill.desc)}，冷却 ${h.skill.cd} 步。${esc(h.skill.lv5)}</p>` : ''}
          <p class="muted small">格子 ${g.cellCount}/15 · 秘宝栏 ${g.relicSlots} 格 · 经验 ${g.s.exp}/${expToNext(g.s.level)}</p></div>`);
      }
    }
    if (!g) return;
    switch (act) {
      case 'node': {
        this.ui.benchOpen = false;
        g.chooseNode(el.dataset.node as NodeType, loadGhosts(), this.allChampions());
        break;
      }
      case 'leave':
        if (g.s.pendingEnchant) return this.toast('先给一个伙伴附魔，或点“放弃”', true);
        this.ui.mode = 'normal';
        g.advance();
        if (g.s.phase.kind === 'over') return this.endRun();
        break;
      case 'buy': {
        let r = '';
        const asc0 = g.ascendable().length;
        this.track(() => (r = g.buy(Number(el.dataset.i))));
        if (r === 'ok' && g.needStone && g.ascendable().length > asc0) this.toast((g.s.stones ?? 0) > 0 ? '凑齐两个同名精良！点金币旁的升华石升到史诗' : '凑齐两个同名精良，拿到升华石就能升史诗');
        if (r === 'gold') this.toast('金币不足', true);
        else if (r === 'full') this.toast('仓库已满，先出售一些伙伴', true);
        else if (r === 'pending') this.toast('先把手上的附魔用掉（点一个伙伴）', true);
        else if (r === 'limit') this.toast(g.potionsLeft() <= 0 && g.s.phase.kind === 'shop' && g.s.phase.items[Number(el.dataset.i)]?.type === 'potion' ? `本局药剂已达上限（${CONFIG.difficulty[g.s.difficulty].name}难度最多 ${g.diff.potions} 瓶）` : `这次最多买 ${g.diff.enchantBuys} 个附魔（${CONFIG.difficulty[g.s.difficulty].name}难度）`, true);
        else if (r === 'ok') {
          this.sfx('buy');
          if (g.s.pendingEnchant) this.toast('点一个伙伴附魔');
        }
        break;
      }
      case 'buy-close':
        this.closeModal();
        return this.act('buy', el);
      case 'refresh':
        if (!g.refreshShop()) this.toast('金币不足', true);
        break;
      case 'capture': {
        let ok = false;
        this.track(() => (ok = g.takeCapture(el.dataset.id!)));
        if (!ok) this.toast('阵上和仓库都放不下了，先出售一些伙伴', true);
        else this.sfx('buy');
        break;
      }
      case 'capture-sell': {
        const got = g.sellCapture(el.dataset.id!);
        if (got) {
          this.sfx('coin');
          this.toast(`卖掉了，获得 ${got} 金`);
        }
        break;
      }
      case 'relic':
        if (g.takeRelic(el.dataset.id!) === 'ok') this.sfx('buy');
        break;
      case 'replace-relic':
        g.replaceRelic(Number(el.dataset.i));
        this.sfx('buy');
        break;
      case 'cancel-relic':
        g.cancelRelic();
        break;
      case 'event':
        this.track(() => g.resolveEvent(el.dataset.id!));
        break;
      case 'train-star':
        if (!g.allUnits().some((u) => u.star === 1)) return this.toast('没有普通品质的伙伴', true);
        this.ui.mode = 'train';
        break;
      case 'train-cancel':
        this.ui.inheritFrom = undefined;
        this.ui.mode = 'normal';
        break;
      case 'train-exp':
        this.track(() => g.trainExp());
        break;
      case 'train-later':
        g.leaveTraining(true);
        break;
      case 'train-skip':
        g.leaveTraining(false);
        if (g.s.phase.kind === 'over') return this.endRun();
        break;
      case 'open-store':
        this.ui.benchOpen = false;
        g.openStore();
        break;
      case 'open-workshop-bag':
        this.closeModal();
        if (g.s.phase.kind !== 'map') return this.toast('回到地图后点「工坊」使用', true);
        g.openWorkshop();
        break;
      case 'open-workshop':
        this.ui.benchOpen = false;
        g.openWorkshop();
        break;
      case 'ws-up': {
        const err = g.wsUpgrade(Number(el.dataset.uid), el.dataset.free === '1');
        if (err) return this.toast(err, true);
        this.sfx('levelup');
        this.toast('升到精良了！');
        break;
      }
      case 'ws-exp':
        if (g.wsFreeToExp()) this.toast('获得 5 点经验');
        break;
      case 'ws-ench':
        g.openWsEnchant();
        break;
      case 'ws-craft': {
        const err = g.craftLegend(el.dataset.id!);
        if (err) return this.toast(err, true);
        this.sfx('trophy');
        this.toast(`合成了传说「${partnerDef(el.dataset.id!).name}」！`);
        break;
      }
      case 'ws-trade': {
        const err = g.tradeShard(el.dataset.id!);
        if (err) return this.toast(err, true);
        this.toast(`换到 1 片「${partnerDef(el.dataset.id!).name}」碎片`);
        break;
      }
      case 'lamp-on':
        if (g.setLamp(Number(el.dataset.i))) { this.sfx('buy'); this.toast(`点亮了「${LAMP_TOOL_MAP[g.s.lamps![Number(el.dataset.i)].id].name}」`); }
        break;
      case 'lamp-up': {
        const err = g.lampUp(Number(el.dataset.i));
        if (err) return this.toast(err, true);
        this.sfx('levelup');
        break;
      }
      case 'lamp-pick': {
        const err = g.pickLamp(el.dataset.id!, el.dataset.i !== undefined ? Number(el.dataset.i) : undefined);
        if (err) return this.toast(err, true);
        this.sfx('trophy');
        this.toast(`带上了「${LAMP_TOOL_MAP[el.dataset.id!].name}」`);
        break;
      }
      case 'lamp-skip':
        g.skipLampOffer();
        break;
      case 'ws-tag':
        this.ui.wsTag = this.ui.wsTag === el.dataset.id ? undefined : el.dataset.id;
        break;
      case 'ws-summon': {
        const err = g.summon(el.dataset.tag!, el.dataset.id!);
        if (err) return this.toast(err, true);
        this.sfx('trophy');
        this.toast(`召唤出了「${partnerDef(el.dataset.id!).name}」，放在仓库里`);
        this.ui.wsTag = undefined;
        break;
      }
      case 'adv-del':
      case 'adv-clear': {
        if (this.advisorLog.game === g) {
          if (act === 'adv-clear') this.advisorLog.items = [];
          else this.advisorLog.items.splice(Number(el.dataset.i), 1);
        }
        return this.showAdvisor();
      }
      case 'lamp-mine-pick': {
        const mine = PARTNERS.filter((p) => p.id.startsWith('mod_') && !p.token && !p.retired);
        this.modal(`<h3>🃏 选一张自制卡</h3><p class="muted small">点一下，灯灵直接送到阵上（满了放仓库）。共 ${mine.length} 张。</p>
          ${mine.length > 8 ? `<input class="tn-search lamp-mine-search" type="search" placeholder="🔍 搜索卡名">` : ''}
          <div class="lamp-mine-grid">${mine.map((p) => `<button class="lamp-mine-card" data-act="lamp-mycard" data-id="${p.id}" data-n="${esc(p.name)}" title="${esc(p.name)}">${artHTML(p.id)}<span>${esc(p.name)}</span><small>${['', '普通', '稀有', '史诗'][p.tier] ?? ''}</small></button>`).join('')}</div>
          <button class="btn wide" data-act="advisor">‹ 返回灯灵</button>`);
        const inp = this.root.querySelector<HTMLInputElement>('.lamp-mine-search');
        if (inp) inp.oninput = () => this.root.querySelectorAll<HTMLElement>('.lamp-mine-card').forEach((c) => (c.hidden = !!inp.value.trim() && !(c.dataset.n ?? '').includes(inp.value.trim())));
        return;
      }
      case 'lamp-mycard': {
        const r = applyGmOp(g, { op: 'give', partner: el.dataset.id!, star: 1 });
        if (this.advisorLog.game !== g) this.advisorLog = { game: g, items: [], busy: false };
        this.advisorLog.items.push({ q: `把我的自制卡「${partnerDef(el.dataset.id!).name}」给我`, a: r.ok ? '好嘞，送到你手上啦！' : '哎呀，没送成。', results: [r] });
        if (r.ok) this.sfx('buy');
        this.render();
        return this.showAdvisor();
      }
      case 'open-skills':
        return this.showSkills();
      case 'skpick': {
        const id = el.dataset.id!;
        const err = g.pickSkill(id, el.dataset.replace);
        if (err && /已满/.test(err)) {
          const box = this.root.querySelector('.skpick');
          if (box) box.outerHTML = this.skillPickHTML(id);
          return;
        }
        if (err) return this.toast(err, true);
        this.sfx('levelup');
        this.toast(`学会了「${SKILL_MAP[id].name}」`);
        return this.render();
      }
      case 'skpick-back':
        return this.render();
      case 'skpick-refresh': {
        const err = g.refreshSkillPick();
        if (err) return this.toast(err, true);
        this.sfx('coin');
        return this.render();
      }
      case 'skpick-skip':
        g.skipSkillPick();
        return this.render();
      case 'buy-skill': {
        const err = g.buySkill(el.dataset.id!, el.dataset.replace);
        if (err && /已满/.test(err)) return this.showSkills(el.dataset.id);
        if (err) { this.toast(err, true); return this.showSkills(); }
        this.sfx('buy');
        this.toast(`学会了「${SKILL_MAP[el.dataset.id!].name}」`);
        this.render();
        return this.showSkills();
      }
      case 'open-merchant':
        this.ui.benchOpen = false;
        g.openMerchant();
        break;
      case 'drop-enchant':
        g.s.pendingEnchant = undefined;
        break;
      case 'sell': {
        const uid = Number(el.dataset.uid);
        let n = 0;
        this.track(() => (n = g.sell(uid)));
        this.toast(`出售获得 ${n} 金币`);
        break;
      }
      case 'to-bench':
        if (!g.toBench(Number(el.dataset.uid))) this.toast('仓库已满', true);
        else this.sfx('place');
        break;
      case 'skill-info': {
        if (g.skill.where === 'battle') return this.showSkills();
        const sk = g.skill;
        const block = g.skillBlock();
        const h = g.hero;
        const cdPct = g.s.skillCd > 0 ? Math.round((1 - g.s.skillCd / sk.cd) * 100) : 100;
        return this.modal(`<div class="skill-page">
          <div class="sk-head">
            <div class="sk-ring" style="--p:${cdPct}">${avatarHTML(h.art, h.icon, 'sk-ava', 'hero_' + h.id)}</div>
            <div><div class="sk-hero">${esc(h.name)} · 主动技能</div><h2 class="sk-name">${esc(sk.name)}</h2>
              <div class="sk-tags"><span>冷却 ${sk.cd} 步</span><span>${sk.where === 'shop' ? '商店里使用' : sk.where === 'map' ? '路线上使用' : '随时可用'}</span>${g.s.nextFx ? '<span class="on">已生效 · 下场战斗</span>' : g.s.skillCd > 0 ? `<span class="cd">还需 ${g.s.skillCd} 步</span>` : '<span class="on">可以使用</span>'}</div></div>
          </div>
          <div class="sk-box"><b>效果</b><p>${richText(sk.desc)}</p></div>
          <div class="sk-box ${g.s.level >= 5 ? 'lv5on' : 'lv5off'}"><b>${g.s.level >= 5 ? '★ Lv5 强化（已生效）' : `Lv5 强化（当前 Lv${g.s.level}）`}</b><p>${esc(sk.lv5.replace(/^Lv5：/, ''))}</p></div>
          <p class="muted small">每在路线上前进一步，冷却减 1。</p>
          ${block ? `<p class="sk-block">${esc(block)}</p>` : '<button class="btn pri wide big" data-act="use-skill">使用技能</button>'}
        </div>`);
      }
      case 'use-skill': {
        const msg = g.useSkill();
        this.bark('skill');
        this.closeModal();
        this.sfx('levelup');
        this.toast(msg);
        break;
      }
      case 'tower-boss': {
        if (!g?.isTower) return;
        const boss = g.towerBoss().loadout;
        const form = (lo: Loadout, title: string) => {
          const relics = lo.relicIds.map((id) => RELIC_MAP[id]).filter(Boolean);
          const affixed = lo.board.filter((u) => (u.affixes ?? []).length);
          return `<h4>${title}</h4>
            <p class="small">生命 <b>${lo.maxHp}</b> · 秘宝：${relics.length ? relics.map((r) => esc(r.name)).join('、') : '无'}</p>
            ${gridHTML(lo.board, lo.cells ? new Set(lo.cells) : new Set(lo.board.flatMap((u) => cellsAt(partnerDef(u.defId), u.r, u.c).map(([r, c]) => cellKey(r, c)))))}
            ${affixed.length ? `<div class="tb-affix">${affixed.map((u) => `<div><b>${esc(partnerDef(u.defId).name)} <small>${QUALITY_NAME[u.qual ?? 0]}</small></b> ${(u.affixes ?? []).map((a) => esc(AFFIX_CFG[a.k].fmt(a.v))).join(' · ')}</div>`).join('')}</div>` : ''}`;
        };
        const o = this.ui.odds;
        return this.modal(`<div class="foe-info"><div class="fi-head">${avatarHTML(boss.art, boss.icon, 'fi-ava', boss.img)}<div><h2>${esc(boss.name)}</h2><small>${o ? `用你现在的阵容模拟 32 场，赢 ${Math.round(o.win * 32)} 场（模拟有误差，上下差十几个百分点很正常）` : ''}</small></div></div>
          ${(boss.traits ?? []).length ? `<h4>塔主技能</h4><ul class="fi-traits">${(boss.traits ?? []).filter(isTrait).map((id) => `<li><b>${TRAITS[id].icon} ${esc(TRAITS[id].name)}</b>：${esc(TRAITS[id].desc)}</li>`).join('')}</ul>` : ''}
          ${form(boss, '第一形态')}
          ${boss.phase2 ? form(boss.phase2, '第二形态（第一管血打空后满血复活）') : ''}
          <p class="muted small">塔主在你打赢之前不会变；胜率只是参考，实际战斗的随机结果会不同。</p></div>`);
      }
      case 'forge-pick': {
        const uid = Number(el.dataset.uid);
        if (this.ui.forgeMove !== undefined && this.ui.forgeMove !== uid) {
          const msg = g.forgeMove(this.ui.forgeMove, uid);
          this.ui.forgeMove = undefined;
          if (msg) { const ok = !/不足|没有/.test(msg); this.toast(msg, !ok); if (ok) this.sfx('merge'); }
        }
        this.ui.forgeUid = uid;
        break;
      }
      case 'forge-do': {
        const uid = this.ui.forgeUid ?? g.allUnits()[0]?.uid;
        if (uid === undefined) return;
        if (el.dataset.kind === 'move') {
          this.ui.forgeMove = this.ui.forgeMove === undefined ? uid : undefined;
          if (this.ui.forgeMove !== undefined) this.toast('点上方列表里要接收词条的伙伴');
          break;
        }
        const msg = g.forge(el.dataset.kind as 'reroll' | 'reset' | 'upgrade', uid);
        if (msg) {
          const ok = !/不足|没有|已经/.test(msg);
          this.toast(msg, !ok);
          if (ok) this.sfx(msg.includes('合成') ? 'merge' : 'levelup');
          if (!g.findUnit(uid)) this.ui.forgeUid = undefined;
        }
        break;
      }
      case 'auto-place':
        if (!g.autoPlace(Number(el.dataset.uid))) this.toast('阵上没有足够的空位', true);
        else this.sfx('place');
        break;
      case 'toggle-bench':
        this.ui.benchOpen = !this.ui.benchOpen;
        break;
    }
    this.save();
    this.render();
  }

  // ───────── 联网升级 ─────────
  private pendingUpdate: UpdateInfo | null = null;

  private async checkForUpdate(manual: boolean) {
    // 电脑版：交给外壳自己的增量升级（弹窗由电脑版负责）
    const desk = (window as unknown as { hdqxDesktop?: { checkUpdate(): Promise<{ status?: string; version?: string } | undefined> } }).hdqxDesktop;
    if (desk) {
      if (!manual) return;
      // 电脑版：外壳会自动换多条线路；这里先给个提示，免得以为点了没反应
      this.modal(`<h3>检查更新</h3><p class="center">正在连接更新服务器…</p><p class="muted small center">会自动尝试 jsDelivr 各镜像、GitHub 加速和 GitHub 原站多条线路。找到新版本后会弹出窗口询问，下载进度显示在窗口标题和任务栏上。</p>`, '');
      const r = await desk.checkUpdate().catch(() => undefined);
      const st = r?.status;
      if (st === 'offline') return this.modal(`<h3>检查更新</h3><p>所有线路都连不上（当前 v${APP_VERSION}）。请检查网络，或稍后再试；也可以到发布页下载新版安装包。</p><a class="btn pri wide" href="${RELEASES_URL}" target="_blank" rel="noopener">打开发布页</a>`);
      if (st === 'error') return this.modal(`<h3>检查更新</h3><p>这次更新没成功（已经自动换过线路）。游戏照常能玩，稍后再试即可。</p>`);
      return this.closeModal();
    }
    if (!isNative()) {
      if (!manual) return;
      this.modal(`<h3>检查更新</h3><p class="center">正在查询最新版本…</p>`, '');
      const v = await latestVersion().catch(() => null);
      const dl = `<a class="btn pri wide" href="${RELEASES_URL}" target="_blank" rel="noopener">打开发布页下载网页版</a>`;
      const tip = '<p class="muted small">下载 hdqx-web-v版本号.zip，解压后双击「荒灯棋匣.html」即可。解压到原来的文件夹覆盖，存档不会丢（存档在浏览器里，换浏览器前请先在 存档管理 里下载存档文件）。</p>';
      if (!v) return this.modal(`<h3>检查更新</h3><p>当前版本 v${APP_VERSION}。暂时查不到最新版本（网络不通？）。</p>${dl}${tip}`);
      if (!isNewer(v)) return this.modal(`<h3>检查更新</h3><p>已经是最新版本 v${APP_VERSION}。</p><p class="muted small">在线试玩页面每次打开都是最新版。</p>`);
      return this.modal(`<h3>发现新版本 v${esc(v)}</h3><p>当前 v${APP_VERSION}。网页版到发布页下载新版本：</p>${dl}${tip}`);
    }
    if (manual) this.modal(`<h3>检查更新</h3><p class="center">正在连接更新服务器…</p>`, '');
    let info: UpdateInfo | null;
    try {
      info = await checkUpdate();
    } catch {
      if (manual) this.modal(`<h3>检查更新</h3><p>连接不上更新服务器，请检查网络后再试。</p><p class="muted small">当前版本 v${APP_VERSION}</p>`);
      return;
    }
    this.meta.lastCheck = Date.now();
    saveMeta(this.meta);
    if (!info) {
      if (manual) this.modal(`<h3>检查更新</h3><p>已经是最新版本 v${APP_VERSION}。</p>`);
      return;
    }
    this.pendingUpdate = info;
    const l = info.latest;
    const notes = `<ul class="upd-notes">${l.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;
    if (info.needApk) {
      this.modal(`<h3>发现新版本 v${l.version}</h3>${notes}<p>这个版本需要重新安装安装包（新增了手机功能），存档不会丢失。</p>
        <a class="btn pri wide" href="${Capacitor.getPlatform() === 'ios' ? RELEASES_URL : l.apkUrl}" target="_blank" rel="noopener">${Capacitor.getPlatform() === 'ios' ? '去发布页下载新 IPA（用 Sideloadly 覆盖安装）' : '去下载新安装包'}</a>`, '稍后');
      return;
    }
    this.modal(`<h3>发现新版本 v${l.version}</h3><p class="muted small">当前 v${APP_VERSION} · ${l.date}</p>${notes}
      <p class="upd-size">只需下载 <b>${fmtBytes(info.changedBytes)}</b>（${info.changedFiles} 个文件变化，完整包 ${fmtBytes(info.totalBytes)}）</p>
      <p class="muted small">更新后自动重启游戏，进度会保留。</p>
      <div class="upd-bar" hidden><i></i><span>0%</span></div>
      <p class="upd-status muted small"></p>
      <button class="btn pri wide" data-act="do-update">立即更新</button>
      <a class="btn ghost wide" href="${l.apkUrl ?? 'https://github.com/yan43050030/bank-flow-analyzer/releases'}" target="_blank" rel="noopener">一直更新不了？下载完整安装包</a>`, '稍后');
  }

  private updAttempt = 0;
  private updMirrors: { host: string; secs: number }[] = [];
  private updTimer = 0;

  private async doUpdate() {
    const info = this.pendingUpdate;
    if (!info) return;
    this.save();
    const bar = this.root.querySelector('.upd-bar') as HTMLElement | null;
    const btn = this.root.querySelector('[data-act="do-update"]') as HTMLButtonElement | null;
    const status = this.root.querySelector('.upd-status') as HTMLElement | null;
    const setStatus = (h: string) => status && (status.innerHTML = h);
    if (bar) bar.hidden = false;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '正在下载…';
    }
    const attempt = this.updAttempt++;
    // 第一次：测速挑最快的线路；之后每次重试换下一条
    if (!this.updMirrors.length) {
      setStatus('正在测试哪条下载线路最快…');
      this.updMirrors = await rankMirrors(info);
    }
    const m = this.updMirrors[attempt % this.updMirrors.length];
    const t0 = Date.now();
    clearInterval(this.updTimer);
    this.updTimer = window.setInterval(() => {
      const s = Math.round((Date.now() - t0) / 1000);
      setStatus(`线路 ${attempt % this.updMirrors.length + 1}/${this.updMirrors.length}（${m.host.split('.')[0]}${Number.isFinite(m.secs) ? `，测速 ${m.secs.toFixed(1)} 秒` : ''}）· 已用 ${s} 秒<br><small>进度条到 70% 后会停一会儿，这时正在下载新文件（约 ${fmtBytes(info.changedBytes)}），请保持在游戏里等待。</small>`);
      if (s >= 60 && btn) {
        btn.disabled = false;
        btn.textContent = '太慢了？换一条线路重试';
      }
    }, 1000);
    try {
      await applyUpdate(info, (pct) => {
        if (!bar) return;
        (bar.querySelector('i') as HTMLElement).style.width = pct + '%';
        (bar.querySelector('span') as HTMLElement).textContent = pct + '%';
      }, m.host, attempt);
    } catch (e) {
      clearInterval(this.updTimer);
      const why = e instanceof Error ? e.message : String(e ?? '');
      setStatus(`这条线路下载失败。${why ? `<br><small>原因：${esc(why.slice(0, 160))}</small>` : ''}`);
      if (btn) {
        btn.disabled = false;
        btn.textContent = '换一条线路重试';
      }
    }
  }

  // ───────── 伙伴图鉴：按阵容（种族）/ 稀有度筛选，自制卡单独一类 ─────────
  private galRace = 'all';
  private galTier = 'all';
  private showGallery() {
    const seen = new Set(this.meta.seen ?? []);
    const custom = (p: PartnerDef) => p.id.startsWith('mod_');
    const all = [...PARTNERS.filter((p) => !p.token), ...LEGENDS];
    const owned = (p: PartnerDef) => custom(p) || seen.has(p.id);
    const R = this.galRace, T = this.galTier;
    const list = all.filter((p) => (R === 'all' ? true : R === 'custom' ? custom(p) : R === 'legend' ? !!p.legend : !custom(p) && !p.legend && p.race === R)
      && (T === 'all' || (T === 'legend' ? !!p.legend : !p.legend && String(p.tier) === T)));
    const cnt = (f: (p: PartnerDef) => boolean) => { const l = all.filter(f); return `${l.filter(owned).length}/${l.length}`; };
    const chip = (k: string, v: string, label: string) => `<button class="chip${(k === 'race' ? R : T) === v ? ' on' : ''}" data-act="gal-filter" data-k="${k}" data-v="${v}">${label}</button>`;
    const races = (['beast', 'dragon', 'mech', 'plant', 'spirit', 'neutral'] as Race[]).map((r) => chip('race', r, `${RACE_INFO[r].name} <small>${cnt((p) => !custom(p) && !p.legend && p.race === r)}</small>`)).join('');
    const nCustom = all.filter(custom).length;
    const tiers = [['all', '全部'], ['1', RARITY_NAME[1]], ['2', RARITY_NAME[2]], ['3', RARITY_NAME[3]], ['legend', '传说']].map(([v, n]) => chip('tier', v, n)).join('');
    const item = (p: PartnerDef) => owned(p)
      ? `<button class="gal on r-${p.race} t${p.tier}${p.legend ? ' legend' : ''}${p.frame ? ' fr-' + p.frame : ''}" data-act="detail" data-def="${p.id}" data-star="${p.legend ? 3 : 1}">${artOrIcon(p.id, p.art, 'gal-art', p.icon)}<b>${esc(p.name)}</b></button>`
      : `<div class="gal off">${artOrIcon(p.id, p.art, 'gal-art', p.icon)}<b>？？？</b></div>`;
    return this.modal(`<h3>伙伴图鉴 ${all.filter(owned).length} / ${all.length}</h3><p class="muted small">拥有过的伙伴会点亮，点开能看全身立绘和完整说明。自制卡在「制作卡牌」里做，灯灵定制的是这一局的临时卡，不收进图鉴。</p>
      <div class="gal-filter"><div class="hs-row"><span>阵容</span>${chip('race', 'all', '全部')}${races}${chip('race', 'legend', `传说 <small>${cnt((p) => !!p.legend)}</small>`)}${chip('race', 'custom', `自制 <small>${nCustom}</small>`)}</div>
      <div class="hs-row"><span>稀有</span>${tiers}</div></div>
      ${list.length ? `<div class="gallery">${list.map(item).join('')}</div>` : `<p class="muted center">${R === 'custom' ? '还没有自制卡，去「设置 → 制作卡牌」做一张吧' : '这个分类里没有伙伴'}</p>`}`);
  }

  /** 高塔存档 */
  private get tm(): TowerMeta {
    this.meta.tower ??= newTowerMeta();
    return this.meta.tower;
  }

  /** 把一局里的器物（背包 + 伙伴身上）收回塔中仓库，返回件数 */
  private returnTowerGear(g: Game): number {
    if (!g.s.tower) return 0;
    const all = g.allGear();
    for (const x of all) if (!this.tm.stash.some((y) => y.id === x.id)) this.tm.stash.push(x);
    g.s.gearBag = [];
    for (const u of g.allUnits()) u.gear = [];
    return all.length;
  }

  private endRun() {
    const g = this.game!;
    const won = g.s.phase.kind === 'over' && g.s.phase.won;
    if (won) { this.meta.wins++; if (g.isStory) { this.meta.storyWins = (this.meta.storyWins ?? 0) + 1; if (!g.s.story?.length) { const bk = String(g.s.book ?? 1); this.meta.bookWins = { ...this.meta.bookWins, [bk]: (this.meta.bookWins?.[bk] ?? 0) + 1 }; } } }
    if (g.isTower) this.meta.towerBest = Math.max(this.meta.towerBest ?? 0, g.floor);
    this.ui.towerGain = undefined;
    if (g.isTower && g.s.tower) {
      const tw = g.s.tower;
      const tm = this.tm;
      const hallBoard = g.s.board.map((u) => ({ defId: u.defId, qual: u.qual ?? 0, lv: u.lv ?? 1, gear: (u.gear ?? []).map((x) => gearName(x)) }));
      const gear = this.returnTowerGear(g);
      tm.sand += tw.sand;
      for (const [id, xp] of Object.entries(tw.mastery)) tm.mastery[id] = Math.max(tm.mastery[id] ?? 0, xp);
      tm.camp = Math.max(tm.camp, tw.camp ?? 0);
      for (const [f, snap] of Object.entries(tw.campSnaps ?? {})) (tm.camps ??= {})[Number(f)] = snap;
      if (tw.summit) tm.summits = Math.max(tm.summits, tw.cycle + 1);
      // 名人堂：登顶或打到 30 层以上，记下最后的阵容（装备的器物按伙伴记）
      const reached = tw.summit ? 60 : g.floor - 1;
      const wk = tw.weekly;
      if (wk) {
        // 每周塔战：记本周战绩和排行（打到哪层都记）
        const floor = won ? wk.cap : reached;
        const rec = tm.weeklyRec?.week === wk.week ? tm.weeklyRec : { week: wk.week, best: 0, cleared: false, tries: 0 };
        rec.tries++;
        rec.best = Math.max(rec.best, floor);
        rec.cleared ||= won;
        tm.weeklyRec = rec;
        const d = new Date();
        const mine = (tm.weeklyBoard ?? []).find((e) => e.me && e.weekly === wk.week);
        if (!mine || mine.floor < floor) {
          tm.weeklyBoard = [...(tm.weeklyBoard ?? []).filter((e) => !(e.me && e.weekly === wk.week)),
            { date: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, heroId: g.hero.id, difficulty: g.s.difficulty, floor, cycle: 0, summit: false, board: hallBoard, relics: [...g.s.relics], weekly: wk.week, me: true, gm: !!g.s.gm || undefined }]
            .slice(-40);
        }
      } else if (tw.summit || reached >= 30) {
        const d = new Date();
        tm.hall = [...(tm.hall ?? []), { date: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, heroId: g.hero.id, difficulty: g.s.difficulty, floor: reached, cycle: tw.cycle, summit: !!tw.summit,
          board: hallBoard, relics: [...g.s.relics], gm: !!g.s.gm || undefined }]
          .sort((a, b) => Number(b.summit) - Number(a.summit) || b.cycle - a.cycle || b.floor - a.floor).slice(0, 20);
      }
      if (tw.trialDone) tm.trialDay = todayKey();
      this.ui.towerGain = { sand: tw.sand, gear, found: tw.found, camp: tw.camp, summit: !!tw.summit };
    }
    this.ui.lastChampion = undefined;
    if (won && g.s.board.length && !g.isVersus && !g.isTower) {
      this.ui.lastChampion = g.championSnapshot();
      saveChampion(this.ui.lastChampion);
      if (!g.s.custom && !g.s.gm) queueLineup({ kind: 'champion', code: encodeChampion(this.ui.lastChampion), difficulty: g.s.difficulty, mode: g.isStory ? 'story' : 'classic' }, this.meta.uploadLineups !== false);
    }
    if (g.s.rival) {
      const r = this.meta.rival?.week === g.s.rival.week && this.meta.rival.id === g.s.rival.id ? this.meta.rival : { week: g.s.rival.week, id: g.s.rival.id, tries: 0, beat: false };
      r.tries++;
      r.beat ||= won;
      this.meta.rival = r;
    }
    if (g.s.weekly && this.meta.weekly?.week === g.s.weekly) {
      this.meta.weekly.trophies = Math.max(this.meta.weekly.trophies, g.s.trophies);
      this.meta.weekly.won ||= won;
    }
    if (g.s.weekly && this.meta.aiWeekly && this.meta.aiWeekly.week + '-ai' === g.s.weekly) {
      this.meta.aiWeekly.trophies = Math.max(this.meta.aiWeekly.trophies, g.s.trophies);
      this.meta.aiWeekly.won ||= won;
    }
    // 灯油：对战不给
    this.ui.oilGain = g.isVersus ? 0 : lampOilFor(g, won);
    this.meta.lampOil = (this.meta.lampOil ?? 0) + this.ui.oilGain;
    if (g.s.daily && this.meta.daily?.date === g.s.daily) {
      this.meta.daily.trophies = Math.max(this.meta.daily.trophies, g.s.trophies);
      this.meta.daily.won ||= won;
    }
    const fresh = g.isVersus ? [] : checkAchievements({ g, won }, this.meta.ach ?? []);
    this.meta.ach = [...(this.meta.ach ?? []), ...fresh.map((a) => a.id)];
    this.ui.newAch = fresh;
    this.meta.bestTrophies = Math.max(this.meta.bestTrophies, g.s.trophies);
    saveMeta(this.meta);
    this.sfx(won ? 'trophy' : 'lose');
    this.save();
    this.render();
  }
}

export type { Placed };

/** 秘宝契合标签：秘宝强化的打法是否是你阵上的主力打法（三选一时一眼看出该拿哪个） */
const STYLE_NAME: Record<string, string> = { attack: '攻击', burn: '燃烧', poison: '剧毒', regen: '护甲恢复', tempo: '节奏控制' };
function relicStyles(id: string): string[] {
  const r = RELIC_MAP[id];
  if (!r) return [];
  const keys = Object.keys(r.effect ?? {}).join(' ').toLowerCase();
  const out = new Set<string>();
  if (/burn|fire|ember/.test(keys)) out.add('burn');
  if (/poison|venom|toxic/.test(keys)) out.add('poison');
  if (/attack|crit|grievous|dmg|damage|pierce/.test(keys)) out.add('attack');
  if (/heal|regen|shield|armor|hp|thorn/.test(keys)) out.add('regen');
  if (/haste|freeze|slow|cd|ctrl|tempo/.test(keys)) out.add('tempo');
  return [...out];
}
function relicFitHTML(id: string, board: { defId: string }[]): string {
  const cnt: Record<string, number> = {};
  for (const u of board) for (const st of partnerDef(u.defId)?.styles ?? []) if (STYLE_NAME[st]) cnt[st] = (cnt[st] ?? 0) + 1;
  const main = Object.entries(cnt).filter(([, n]) => n >= Math.max(2, board.length * 0.25)).map(([k]) => k);
  const rs = relicStyles(id);
  const hit = rs.filter((x) => main.includes(x));
  if (hit.length) return `<span class="fit-tag yes">✔ 契合：${hit.map((x) => STYLE_NAME[x]).join('、')}</span>`;
  if (!rs.length) return '<span class="fit-tag any">通用</span>';
  return `<span class="fit-tag no">偏${rs.map((x) => STYLE_NAME[x]).join('、')}</span>`;
}
