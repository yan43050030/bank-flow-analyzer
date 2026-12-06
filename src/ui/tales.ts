// 助眠故事：图片缓慢推拉 + 慢速朗读 + 合成背景音 + 定时关闭
import { gameConfirm } from './dialog';
import { TALES } from '../data/tales';
import DURATIONS from '../data/tales/durations.json';
import { paraKey, paras, type AmbientMix, type Tale } from '../data/tales/types';
import { IMAGES } from '../data/images';
import { AMBIENT_KINDS, AMBIENT_NAMES, Ambient } from './ambient';
import { esc } from './components';
import { setKeepAwake } from './lifecycle';
import { askDeepseekChat } from './deepseek';
import { PARTNER_MAP } from '../data/partners';

// ───────── AI 现写的睡前故事（DeepSeek 写文字，手机自带朗读） ─────────
const AI_KEY = 'hdqx-ai-tales';
function loadAiTales(): Tale[] {
  try {
    return (JSON.parse(localStorage.getItem(AI_KEY) || '[]') as Tale[]).filter((t) => t && Array.isArray(t.scenes));
  } catch {
    return [];
  }
}
function saveAiTales(list: Tale[]) {
  try {
    localStorage.setItem(AI_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    /* 存不了就算了 */
  }
}
/** 给 AI 选的插画：章节背景、奇遇、伙伴 / 首领 / 主角全身像 */
function artChoices(): { key: string; name: string }[] {
  const out: { key: string; name: string }[] = [];
  for (const k of Object.keys(IMAGES)) {
    if (/^bg_(ch\d|map|title|event|shop)\d?$/.test(k)) out.push({ key: k, name: '场景' });
    else if (k.startsWith('event_')) out.push({ key: k, name: '奇遇插画' });
    else if (k.endsWith('_full')) {
      const id = k.replace(/_full$/, '');
      const name = PARTNER_MAP[id]?.name ?? (id.startsWith('boss_') ? '首领' : id.startsWith('hero_') ? '主角' : '');
      if (name) out.push({ key: k, name });
    }
  }
  return out;
}
const AI_TALE_PROMPT = (arts: { key: string; name: string }[]) => `你是《荒灯棋匣》的睡前故事作者。荒灯世界：荒原上曾经到处是灯，点灯人照看它们；有迷雾森林（灰鬃狼王）、熔岩峡谷（炎母赤焰）、齿轮废都（机械总督）、枯萎花园（腐根女王）、星陨高塔（熄灯者）；伙伴有野兽、龙族、机械、植物、灵族。
写一篇助眠故事：节奏极慢，语气温柔，多写声音、温度、光线、呼吸这类安静的感官细节，没有紧张冲突，结尾引导听众放松入睡、说晚安。用口语短句，适合朗读，不要用括号、表情符号、英文。
只返回 JSON：{"title":"4~8 字","sub":"一句简介","ambient":{"rain":0~1,"wind":0~1,"fire":0~1,"night":0~1,"stream":0~1},"scenes":[{"img":"插画 key","text":"这一幕的段落，每段一行，用\n分隔"}]}
插画 key 只能从这里选（key=内容）：${arts.map((a) => `${a.key}=${a.name}`).join('，')}`;

const DUR = DURATIONS as Record<string, number>;
const GAP = 2.2; // 段与段之间的停顿（秒）
const SCENE_GAP = 2.5; // 换图时额外的停顿

type Item = { key: string; text: string; scene: number; img: string; ambient?: AmbientMix; dur: number; start: number };
type TimerMode = 'off' | 'end' | 'end30' | '15' | '30' | '60';
const TIMER_NAMES: Record<TimerMode, string> = { end: '故事结束', end30: '故事结束后 30 分钟', '15': '15 分钟', '30': '30 分钟', '60': '60 分钟', off: '不关闭' };

interface Prefs { mix: Record<string, AmbientMix>; voice: number; timer: TimerMode; subs: boolean; pos: Record<string, number>; /** 总音量（上下滑调整，人声和背景音一起） */ master?: number }
const PREF_KEY = 'hdqx-tales';
function loadPrefs(): Prefs {
  const d: Prefs = { mix: {}, voice: 0.9, timer: 'end', subs: true, pos: {} };
  try {
    return { ...d, ...(JSON.parse(localStorage.getItem(PREF_KEY) || '{}') as Partial<Prefs>) };
  } catch {
    return d;
  }
}
function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {
    /* 存不了就算了 */
  }
}

