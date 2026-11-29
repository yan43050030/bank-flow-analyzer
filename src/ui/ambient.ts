// 助眠背景音：雨、风、篝火、虫鸣、溪流，全部用 WebAudio 实时合成（不占安装包）
import type { AmbientKind, AmbientMix } from '../data/tales/types';

export const AMBIENT_NAMES: Record<AmbientKind, string> = { rain: '雨', wind: '风', fire: '篝火', night: '虫鸣', stream: '溪流' };
export const AMBIENT_KINDS = Object.keys(AMBIENT_NAMES) as AmbientKind[];

type Layer = { gain: GainNode; stop: () => void };

export class Ambient {
  ctx: AudioContext;
  out: GainNode;
  private layers: Partial<Record<AmbientKind, Layer>> = {};
  private vols: AmbientMix = {};
  private noise: Record<'white' | 'pink' | 'brown', AudioBuffer>;
  private timers: number[] = [];

  constructor() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.out = this.ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(this.ctx.destination);
    this.noise = { white: this.makeNoise('white'), pink: this.makeNoise('pink'), brown: this.makeNoise('brown') };
  }

  private makeNoise(kind: 'white' | 'pink' | 'brown'): AudioBuffer {
    const len = this.ctx.sampleRate * 6;
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    // 首尾交叉淡化，循环时没有咔哒声
    const fade = Math.floor(this.ctx.sampleRate * 0.5);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      d[i] = d[i] * t + d[len - fade + i] * (1 - t);
    }
    return b;
  }

  private src(kind: 'white' | 'pink' | 'brown'): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise[kind];
    s.loop = true;
    s.loopStart = 0.5;
    s.loopEnd = this.noise[kind].duration;
    s.start(this.ctx.currentTime, Math.random() * 5);
    return s;
  }

  private filt(type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode {
    const n = this.ctx.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    return n;
  }

  /** 缓慢起伏的调制（LFO） */
  private lfo(target: AudioParam, rate: number, depth: number) {
    const o = this.ctx.createOscillator();
    o.frequency.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
    return o;
  }

  /** 每隔一段随机时间排一批短促的声音（雨滴、火星、虫鸣），提前排好几秒，后台节流时也不断档 */
  private scatter(dest: AudioNode, ratePerSec: number, make: (t: number) => void) {
    let until = this.ctx.currentTime;
    const fill = () => {
      const horizon = this.ctx.currentTime + 6;
      while (until < horizon) {
        until += -Math.log(1 - Math.random()) / ratePerSec;
        make(until);
      }
    };
    fill();
    const id = window.setInterval(fill, 2000);
    this.timers.push(id);
    void dest;
    return () => clearInterval(id);
  }

  private burst(dest: AudioNode, t: number, f: number, q: number, dur: number, vol: number) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise.white;
    const bp = this.filt('bandpass', f, q);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp).connect(g).connect(dest);
    s.start(t, Math.random() * 5, dur + 0.05);
  }

  private build(kind: AmbientKind): Layer {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.out);
    const nodes: { stop?: () => void; disconnect: () => void }[] = [];
    const stops: (() => void)[] = [];
    const chain = (...ns: AudioNode[]) => {
      for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]);
      ns[ns.length - 1].connect(gain);
      nodes.push(...(ns as unknown as typeof nodes));
    };
    if (kind === 'rain') {
      // 雨幕 + 远处低沉的雨声 + 屋檐上零星的雨滴
      const a = this.src('pink'), hp = this.filt('highpass', 500), lp = this.filt('lowpass', 7000), g1 = this.ctx.createGain();
      g1.gain.value = 0.55;
      chain(a, hp, lp, g1);
      const b = this.src('brown'), lp2 = this.filt('lowpass', 400), g2 = this.ctx.createGain();
      g2.gain.value = 0.35;
      chain(b, lp2, g2);
      stops.push(this.scatter(gain, 9, (t) => this.burst(gain, t, 2500 + Math.random() * 3500, 3, 0.03 + Math.random() * 0.05, 0.08 + Math.random() * 0.12)));
    } else if (kind === 'wind') {
      const a = this.src('pink'), bp = this.filt('bandpass', 420, 0.9), g1 = this.ctx.createGain();
      g1.gain.value = 0.8;
      nodes.push(this.lfo(bp.frequency, 0.07, 220) as unknown as (typeof nodes)[0], this.lfo(g1.gain, 0.045, 0.45) as unknown as (typeof nodes)[0]);
      chain(a, bp, g1);
      const b = this.src('brown'), lp = this.filt('lowpass', 250), g2 = this.ctx.createGain();
      g2.gain.value = 0.4;
      chain(b, lp, g2);
    } else if (kind === 'fire') {
      // 低沉的火苗呼呼声 + 噼啪的火星
      const a = this.src('brown'), lp = this.filt('lowpass', 500), g1 = this.ctx.createGain();
      g1.gain.value = 0.6;
      nodes.push(this.lfo(g1.gain, 0.3, 0.15) as unknown as (typeof nodes)[0]);
      chain(a, lp, g1);
      stops.push(this.scatter(gain, 5, (t) => this.burst(gain, t, 1500 + Math.random() * 4000, 1.5, 0.005 + Math.random() * 0.02, 0.25 + Math.random() * 0.45)));
      stops.push(this.scatter(gain, 0.4, (t) => { for (let i = 0; i < 4; i++) this.burst(gain, t + i * (0.02 + Math.random() * 0.05), 2500 + Math.random() * 2500, 2, 0.01, 0.3); }));
    } else if (kind === 'night') {
      // 远近几只蟋蟀：一串串短促的高音
      const voices = [4300, 4700, 5100];
      for (const f of voices) {
        stops.push(this.scatter(gain, 0.45 + Math.random() * 0.3, (t) => {
          const n = 3 + Math.floor(Math.random() * 3);
          const vol = 0.06 + Math.random() * 0.08;
          for (let i = 0; i < n; i++) {
            const o = this.ctx.createOscillator(), g = this.ctx.createGain(), s = t + i * 0.07;
            o.frequency.value = f + Math.random() * 80;
            g.gain.setValueAtTime(0, s);
            g.gain.linearRampToValueAtTime(vol, s + 0.008);
            g.gain.linearRampToValueAtTime(0, s + 0.045);
            o.connect(g).connect(gain);
            o.start(s);
            o.stop(s + 0.06);
          }
        }));
      }
      const a = this.src('pink'), bp = this.filt('bandpass', 900, 0.5), g1 = this.ctx.createGain();
      g1.gain.value = 0.12; // 夜风底噪
      chain(a, bp, g1);
    } else {
      // 溪流：几段不同频率、缓慢起伏的流水声
      for (const [f, v] of [[700, 0.6], [1400, 0.48], [2600, 0.3]] as const) {
        const a = this.src('pink'), bp = this.filt('bandpass', f, 1.2), g1 = this.ctx.createGain();
        g1.gain.value = v;
        nodes.push(this.lfo(bp.frequency, 0.2 + Math.random() * 0.3, f * 0.15) as unknown as (typeof nodes)[0], this.lfo(g1.gain, 0.3 + Math.random() * 0.4, v * 0.4) as unknown as (typeof nodes)[0]);
        chain(a, bp, g1);
      }
      stops.push(this.scatter(gain, 6, (t) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        const f0 = 600 + Math.random() * 1200;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f0 * 1.8, t + 0.04);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.02 + Math.random() * 0.03, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        o.connect(g).connect(gain);
        o.start(t);
        o.stop(t + 0.06);
      }));
    }
    return {
      gain,
      stop: () => {
        for (const s of stops) s();
        for (const n of nodes) {
          try { n.stop?.(); } catch { /* 已停 */ }
          n.disconnect();
        }
        gain.disconnect();
      },
    };
  }

  /** 设置某一种背景音的音量（0~1），平滑过渡 */
  set(kind: AmbientKind, v: number, fade = 1.5) {
    this.vols[kind] = v;
    let l = this.layers[kind];
    if (!l && v <= 0) return;
    if (!l) l = this.layers[kind] = this.build(kind);
    const t = this.ctx.currentTime;
    l.gain.gain.cancelScheduledValues(t);
    l.gain.gain.setValueAtTime(l.gain.gain.value, t);
    l.gain.gain.linearRampToValueAtTime(v * 0.6, t + fade);
  }

  mix(m: AmbientMix, fade = 3) {
    for (const k of AMBIENT_KINDS) this.set(k, m[k] ?? 0, fade);
  }

  get volumes(): AmbientMix {
    return { ...this.vols };
  }

  /** 整体音量（定时关闭时慢慢变小） */
  master(v: number, fade = 1) {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(v, t + fade);
  }

  resume() {
    void this.ctx.resume().catch(() => {});
  }

  close() {
    for (const l of Object.values(this.layers)) l?.stop();
    for (const id of this.timers) clearInterval(id);
    this.layers = {};
    void this.ctx.close().catch(() => {});
  }
}
