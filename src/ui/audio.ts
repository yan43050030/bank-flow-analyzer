// 背景音乐（CC0，cynicmusic @ OpenGameArt）+ WebAudio 实时合成音效

/** 场景：平时（地图 / 商店）、战斗、首领战 */
export type MusicScene = 'town' | 'battle' | 'boss' | null;
/** 兼容旧调用 */
export type MusicTrack = MusicScene;

export interface TrackInfo {
  id: string;
  name: string;
  kind: 'calm' | 'battle';
  author: string;
}

/** 内置曲目（全部来自 OpenGameArt，CC0） */
export const TRACKS: TrackInfo[] = [
  { id: 'town', name: '月下小镇', kind: 'calm', author: 'cynicmusic《Town Theme RPG》' },
  { id: 'new_town', name: '新的旅途', kind: 'calm', author: 'cynicmusic《A New Town》' },
  { id: 'dark_forest', name: '幽暗森林', kind: 'calm', author: 'cynicmusic《Dark Forest Theme》' },
  { id: 'crystal_cave', name: '水晶洞窟', kind: 'calm', author: 'cynicmusic《Crystal Cave》' },
  { id: 'mysterious', name: '迷雾低语', kind: 'calm', author: 'cynicmusic《Mysterious Ambience》' },
  { id: 'tower_inn', name: '古塔酒馆', kind: 'calm', author: 'RandomMind《The Old Tower Inn》' },
  { id: 'rising_moon', name: '升起的月亮', kind: 'calm', author: 'RandomMind《Rising Moon》' },
  { id: 'magic_town', name: '魔法小镇', kind: 'calm', author: 'controllerhead《Magic Town》' },
  { id: 'battle', name: '擂台之战', kind: 'battle', author: 'cynicmusic《Battle Theme A》' },
  { id: 'battle_b', name: '刀光剑影', kind: 'battle', author: 'cynicmusic《Battle Theme B》' },
  { id: 'swords', name: '拔剑吧', kind: 'battle', author: 'bojidar-bg《Prepare Your Swords》' },
  { id: 'boss', name: '首领降临', kind: 'battle', author: 'cynicmusic《Sinister Boss Appears》' },
];

/** 每个场景的选择：'shuffle' = 同类曲目轮流随机播放，或者固定某一首 */
export interface MusicPrefs {
  calm: string;
  battle: string;
}

export type Sfx =
  | 'hit' | 'crit' | 'poison' | 'burn' | 'heal' | 'shield' | 'freeze' | 'slow' | 'haste'
  | 'explode' | 'spawn' | 'click' | 'coin' | 'buy' | 'merge' | 'levelup' | 'win' | 'lose'
  | 'place' | 'error' | 'pickup' | 'trophy';

/** 有录音文件的音效（public/sfx/<名字>.mp3，来自 OpenGameArt 的 CC0 音效包） */
const SFX_FILES = ['hit', 'hit2', 'crit', 'poison', 'burn', 'heal', 'shield', 'freeze', 'slow', 'haste', 'explode', 'spawn', 'click', 'coin', 'buy', 'merge', 'levelup', 'place', 'pickup', 'error', 'trophy'];
/** 各音效的音量（不同录音响度不一样，统一调平） */
const SFX_VOL: Partial<Record<Sfx, number>> = { hit: 0.55, crit: 0.8, poison: 0.6, burn: 0.55, heal: 0.6, shield: 0.55, freeze: 0.5, slow: 0.5, haste: 0.5, explode: 0.75, spawn: 0.6, click: 0.45, coin: 0.6, buy: 0.6, merge: 0.8, levelup: 0.75, place: 0.5, pickup: 0.45, error: 0.55, trophy: 0.7 };
const MUSIC_VOL = 0.38;

class AudioManager {
  musicOn = true;
  sfxOn = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  prefs: MusicPrefs = { calm: 'shuffle', battle: 'shuffle' };
  private els: Record<string, HTMLAudioElement> = {};
  private want: MusicScene = null;
  private scene: MusicScene = null;
  private current: string | null = null; // 正在播放的曲目 id
  private lastCalm = '';
  private unlocked = false;
  private last: Partial<Record<Sfx, number>> = {};
  private recent: number[] = [];
  private noiseBuf: AudioBuffer | null = null;
  /** 真实录音音效（CC0，public/sfx/*.mp3）；没加载到的用合成音效代替 */
  private bufs: Partial<Record<string, AudioBuffer>> = {};