function timeline(t: Tale): Item[] {
  const out: Item[] = [];
  let at = 0;
  t.scenes.forEach((s, si) => {
    paras(s).forEach((text, pi) => {
      const key = paraKey(t, text);
      const dur = DUR[key] ?? text.length / (t.engine === 'device' ? 3.2 : 3.5);
      if (pi === 0 && si > 0) at += SCENE_GAP;
      out.push({ key, text, scene: si, img: s.img, ambient: pi === 0 ? s.ambient : undefined, dur, start: at });
      at += dur + GAP;
    });
  });
  return out;
}
const totalOf = (it: Item[]) => (it.length ? it[it.length - 1].start + it[it.length - 1].dur : 0);
/** 所有段落都有配音才显示 */
const ready = (t: Tale) => t.engine === 'device' || t.scenes.every((s) => paras(s).every((p) => DUR[paraKey(t, p)] !== undefined));
const imgUrl = (k: string) => new URL(IMAGES[k] ?? IMAGES.bg_title ?? '', location.href).href;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export interface TalesOpts {
  onBack: () => void;
  /** 退出时恢复设置里的屏幕常亮 */
  awakeDefault: boolean;
  deepseekKey?: string;
  onNeedKey?: () => void;
}

export function mountTales(root: HTMLElement, opts: TalesOpts) {
  const prefs = loadPrefs();
  let amb: Ambient | null = null;
  let player: Player | null = null;

  let ai = loadAiTales();
  let busy = false;
  const card = (t: Tale, del = false) => {
    const it = timeline(t);
    const pos = prefs.pos[t.id];
    return `<div class="tl-card-wrap"><button class="tl-card" data-t="open" data-id="${t.id}" style="--cover:url('${imgUrl(t.cover)}')">
      <span class="tl-cover"></span>
      <span class="tl-info"><b>${esc(t.title)}</b><small>${esc(t.sub)}</small>
      <em>约 ${Math.round(totalOf(it) / 60)} 分钟${t.engine === 'cosy' ? ' · <i class="tl-hq">精品配音</i>' : t.engine === 'device' ? ' · 手机朗读' : ''}${pos ? ` · 上次听到 ${Math.round((pos / it.length) * 100)}%` : ''}</em></span>
    </button>${del ? `<button class="tl-del" data-t="ai-del" data-id="${t.id}" aria-label="删除">✕</button>` : ''}</div>`;
  };
  const list = () => {
    player?.destroy();
    player = null;
    root.innerHTML = `<div class="tales-page">
      <div class="tl-top"><button class="btn ghost sm" data-t="back">‹ 返回</button><b>睡前故事</b><span></span></div>
      <p class="tl-intro">荒灯世界的背景故事。慢慢地讲，配着雨声、风声和篝火声，适合睡前听。可以定时关闭。</p>
      <div class="tl-list">${TALES.filter((t) => ready(t)).map((t) => card(t)).join('')}</div>
      <h3 class="tl-h">AI 写的故事</h3>
      <div class="tl-ai">
        <textarea class="tl-wish" rows="2" placeholder="想听什么？例如：守灯人和小狐狸在雪夜里守着一盏灯（可以留空）"></textarea>
        <div class="tl-row"><select class="tl-len"><option value="8">约 8 分钟</option><option value="15" selected>约 15 分钟</option><option value="25">约 25 分钟</option></select>
        <button class="btn pri" data-t="ai-new"${busy ? ' disabled' : ''}>${busy ? 'DeepSeek 正在写…' : '让 DeepSeek 写一篇'}</button></div>
        <small class="muted">需要在设置里填 DeepSeek API Key。用手机自带的朗读声音播放（没有精品配音），图片从游戏插画里挑。</small>
      </div>
      <div class="tl-list">${ai.map((t) => card(t, true)).join('') || '<p class="muted small">还没有。</p>'}</div>
    </div>`;
  };
  const writeTale = async () => {
    if (!opts.deepseekKey) return opts.onNeedKey?.();
    const wish = (root.querySelector('.tl-wish') as HTMLTextAreaElement | null)?.value.trim() ?? '';
    const mins = Number((root.querySelector('.tl-len') as HTMLSelectElement | null)?.value ?? 15);
    busy = true;
    list();
    try {
      const arts = artChoices();
      const txt = await askDeepseekChat(opts.deepseekKey, [
        { role: 'system', content: AI_TALE_PROMPT(arts) },
        { role: 'user', content: `${wish ? '题材：' + wish + '。' : '题材你来定，和荒灯世界有关。'}长度：约 ${mins * 190} 个汉字，分成 ${Math.max(6, Math.round(mins * 0.9))} 幕左右。` },
      ], 180000, 8000);
      const j = JSON.parse(txt) as Partial<Tale>;
      const keys = new Set(arts.map((a) => a.key));
      const scenes = (j.scenes ?? []).filter((s) => s && typeof s.text === 'string' && s.text.trim()).map((s) => ({ img: keys.has(s.img) ? s.img : 'bg_title', text: String(s.text).replace(/\\n/g, '\n') }));
      if (!scenes.length) throw new Error('没写出内容');
      const amb: AmbientMix = {};
      for (const k of AMBIENT_KINDS) { const v = Number((j.ambient as AmbientMix | undefined)?.[k] ?? 0); if (v > 0) amb[k] = Math.min(1, v); }
      const t: Tale = { id: 'ai-' + Date.now().toString(36), title: String(j.title ?? '无名的故事').slice(0, 16), sub: String(j.sub ?? '').slice(0, 40), engine: 'device', voice: '', rate: '', ambient: Object.keys(amb).length ? amb : { wind: 0.3, night: 0.3 }, cover: scenes[0].img, scenes };
      ai = [t, ...ai];
      saveAiTales(ai);
    } catch (err) {
      alert('写故事失败：' + (err instanceof Error ? err.message : String(err)));
    } finally {
      busy = false;
      list();
    }
  };

  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
    if (!el) return;
    const a = el.dataset.t;
    if (a === 'back') {
      player?.destroy();
      amb?.close();
      amb = null;
      setKeepAwake(opts.awakeDefault);
      root.onclick = null;
      opts.onBack();
    } else if (a === 'ai-new') {
      if (!busy) void writeTale();
    } else if (a === 'ai-del') {
      if (!gameConfirm('删除这篇 AI 故事？')) return;
      ai = ai.filter((x) => x.id !== el.dataset.id);
      saveAiTales(ai);
      list();
    } else if (a === 'open') {
      const t = TALES.find((x) => x.id === el.dataset.id) ?? ai.find((x) => x.id === el.dataset.id);
      if (!t) return;
      if (!amb) amb = new Ambient();
      amb.resume();
      player = new Player(root, t, amb, prefs, list);
    } else player?.act(a ?? '', el, e);
  };
  list();
}

