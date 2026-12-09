// 粒子特效层：一块覆盖在画面上方的 Canvas（不接收点击），用来画天气和大型爆发特效。
// 卡牌、血条、界面仍是 DOM；以后要换 PixiJS 只需替换这个文件（见 docs/roadmap.md）。

export type Weather = 'fireflies' | 'embers' | 'steam' | 'petals' | 'snow' | 'dust' | null;
type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; kind: 'dot' | 'spark' | 'petal' | 'flake' | 'ring'; rot: number; vr: number; g: number };

const MAX = 420;

export class ParticleLayer {
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ps: P[] = [];
  private raf = 0;
  private last = 0;
  private weather: Weather = null;
  private spawnAcc = 0;
  private w = 0;
  private h = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private ro: ResizeObserver;

  constructor(private host: HTMLElement, z = 5) {
    this.cv = document.createElement('canvas');
    this.cv.className = 'particle-layer';
    this.cv.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.appendChild(this.cv);
    this.ctx = this.cv.getContext('2d')!;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  private resize() {
    const r = this.host.getBoundingClientRect();
    // 粒子都是柔光点，不需要高清：分辨率封顶 1.25 倍，整屏画布每帧上传的像素少一半以上
    const dpr = Math.min(1.25, window.devicePixelRatio || 1);
    this.w = r.width;
    this.h = r.height;
    this.cv.width = Math.round(r.width * dpr);
    this.cv.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setWeather(w: Weather) {
    this.weather = this.reduced ? null : w;
  }

  /** 一团爆发粒子（x、y 是相对宿主的坐标） */
  burst(x: number, y: number, kind: 'fire' | 'poison' | 'explode' | 'gold' | 'frost' | 'heal', n = 26) {
    if (this.reduced) return;
    const pal = { fire: ['#ffb347', '#ff6a2a', '#ffd66b'], poison: ['#7dff8a', '#3fbf5a', '#c9ff9e'], explode: ['#fff1b8', '#ff9a3c', '#ff4d2e'], gold: ['#ffe28a', '#f0b54d', '#fff6d2'], frost: ['#bfefff', '#7fd4ff', '#ffffff'], heal: ['#9dffb0', '#e8fff0', '#5fd88a'] }[kind];
    for (let i = 0; i < n && this.ps.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (kind === 'explode' ? 140 : 80) * (0.4 + Math.random());
      this.ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0, max: 0.5 + Math.random() * 0.5, size: 1.5 + Math.random() * 2.5, color: pal[i % pal.length], kind: 'spark', rot: 0, vr: 0, g: kind === 'heal' ? -60 : 160 });
    }
    if (kind === 'explode') this.ps.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.45, size: 10, color: '#ffcf7a', kind: 'ring', rot: 0, vr: 0, g: 0 });
  }

  /** 一串向上飘的光点（通关演出：灯一盏盏亮起） */
  rise(x: number, y: number, n = 14, color = '#ffd97a') {
    if (this.reduced) return;
    for (let i = 0; i < n && this.ps.length < MAX; i++) {
      this.ps.push({ x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 18, vy: -30 - Math.random() * 50, life: 0, max: 1.6 + Math.random() * 1.2, size: 1.5 + Math.random() * 2, color, kind: 'dot', rot: 0, vr: 0, g: -6 });
    }
  }

  private spawnWeather(dt: number) {
    const W = this.weather;
    if (!W) return;
    const rate = { fireflies: 5, embers: 7, steam: 3, petals: 3, snow: 9, dust: 2 }[W];
    this.spawnAcc += dt * rate;
    while (this.spawnAcc >= 1 && this.ps.length < MAX * 0.6) {
      this.spawnAcc -= 1;
      const x = Math.random() * this.w;
      switch (W) {
        case 'fireflies': this.ps.push({ x, y: this.h * (0.3 + Math.random() * 0.7), vx: (Math.random() - 0.5) * 14, vy: -4 - Math.random() * 8, life: 0, max: 4 + Math.random() * 3, size: 2 + Math.random() * 1.8, color: '#e8ff8a', kind: 'dot', rot: Math.random() * 6, vr: 2, g: 0 }); break;
        case 'embers': this.ps.push({ x, y: this.h + 4, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 40, life: 0, max: 3 + Math.random() * 2, size: 1 + Math.random() * 1.8, color: Math.random() < 0.5 ? '#ff9a3c' : '#ffcf5a', kind: 'dot', rot: Math.random() * 6, vr: 3, g: -4 }); break;
        case 'steam': this.ps.push({ x, y: this.h + 10, vx: (Math.random() - 0.5) * 8, vy: -14 - Math.random() * 10, life: 0, max: 6, size: 18 + Math.random() * 22, color: 'rgba(220,230,255,', kind: 'dot', rot: 0, vr: 0, g: 0 }); break;
        case 'petals': this.ps.push({ x, y: -10, vx: 14 + Math.random() * 18, vy: 20 + Math.random() * 18, life: 0, max: 9, size: 4 + Math.random() * 3, color: Math.random() < 0.5 ? '#ffb3d1' : '#ffd6e6', kind: 'petal', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 3, g: 0 }); break;
        case 'snow': this.ps.push({ x, y: -6, vx: (Math.random() - 0.5) * 10, vy: 18 + Math.random() * 20, life: 0, max: 12, size: 1 + Math.random() * 2.2, color: '#ffffff', kind: 'flake', rot: Math.random() * 6, vr: 1.5, g: 0 }); break;
        case 'dust': this.ps.push({ x, y: Math.random() * this.h, vx: 4 + Math.random() * 6, vy: (Math.random() - 0.5) * 4, life: 0, max: 7, size: 1 + Math.random(), color: '#f3e2b8', kind: 'dot', rot: 0, vr: 1, g: 0 }); break;
      }
    }
  }

  private blank = false;
  private frame(t: number) {
    this.raf = requestAnimationFrame((tt) => this.frame(tt));
    const dt = Math.min(0.05, (t - (this.last || t)) / 1000);
    this.last = t;
    if (document.hidden) return;
    this.spawnWeather(dt);
    const c = this.ctx;
    // 没有粒子时不再每帧清空整张画布（全屏画布每帧上传一次也很费）
    if (!this.ps.length) {
      if (this.blank) return;
      c.clearRect(0, 0, this.w, this.h);
      this.blank = true;
      return;
    }
    this.blank = false;
    c.clearRect(0, 0, this.w, this.h);
    let j = 0;
    for (const p of this.ps) {
      p.life += dt;
      if (p.life >= p.max || p.y > this.h + 40 || p.x < -40 || p.x > this.w + 40) continue;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const k = p.life / p.max;
      const fade = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
      c.globalAlpha = Math.max(0, fade);
      if (p.kind === 'ring') {
        c.strokeStyle = p.color;
        c.lineWidth = 3 * (1 - k);
        c.beginPath();
        c.arc(p.x, p.y, 10 + k * 70, 0, Math.PI * 2);
        c.stroke();
      } else if (p.kind === 'petal') {
        c.save();
        c.translate(p.x + Math.sin(p.rot) * 6, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        c.beginPath();
        c.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      } else if (p.color.startsWith('rgba(')) {
        // 蒸汽：大而淡的圆
        c.fillStyle = p.color + (0.08 * fade).toFixed(3) + ')';
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1 + k), 0, Math.PI * 2);
        c.fill();
      } else {
        const flick = p.kind === 'dot' && p.vr ? 0.6 + 0.4 * Math.sin(p.rot * 3) : 1;
        c.globalAlpha = Math.max(0, fade * flick);
        c.fillStyle = p.color;
        c.shadowColor = p.color;
        c.shadowBlur = p.kind === 'spark' || p.kind === 'dot' ? 6 : 0;
        c.beginPath();
        c.arc(p.x + (p.kind === 'flake' ? Math.sin(p.rot) * 4 : 0), p.y, p.size * (p.kind === 'spark' ? 1 - k * 0.6 : 1), 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
      }
      this.ps[j++] = p;
    }
    this.ps.length = j;
    c.globalAlpha = 1;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.cv.remove();
  }
}
