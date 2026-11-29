// 助眠故事：图片缓慢推拉 + 慢速朗读 + 合成背景音 + 定时关闭
import { TALES } from '../data/tales';
import DURATIONS from '../data/tales/durations.json';
import { paraKey, paras, type AmbientMix, type Tale } from '../data/tales/types';
import { IMAGES } from '../data/images';
import { AMBIENT_KINDS, AMBIENT_NAMES, Ambient } from './ambient';
import { esc } from './components';
import { setKeepAwake } from './lifecycle';

const DUR = DURATIONS as Record<string, number>;
const GAP = 2.2; // 段与段之间的停顿（秒）
const SCENE_GAP = 2.5; // 换图时额外的停顿

type Item = { key: string; text: string; scene: number; img: string; ambient?: AmbientMix; dur: number; start: number };
type TimerMode = 'off' | 'end' | 'end30' | '15' | '30' | '60';
const TIMER_NAMES: Record<TimerMode, string> = { end: '故事结束', end30: '故事结束后 30 分钟', '15': '15 分钟', '30': '30 分钟', '60': '60 分钟', off: '不关闭' };

interface Prefs { mix: Record<string, AmbientMix>; voice: number; timer: TimerMode; subs: boolean; pos: Record<string, number> }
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
      const dur = DUR[key] ?? text.length / 3.5;
      if (pi === 0 && si > 0) at += SCENE_GAP;
      out.push({ key, text, scene: si, img: s.img, ambient: pi === 0 ? s.ambient : undefined, dur, start: at });
      at += dur + GAP;
    });
  });
  return out;
}
const totalOf = (it: Item[]) => (it.length ? it[it.length - 1].start + it[it.length - 1].dur : 0);
/** 所有段落都有配音才显示 */
const ready = (t: Tale) => t.scenes.every((s) => paras(s).every((p) => DUR[paraKey(t, p)] !== undefined));
const imgUrl = (k: string) => new URL(IMAGES[k] ?? IMAGES.bg_title ?? '', location.href).href;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export interface TalesOpts {
  onBack: () => void;
  /** 退出时恢复设置里的屏幕常亮 */
  awakeDefault: boolean;
}

export function mountTales(root: HTMLElement, opts: TalesOpts) {
  const prefs = loadPrefs();
  let amb: Ambient | null = null;
  let player: Player | null = null;

  const list = () => {
    player?.destroy();
    player = null;
    root.innerHTML = `<div class="tales-page">
      <div class="tl-top"><button class="btn ghost sm" data-t="back">‹ 返回</button><b>睡前故事</b><span></span></div>
      <p class="tl-intro">荒灯世界的背景故事。慢慢地讲，配着雨声、风声和篝火声，适合睡前听。可以定时关闭。</p>
      <div class="tl-list">${TALES.filter((t) => ready(t)).map((t) => {
        const it = timeline(t);
        const pos = prefs.pos[t.id];
        return `<button class="tl-card" data-t="open" data-id="${t.id}" style="--cover:url('${imgUrl(t.cover)}')">
          <span class="tl-cover"></span>
          <span class="tl-info"><b>${esc(t.title)}</b><small>${esc(t.sub)}</small>
          <em>约 ${Math.round(totalOf(it) / 60)} 分钟${t.engine === 'cosy' ? ' · <i class="tl-hq">精品配音</i>' : ''}${pos ? ` · 上次听到 ${Math.round((pos / it.length) * 100)}%` : ''}</em></span>
        </button>`;
      }).join('')}</div>
    </div>`;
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
    } else if (a === 'open') {
      const t = TALES.find((x) => x.id === el.dataset.id);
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
    this.audio.volume = prefs.voice;
    this.audio.onended = () => this.afterPara();
    this.audio.onerror = () => this.afterPara();
    this.render();
    this.amb.master(1, 0.5);
    this.amb.mix(this.mixFor(), 3);
    this.showImage(this.items[this.idx].img, true);
    this.setTimer(prefs.timer);
    this.play();
    this.tick = window.setInterval(() => this.update(), 500);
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
          <div class="tl-prog" data-t="seek"><i></i></div>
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
      <div class="tl-sheet"></div>
      <div class="tl-dark" data-t="undark"><span>轻点屏幕恢复</span></div>
    </div>`;
    const p = this.root.querySelector<HTMLElement>('.tale-player')!;
    p.addEventListener('pointerdown', () => this.poke(), { passive: true });
    p.querySelector<HTMLElement>('.tl-sheet')!.addEventListener('input', (e) => this.onInput(e));
    this.poke();
  }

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
    this.audio.src = `tales/${it.key}.mp3`;
    this.audio.play().catch(() => {
      // 没有配音文件（或浏览器拦截）：按估计时长显示字幕
      clearTimeout(this.gapTimer);
      this.gapTimer = window.setTimeout(() => this.afterPara(), it.dur * 1000);
    });
    this.prefs.pos[this.t.id] = this.idx;
    savePrefs(this.prefs);
    this.syncBtn();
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
    this.syncBtn();
  }

  private resume() {
    if (this.fading) {
      this.fading = false;
      this.amb.master(1, 1);
      this.audio.volume = this.prefs.voice;
      this.setTimer(this.prefs.timer);
    }
    this.amb.resume();
    if (this.ended) {
      this.idx = 0;
      return this.play();
    }
    this.playing = true;
    if (this.audio.src && !this.audio.ended && this.audio.currentTime > 0) this.audio.play().catch(() => this.afterPara());
    else this.play();
    this.syncBtn();
  }

  private jump(i: number) {
    clearTimeout(this.gapTimer);
    this.audio.pause();
    this.idx = Math.max(0, Math.min(this.items.length - 1, i));
    this.play();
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
    const it = this.items[this.idx];
    const now = it ? it.start + Math.min(this.audio.currentTime || 0, it.dur) : 0;
    const total = totalOf(this.items);
    const bar = this.q<HTMLElement>('.tl-prog i');
    if (bar) bar.style.width = `${(this.ended ? 1 : now / total) * 100}%`;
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
      this.audio.volume = v;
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
      case 'seek': {
        const r = el.getBoundingClientRect();
        const at = (ev?.clientX ?? r.left) - r.left;
        const time = (at / r.width) * totalOf(this.items);
        let i = 0;
        while (i < this.items.length - 1 && this.items[i + 1].start <= time) i++;
        return this.jump(i);
      }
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
    this.amb.mix({}, 1.5);
  }
}