class Player {
  private items: Item[];
  private idx: number;
  private audio = new Audio();
  private playing = false;
  private gapTimer = 0;
  private tick = 0;
  private hideTimer = 0;
  private layer = 0;
  private curImg = '';
  private sleepAt = 0; // 定时关闭的时间点（毫秒），0 = 没有
  private ended = false;
  private fading = false;
  private sheet: '' | 'mix' | 'timer' = '';

  constructor(private root: HTMLElement, private t: Tale, private amb: Ambient, private prefs: Prefs, private back: () => void) {
    this.items = timeline(t);
    this.idx = Math.min(prefs.pos[t.id] ?? 0, this.items.length - 1);
    if (this.idx >= this.items.length - 2) this.idx = 0;
    this.audio.volume = this.voiceVol;
    this.audio.onended = () => this.afterPara();
    this.audio.onerror = () => this.afterPara();
    this.render();
    this.amb.master(this.masterVol, 0.5);
    this.amb.mix(this.mixFor(), 3);
    this.showImage(this.items[this.idx].img, true);
    this.setTimer(prefs.timer);
    this.play();
    this.tick = window.setInterval(() => this.update(), 500);
  }

  private get masterVol() {
    return this.prefs.master ?? 1;
  }
  private get voiceVol() {
    return Math.min(1, this.prefs.voice * this.masterVol);
  }

  /** 这篇故事当前用的背景音：用户调过的优先，否则用故事自带的 */
  private mixFor(): AmbientMix {
    return this.prefs.mix[this.t.id] ?? this.t.ambient;
  }