  /** 浏览器要求用户交互后才能出声 */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    this.applyMusic();
    void this.loadSfx();
  }

  private async loadSfx() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    await Promise.all(SFX_FILES.map(async (k) => {
      try {
        const r = await fetch(`sfx/${k}.mp3`);
        if (!r.ok) return;
        this.bufs[k] = await ctx.decodeAudioData(await r.arrayBuffer());
      } catch {
        /* 用合成音效代替 */
      }
    }));
  }

  /** 播放录音音效；成功返回 true */
  private playBuf(k: string, vol: number, rate: number): boolean {
    const b = this.bufs[k];
    if (!b || !this.ctx || !this.master) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.master);
    src.start();
    return true;
  }

  private bg = false;

  /** App 切到后台 / 锁屏时暂停所有声音，回到前台再继续 */
  setBackground(hidden: boolean) {
    if (hidden === this.bg) return;
    this.bg = hidden;
    const cur = this.current ? this.els[this.current] : undefined;
    if (hidden) {
      this.stopVoice();
      for (const a of Object.values(this.els)) a.pause();
      this.ctx?.suspend().catch(() => {});
    } else {
      this.ctx?.resume().catch(() => {});
      if (cur && this.musicOn) {
        cur.volume = MUSIC_VOL;
        cur.play().catch(() => {});
      }
    }
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    this.applyMusic();
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
  }

  // ───────── 语音（public/voice/<key>.mp3） ─────────
  voiceOn = true;
  private voiceEl: HTMLAudioElement | null = null;
  private voiceQ: string[] = [];
  private voiceCb: ((i: number) => void) | undefined;
  private voiceIdx = 0;

  setVoice(on: boolean) {
    this.voiceOn = on;
    if (!on) this.stopVoice();
  }

  /** 依次播放几句语音；onLine(i) 在第 i 句开始时回调（用来高亮台词） */
  say(keys: string[], onLine?: (i: number) => void) {
    this.stopVoice();
    if (!this.voiceOn || this.bg || !keys.length) return;
    this.voiceQ = [...keys];
    this.voiceCb = onLine;
    this.voiceIdx = 0;
    this.nextVoice();
  }

  private nextVoice() {
    const k = this.voiceQ.shift();
    if (!k) return this.stopVoice();
    const i = this.voiceIdx++;
    const a = new Audio(`voice/${k}.mp3`);
    a.volume = 1;
    this.voiceEl = a;
    const go = () => {
      if (this.voiceEl === a) setTimeout(() => this.voiceEl === a && this.nextVoice(), 260);
    };
    a.addEventListener('ended', go);
    a.addEventListener('error', go);
    this.duck(true);
    this.voiceCb?.(i);
    a.play().catch(go);
  }

  stopVoice() {
    this.voiceQ = [];
    this.voiceCb = undefined;
    if (this.voiceEl) {
      this.voiceEl.pause();
      this.voiceEl = null;
    }
    this.duck(false);
  }

  // ───────── 伙伴语音（上阵 / 点开卡牌；自制卡可以用自己录的声音） ─────────
  cardVoiceOn = true;
  private cardEl: HTMLAudioElement | null = null;
  /** 播一段伙伴语音：src 是 voice/<key>.mp3 或自制卡的 data: 音频；剧情语音正在说时不打断 */
  card(src: string) {
    if (!this.cardVoiceOn || this.bg || this.voiceEl || !src) return;
    this.cardEl?.pause();
    const a = new Audio(src);
    a.volume = 0.95;
    this.cardEl = a;
    a.play().catch(() => undefined);
  }

  /** 说话时把音乐压低 */
  private ducked = false;
  private duck(on: boolean) {
    if (on === this.ducked) return;
    this.ducked = on;
    const cur = this.current ? this.els[this.current] : undefined;
    if (cur && this.musicOn && !this.bg) this.fade(cur, on ? MUSIC_VOL * 0.3 : MUSIC_VOL, 250);
  }

  setPrefs(p: MusicPrefs) {
    this.prefs = { ...p };
    this.scene = null; // 强制重新选曲
    this.applyMusic();
  }

  music(scene: MusicScene) {
    this.want = scene;
    this.applyMusic();
  }

  /** 试听某一首（设置里用） */
  preview(id: string) {
    this.scene = null;
    this.playTrack(id);
  }

  private el(id: string) {
    let a = this.els[id];
    if (!a) {
      a = new Audio(`audio/${id}.mp3`);
      a.volume = 0;
      a.preload = 'auto';
      a.addEventListener('ended', () => this.onEnded(id));
      this.els[id] = a;
    }
    return a;
  }

  private fade(a: HTMLAudioElement, to: number, ms: number, then?: () => void) {
    const from = a.volume;
    const t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(tick);
      else then?.();
    };
    requestAnimationFrame(tick);
  }

  /** 按场景和偏好选一首 */
  private pick(scene: Exclude<MusicScene, null>): string {
    const kind = scene === 'town' ? 'calm' : 'battle';
    const pref = kind === 'calm' ? this.prefs.calm : this.prefs.battle;
    if (pref !== 'shuffle' && TRACKS.some((t) => t.id === pref)) return pref;
    if (scene === 'boss') return 'boss';
    const pool = TRACKS.filter((t) => t.kind === kind && t.id !== 'boss' && t.id !== this.lastCalm);
    return pool[Math.floor(Math.random() * pool.length)].id;
  }

  /** 平时音乐随机模式：一首放完接下一首；其他情况单曲循环 */
  private onEnded(id: string) {
    if (id !== this.current) return;
    if (this.scene === 'town' && this.prefs.calm === 'shuffle') {
      this.lastCalm = id;
      this.playTrack(this.pick('town'));
    } else {
      const a = this.els[id];
      a.currentTime = 0;
      a.play().catch(() => {});
    }
  }

  private playTrack(id: string | null) {
    if (id === this.current) return;
    const prev = this.current;
    this.current = id;
    if (prev) {
      const a = this.els[prev];
      if (a) this.fade(a, 0, 500, () => {
        if (this.current !== prev) a.pause();
      });
    }
    if (id && !this.bg) {
      const a = this.el(id);
      if (TRACKS.find((t) => t.id === id)?.kind === 'battle') a.currentTime = 0;
      a.play().catch(() => {});
      this.fade(a, MUSIC_VOL, 700);
    }
  }

  private applyMusic() {
    if (!this.unlocked) return;
    const scene = this.musicOn ? this.want : null;
    if (scene === this.scene && (scene !== null || this.current === null)) return;
    // 平时音乐在地图、商店之间切换时不打断
    if (scene === 'town' && this.scene === 'town') return;
    this.scene = scene;
    this.playTrack(scene ? this.pick(scene) : null);
  }

  // ───────── 合成音效 ─────────
  private noise(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (!this.noiseBuf) {
      const len = this.ctx.sampleRate;
      const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
    }
    return this.noiseBuf;
  }

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; to?: number; delay?: number; attack?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const v = opts.vol ?? 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opts.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private hiss(dur: number, opts: { freq?: number; to?: number; q?: number; vol?: number; type?: BiquadFilterType; delay?: number } = {}) {
    const ctx = this.ctx!;
    const buf = this.noise();
    if (!buf) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.setValueAtTime(opts.freq ?? 1000, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.vol ?? 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  play(s: Sfx) {
    if (!this.sfxOn || !this.ctx || !this.master) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = performance.now();
    if (now - (this.last[s] ?? 0) < 45) return;
    this.recent = this.recent.filter((x) => now - x < 120);
    if (this.recent.length > 6) return;
    this.recent.push(now);
    this.last[s] = now;
    const r = 1 + (Math.random() - 0.5) * 0.08;
    // 优先用录音音效，略微随机变调避免听腻
    const key = s === 'hit' && Math.random() < 0.5 ? 'hit2' : s;
    if (this.playBuf(key, SFX_VOL[s] ?? 0.8, 1 + (Math.random() - 0.5) * 0.1)) return;
    switch (s) {
      case 'hit':
        this.hiss(0.09, { freq: 1800 * r, to: 600, q: 0.8, vol: 0.35 });
        this.tone(160 * r, 0.12, { type: 'triangle', to: 70, vol: 0.4 });
        break;
      case 'crit':
        this.hiss(0.14, { freq: 3000, to: 800, q: 0.7, vol: 0.45 });
        this.tone(220, 0.2, { type: 'sawtooth', to: 60, vol: 0.3 });
        this.tone(1400, 0.15, { type: 'square', to: 2200, vol: 0.08 });
        break;
      case 'poison':
        for (let i = 0; i < 3; i++) this.tone(300 + i * 90 + Math.random() * 60, 0.07, { type: 'sine', to: 600 + i * 120, vol: 0.18, delay: i * 0.05 });
        break;
      case 'burn':
        this.hiss(0.35, { freq: 500, to: 2500, q: 0.6, vol: 0.28, type: 'lowpass' });
        break;
      case 'heal':
        [523, 659, 784].forEach((f, i) => this.tone(f * r, 0.18, { type: 'sine', vol: 0.15, delay: i * 0.06 }));
        break;
      case 'shield':
        this.tone(880 * r, 0.3, { type: 'triangle', vol: 0.15 });
        this.tone(1320 * r, 0.25, { type: 'sine', vol: 0.08 });
        break;
      case 'freeze':
        [1760, 2349, 2637].forEach((f, i) => this.tone(f, 0.25, { type: 'sine', vol: 0.08, delay: i * 0.03 }));
        this.hiss(0.2, { freq: 6000, q: 2, vol: 0.12, type: 'highpass' });
        break;
      case 'slow':
        this.tone(400, 0.3, { type: 'sine', to: 140, vol: 0.18 });
        break;
      case 'haste':
        this.tone(500, 0.12, { type: 'triangle', to: 1400, vol: 0.13 });
        break;
      case 'explode':
        this.hiss(0.6, { freq: 900, to: 80, q: 0.5, vol: 0.6, type: 'lowpass' });
        this.tone(90, 0.5, { type: 'sine', to: 30, vol: 0.5 });
        break;
      case 'spawn':
        this.tone(300, 0.15, { type: 'square', to: 900, vol: 0.08 });
        break;
      case 'click':
        this.tone(900, 0.04, { type: 'triangle', vol: 0.12 });
        break;
      case 'pickup':
        this.tone(600, 0.06, { type: 'triangle', to: 800, vol: 0.12 });
        break;
      case 'place':
        this.tone(220, 0.08, { type: 'triangle', to: 160, vol: 0.25 });
        this.hiss(0.05, { freq: 1200, vol: 0.1 });
        break;
      case 'error':
        this.tone(180, 0.15, { type: 'square', vol: 0.1 });
        this.tone(140, 0.18, { type: 'square', vol: 0.1, delay: 0.08 });
        break;
      case 'coin':
        this.tone(1318, 0.08, { type: 'square', vol: 0.07 });
        this.tone(1760, 0.18, { type: 'square', vol: 0.07, delay: 0.07 });
        break;
      case 'buy':
        [784, 988, 1318].forEach((f, i) => this.tone(f, 0.1, { type: 'triangle', vol: 0.12, delay: i * 0.05 }));
        break;
      case 'merge':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.12, delay: i * 0.06 }));
        this.hiss(0.4, { freq: 4000, q: 1, vol: 0.06, type: 'highpass', delay: 0.1 });
        break;
      case 'levelup':
        [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.25, { type: 'square', vol: 0.07, delay: i * 0.09 }));
        break;
      case 'trophy':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', vol: 0.15, delay: i * 0.12 }));
        [1046, 1318].forEach((f, i) => this.tone(f, 0.6, { type: 'sine', vol: 0.1, delay: 0.5 + i * 0.02 }));
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.15, delay: i * 0.1 }));
        break;
      case 'lose':
        [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', vol: 0.13, delay: i * 0.14 }));
        break;
    }
  }
}

export const audio = new AudioManager();
