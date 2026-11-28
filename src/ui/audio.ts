// 背景音乐（CC0，cynicmusic @ OpenGameArt）+ WebAudio 实时合成音效

export type MusicTrack = 'town' | 'battle' | null;
export type Sfx =
  | 'hit' | 'crit' | 'poison' | 'burn' | 'heal' | 'shield' | 'freeze' | 'slow' | 'haste'
  | 'explode' | 'spawn' | 'click' | 'coin' | 'buy' | 'merge' | 'levelup' | 'win' | 'lose'
  | 'place' | 'error' | 'pickup' | 'trophy';

const MUSIC_SRC: Record<'town' | 'battle', string> = { town: 'audio/town.mp3', battle: 'audio/battle.mp3' };
const MUSIC_VOL = 0.38;

class AudioManager {
  musicOn = true;
  sfxOn = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private els: Partial<Record<'town' | 'battle', HTMLAudioElement>> = {};
  private want: MusicTrack = null;
  private current: MusicTrack = null;
  private unlocked = false;
  private last: Partial<Record<Sfx, number>> = {};
  private recent: number[] = [];
  private noiseBuf: AudioBuffer | null = null;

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
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    this.applyMusic();
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
  }

  music(track: MusicTrack) {
    this.want = track;
    this.applyMusic();
  }

  private el(track: 'town' | 'battle') {
    let a = this.els[track];
    if (!a) {
      a = new Audio(MUSIC_SRC[track]);
      a.loop = true;
      a.volume = 0;
      a.preload = 'auto';
      this.els[track] = a;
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

  private applyMusic() {
    if (!this.unlocked) return;
    const target = this.musicOn ? this.want : null;
    if (target === this.current) return;
    const prev = this.current;
    this.current = target;
    if (prev) {
      const a = this.el(prev);
      this.fade(a, 0, 500, () => {
        if (this.current !== prev) a.pause();
      });
    }
    if (target) {
      const a = this.el(target);
      if (target === 'battle') a.currentTime = 0;
      a.play().catch(() => {});
      this.fade(a, MUSIC_VOL, 700);
    }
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