  private render() {
    this.root.innerHTML = `<div class="tale-player">
      <div class="tl-img a"></div><div class="tl-img b"></div><div class="tl-shade"></div>
      <div class="tl-sub${this.prefs.subs ? '' : ' off'}"><p></p></div>
      <div class="tl-ui">
        <div class="tl-bar"><button class="btn ghost sm" data-t="list">‹ 故事</button><b>${esc(this.t.title)}</b><button class="btn ghost sm" data-t="dark">黑屏</button></div>
        <div class="tl-ctrl">
          <div class="tl-prog"><i></i><b class="tl-knob"></b></div>
          <div class="tl-time"><span class="cur">0:00</span><span class="tl-sleep"></span><span>${mmss(totalOf(this.items))}</span></div>
          <div class="tl-btns">
            <button class="tl-b" data-t="mix" aria-label="背景音">🌧</button>
            <button class="tl-b" data-t="prev" aria-label="上一段">⏮</button>
            <button class="tl-b big" data-t="toggle" aria-label="播放 / 暂停">⏸</button>
            <button class="tl-b" data-t="next" aria-label="下一段">⏭</button>
            <button class="tl-b" data-t="timer" aria-label="定时关闭">⏾</button>
          </div>
        </div>
      </div>
      <div class="tl-hud"></div>
      <div class="tl-sheet"></div>
      <div class="tl-dark" data-t="undark"><span>轻点屏幕恢复</span></div>
    </div>`;
    const p = this.root.querySelector<HTMLElement>('.tale-player')!;
    p.addEventListener('pointerdown', () => this.poke(), { passive: true });
    this.bindGestures(p);
    p.querySelector<HTMLElement>('.tl-sheet')!.addEventListener('input', (e) => this.onInput(e));
    this.poke();
  }

  /** 当前播放到的总时间（秒） */
  private nowTime(): number {
    const it = this.items[this.idx];
    if (!it) return 0;
    const played = this.t.engine === 'device' ? (this.playing ? (Date.now() - this.speakStart) / 1000 : 0) : this.audio.currentTime || 0;
    return it.start + Math.min(played, it.dur);
  }

  /** 跳到任意时间点（会落在某一段里，段内也能定位） */
  private seekTo(time: number) {
    const total = totalOf(this.items);
    time = Math.max(0, Math.min(total - 0.5, time));
    let i = 0;
    while (i < this.items.length - 1 && this.items[i + 1].start <= time) i++;
    this.jump(i, Math.max(0, time - this.items[i].start));
  }

  /** 设置总音量（人声 + 背景音） */
  private setMaster(v: number) {
    this.prefs.master = Math.max(0, Math.min(1, v));
    this.audio.volume = this.voiceVol;
    if (!this.fading) this.amb.master(this.masterVol, 0.1);
    savePrefs(this.prefs);
  }

  private hud(text: string) {
    const h = this.q<HTMLElement>('.tl-hud');
    if (!h) return;
    h.textContent = text;
    h.classList.toggle('on', !!text);
  }

  /** 手势：拖进度条；画面上左右滑调进度、上下滑调音量 */
  private bindGestures(p: HTMLElement) {
    let g: { mode: '' | 'bar' | 'seek' | 'vol'; x: number; y: number; t0: number; v0: number; target: number } | null = null;
    const total = () => totalOf(this.items);
    const barTime = (x: number) => {
      const r = this.q<HTMLElement>('.tl-prog')!.getBoundingClientRect();
      return Math.max(0, Math.min(1, (x - r.left) / r.width)) * total();
    };
    const showBar = (t: number) => {
      const bar = this.q<HTMLElement>('.tl-prog i');
      if (bar) { bar.style.width = `${(t / total()) * 100}%`; bar.parentElement!.style.setProperty('--p', bar.style.width); }
      const cur = this.q('.tl-time .cur');
      if (cur) cur.textContent = mmss(t);
    };
    p.addEventListener('pointerdown', (e) => {
      const el = e.target as HTMLElement;
      if (el.closest('.tl-dark.on, .tl-sheet.open, button, input, select')) return;
      const onBar = !!el.closest('.tl-prog');
      g = { mode: onBar ? 'bar' : '', x: e.clientX, y: e.clientY, t0: this.nowTime(), v0: this.masterVol, target: 0 };
      if (onBar) {
        g.target = barTime(e.clientX);
        showBar(g.target);
        this.dragging = true;
        p.setPointerCapture?.(e.pointerId);
      }
    });
    p.addEventListener('pointermove', (e) => {
      if (!g) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.mode) {
        if (Math.hypot(dx, dy) < 14) return;
        g.mode = Math.abs(dx) > Math.abs(dy) ? 'seek' : 'vol';
        this.dragging = g.mode === 'seek';
        p.setPointerCapture?.(e.pointerId);
      }
      const r = p.getBoundingClientRect();
      if (g.mode === 'bar') {
        g.target = barTime(e.clientX);
        showBar(g.target);
        this.hud(`${mmss(g.target)} / ${mmss(total())}`);
      } else if (g.mode === 'seek') {
        // 整屏宽度 = 故事总长的 15%（1~5 分钟）
        const span = Math.max(60, Math.min(300, total() * 0.15));
        g.target = Math.max(0, Math.min(total(), g.t0 + (dx / r.width) * span));
        const d = Math.round(g.target - g.t0);
        showBar(g.target);
        this.hud(`${d >= 0 ? '⏩ +' : '⏪ -'}${mmss(Math.abs(d))}　${mmss(g.target)}`);
      } else {
        const v = Math.max(0, Math.min(1, g.v0 - dy / (r.height * 0.6)));
        this.setMaster(v);
        this.hud(`${v === 0 ? '🔇' : v < 0.5 ? '🔉' : '🔊'} ${Math.round(v * 100)}%`);
      }
    });
    const end = () => {
      if (!g) return;
      if (g.mode === 'bar' || g.mode === 'seek') this.seekTo(g.target);
      if (g.mode) setTimeout(() => this.hud(''), g.mode === 'vol' ? 700 : 300);
      this.dragging = false;
      g = null;
    };
    p.addEventListener('pointerup', end);
    p.addEventListener('pointercancel', end);
  }

  private dragging = false;

  private q<T extends HTMLElement>(s: string) {
    return this.root.querySelector<T>(s);
  }

  /** 有操作时显示控制栏，6 秒后自动隐藏 */
  private poke() {
    const p = this.q('.tale-player');
    p?.classList.add('ui-on');
    clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => !this.sheet && p?.classList.remove('ui-on'), 6000);
  }

  private showImage(img: string, instant = false) {
    if (img === this.curImg) return;
    this.curImg = img;
    this.layer ^= 1;
    const on = this.q<HTMLElement>(this.layer ? '.tl-img.b' : '.tl-img.a');
    const off = this.q<HTMLElement>(this.layer ? '.tl-img.a' : '.tl-img.b');
    if (!on || !off) return;
    on.style.backgroundImage = `url('${imgUrl(img)}')`;
    // 每张图随机一个推拉方向
    on.style.setProperty('--ox', `${20 + Math.random() * 60}%`);
    on.style.setProperty('--oy', `${20 + Math.random() * 60}%`);
    on.classList.remove('kb');
    void on.offsetWidth;
    on.classList.add('kb');
    on.style.transition = instant ? 'none' : '';
    on.classList.add('show');
    off.classList.remove('show');
  }

  private play() {
    const it = this.items[this.idx];
    if (!it) return this.finish();
    this.playing = true;
    this.ended = false;
    this.showImage(it.img);
    if (it.ambient && !this.prefs.mix[this.t.id]) this.amb.mix(it.ambient, 6);
    const sub = this.q<HTMLElement>('.tl-sub p');
    if (sub) {
      sub.classList.remove('in');
      sub.textContent = it.text;
      void sub.offsetWidth;
      sub.classList.add('in');
    }
    if (this.t.engine === 'device') {
      this.speak(it.text);
    } else {
    this.audio.src = `tales/${it.key}.mp3`;
    this.audio.play().catch(() => {
      // 没有配音文件（或浏览器拦截）：按估计时长显示字幕
      clearTimeout(this.gapTimer);
      this.gapTimer = window.setTimeout(() => this.afterPara(), it.dur * 1000);
    });
    }
    this.prefs.pos[this.t.id] = this.idx;
    savePrefs(this.prefs);
    this.syncBtn();
  }

  /** 手机 / 浏览器自带朗读（AI 故事）；没有中文声音时按估计时长只显示字幕 */
  private speakStart = 0;
  private speak(text: string) {
    const ss = window.speechSynthesis;
    const it = this.items[this.idx];
    this.speakStart = Date.now();
    if (!ss) { this.gapTimer = window.setTimeout(() => this.afterPara(), it.dur * 1000); return; }
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.82;
    u.pitch = 0.95;
    u.volume = this.voiceVol;
    const zh = ss.getVoices().filter((v) => /^zh/i.test(v.lang));
    u.voice = zh.find((v) => /CN|Mandarin|普通话/i.test(v.lang + v.name)) ?? zh[0] ?? null;
    const idx = this.idx;
    // 没有中文声音的设备会瞬间"读完"：太快结束时按估计时长等一等，字幕才看得完
    const done = () => {
      if (this.idx !== idx || !this.playing) return;
      const el = Date.now() - this.speakStart;
      if (el < it.dur * 300) this.gapTimer = window.setTimeout(() => this.afterPara(), it.dur * 1000 - el);
      else this.afterPara();
    };
    u.onend = done;
    u.onerror = done;
    ss.speak(u);
  }

  private afterPara() {
    if (!this.playing) return;
    clearTimeout(this.gapTimer);
    const next = this.items[this.idx + 1];
    if (!next) return this.finish();
    const gap = next.scene !== this.items[this.idx].scene ? GAP + SCENE_GAP : GAP;
    this.gapTimer = window.setTimeout(() => {
      this.idx++;
      this.play();
    }, gap * 1000);
  }

  private finish() {
    this.playing = false;
    this.ended = true;
    this.prefs.pos[this.t.id] = 0;
    savePrefs(this.prefs);
    this.q('.tl-sub p')?.classList.remove('in');
    this.syncBtn();
    // 故事讲完：按定时设置处理背景音
    if (this.prefs.timer === 'end') this.sleepAt = Date.now() + 1000;
    else if (this.prefs.timer === 'end30') this.sleepAt = Date.now() + 30 * 60_000;
  }

  private pause() {
    this.playing = false;
    clearTimeout(this.gapTimer);
    this.audio.pause();
    if (this.t.engine === 'device') window.speechSynthesis?.cancel();
    this.syncBtn();
  }

  private resume() {
    if (this.fading) {
      this.fading = false;
      this.amb.master(this.masterVol, 1);
      this.audio.volume = this.voiceVol;
      this.setTimer(this.prefs.timer);
    }
    this.amb.resume();
    if (this.ended) {
      this.idx = 0;
      return this.play();
    }
    this.playing = true;
    if (this.t.engine !== 'device' && this.audio.src && !this.audio.ended && this.audio.currentTime > 0) this.audio.play().catch(() => this.afterPara());
    else this.play(); // 自带朗读不能续读，从本段开头重读
    this.syncBtn();
  }

  private jump(i: number, offset = 0) {
    clearTimeout(this.gapTimer);
    this.audio.pause();
    if (this.t.engine === 'device') window.speechSynthesis?.cancel();
    this.idx = Math.max(0, Math.min(this.items.length - 1, i));
    this.play();
    // 段内定位（自带朗读不支持，从段首读）
    if (offset > 0.3 && this.t.engine !== 'device') {
      const a = this.audio;
      const go = () => { try { a.currentTime = Math.min(offset, (a.duration || offset) - 0.1); } catch { /* 忽略 */ } };
      if (a.readyState >= 1) go();
      else a.addEventListener('loadedmetadata', go, { once: true });
    }
  }

  private syncBtn() {
    const b = this.q('[data-t="toggle"]');
    if (b) b.textContent = this.playing ? '⏸' : '▶';
    setKeepAwake(this.playing || !this.ended);
  }

  private setTimer(m: TimerMode) {
    this.prefs.timer = m;
    savePrefs(this.prefs);
    const min = Number(m);
    this.sleepAt = min ? Date.now() + min * 60_000 : 0;
  }

  /** 每半秒：进度条、定时关闭 */
  private update() {
    if (this.dragging) return;
    const now = this.nowTime();
    const total = totalOf(this.items);
    const bar = this.q<HTMLElement>('.tl-prog i');
    if (bar) { bar.style.width = `${(this.ended ? 1 : now / total) * 100}%`; bar.parentElement!.style.setProperty('--p', bar.style.width); }
    const cur = this.q('.tl-time .cur');
    if (cur) cur.textContent = mmss(this.ended ? total : now);
    const sl = this.q('.tl-sleep');
    if (sl) sl.textContent = this.sleepAt ? `⏾ ${mmss(Math.max(0, (this.sleepAt - Date.now()) / 1000))}` : this.prefs.timer === 'end' || this.prefs.timer === 'end30' ? `⏾ ${TIMER_NAMES[this.prefs.timer]}` : '';
    if (this.sleepAt && Date.now() >= this.sleepAt && !this.fading) this.sleepFade();
  }

  /** 定时到了：一分钟内慢慢变小，然后停下 */
  private sleepFade() {
    this.fading = true;
    this.sleepAt = 0;
    this.amb.master(0, 60);
    const v0 = this.audio.volume;
    const t0 = Date.now();
    const step = window.setInterval(() => {
      if (!this.fading) return clearInterval(step);
      const k = Math.max(0, 1 - (Date.now() - t0) / 60_000);
      this.audio.volume = v0 * k;
      if (k <= 0) {
        clearInterval(step);
        this.pause();
        this.amb.mix({}, 0.1);
        setKeepAwake(false);
      }
    }, 500);
  }

  private openSheet(kind: '' | 'mix' | 'timer') {
    this.sheet = this.sheet === kind ? '' : kind;
    const el = this.q<HTMLElement>('.tl-sheet');
    if (!el) return;
    el.classList.toggle('open', !!this.sheet);
    if (this.sheet === 'mix') {
      const m = this.mixFor();
      el.innerHTML = `<b>背景音</b>
        ${AMBIENT_KINDS.map((k) => `<label class="tl-sl"><span>${AMBIENT_NAMES[k]}</span><input type="range" min="0" max="100" value="${Math.round((m[k] ?? 0) * 100)}" data-mix="${k}"></label>`).join('')}
        <label class="tl-sl"><span>人声</span><input type="range" min="0" max="100" value="${Math.round(this.prefs.voice * 100)}" data-voice="1"></label>
        <div class="tl-row"><button class="btn sm ghost" data-t="subs">${this.prefs.subs ? '隐藏字幕' : '显示字幕'}</button><button class="btn sm ghost" data-t="mixreset">恢复默认</button><button class="btn sm" data-t="close">完成</button></div>`;
    } else if (this.sheet === 'timer') {
      el.innerHTML = `<b>定时关闭</b><div class="tl-opts">${(Object.keys(TIMER_NAMES) as TimerMode[]).map((k) => `<button class="btn sm${this.prefs.timer === k ? '' : ' ghost'}" data-t="settimer" data-v="${k}">${TIMER_NAMES[k]}</button>`).join('')}</div>
        <small>时间到后，声音会在一分钟内慢慢变小。"故事结束"会在讲完后停下背景音。</small>`;
    }
    this.poke();
  }

  private onInput(e: Event) {
    const el = e.target as HTMLInputElement;
    const v = Number(el.value) / 100;
    if (el.dataset.voice) {
      this.prefs.voice = v;
      this.audio.volume = this.voiceVol;
    } else if (el.dataset.mix) {
      const m = { ...this.mixFor(), [el.dataset.mix]: v };
      this.prefs.mix[this.t.id] = m;
      this.amb.set(el.dataset.mix as keyof AmbientMix, v, 0.3);
    }
    savePrefs(this.prefs);
  }

  act(a: string, el: HTMLElement, ev?: MouseEvent) {
    this.poke();
    switch (a) {
      case 'list':
        return this.back();
      case 'toggle':
        return this.playing ? this.pause() : this.resume();
      case 'prev':
        return this.jump(this.idx - 1);
      case 'next':
        return this.jump(this.idx + 1);
      case 'mix':
      case 'timer':
        return this.openSheet(a);
      case 'close':
        return this.openSheet('');
      case 'settimer':
        this.setTimer(el.dataset.v as TimerMode);
        return this.openSheet('timer'), this.openSheet('timer');
      case 'subs':
        this.prefs.subs = !this.prefs.subs;
        savePrefs(this.prefs);
        this.q('.tl-sub')?.classList.toggle('off', !this.prefs.subs);
        el.textContent = this.prefs.subs ? '隐藏字幕' : '显示字幕';
        return;
      case 'mixreset':
        delete this.prefs.mix[this.t.id];
        savePrefs(this.prefs);
        this.amb.mix(this.t.ambient, 1);
        return this.openSheet('mix'), this.openSheet('mix');
      case 'dark':
        this.q('.tl-dark')?.classList.add('on');
        return;
      case 'undark':
        this.q('.tl-dark')?.classList.remove('on');
        return;
    }
  }

  destroy() {
    this.playing = false;
    clearTimeout(this.gapTimer);
    clearTimeout(this.hideTimer);
    clearInterval(this.tick);
    this.fading = false;
    this.audio.pause();
    this.audio.src = '';
    if (this.t.engine === 'device') window.speechSynthesis?.cancel();
    this.amb.mix({}, 1.5);
  }
}
