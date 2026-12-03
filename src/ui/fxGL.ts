// 战斗特效的 WebGL 画布（PixiJS）：弹道、命中粒子、光圈、拖尾、全屏闪光都画在一块画布上，
// 不再为每颗粒子创建网页元素。浏览器不支持 WebGL 时 ready 一直是 false，战斗画面自动退回网页元素特效。
// PixiJS 按需加载（单独的代码块），不影响首屏。
import type { Application, Container, Sprite, Texture } from 'pixi.js';

/** 一个关键帧：相对起点的位移（像素）、缩放、旋转（度）、透明度；at = 在动画中的位置 0~1 */
export interface FxKey { x?: number; y?: number; s?: number; sx?: number; sy?: number; r?: number; o?: number; at?: number }

export type FxTex =
  | 'spark' | 'ring' | 'ringFat' | 'slash' | 'shard' | 'flame' | 'bubble' | 'plus' | 'vortex' | 'streak' | 'dome' | 'glow'
  | 'bolt' | 'fireball' | 'venom' | 'icebolt' | 'orb' | 'wind' | 'drip' | 'diamond' | 'line'
  | 'ray' | 'rays' | 'shock' | 'flare';

export interface FxSpec {
  tex: FxTex;
  /** 颜色（白色贴图染色）；彩色贴图不用填 */
  tint?: number;
  x: number;
  y: number;
  keys: FxKey[];
  dur: number;
  delay?: number;
  /** 叠加发光混合 */
  add?: boolean;
  /** 缓动：out = 先快后慢（粒子），flight = 弹道 */
  ease?: 'out' | 'flight' | 'linear';
  /** 贴图基准大小（CSS 像素宽，高按比例） */
  w?: number;
  /** 拖尾：飞行途中每隔 trailMs（默认 34ms）在当前位置生成一颗粒子 */
  trail?: (x: number, y: number) => void;
  trailMs?: number;
  done?: () => void;
}

interface Live { sp: Sprite; spec: FxSpec; t0: number; k: Required<FxKey>[]; trailAt: number; tw: number }

/** 设置里的「GPU 战斗特效」开关（默认开） */
export function fxGLOn() {
  try { return localStorage.getItem('hdqx-fx') !== 'dom'; } catch { return true; }
}

let pixiMod: Promise<typeof import('pixi.js')> | null = null;
/** 提前加载 PixiJS（进入游戏后空闲时调用） */
export function preloadFxGL() {
  pixiMod ??= import('pixi.js');
  return pixiMod;
}

const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  flight: (t: number) => (t < 0.5 ? 2 * t * t * 0.9 + t * 0.1 : t), // 近似 cubic-bezier(.4,.1,.7,1)
  linear: (t: number) => t,
};

/** 用 Canvas 2D 画一张贴图（2 倍分辨率） */
function draw(w: number, h: number, fn: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const k = 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k);
  cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  fn(c, w, h);
  return cv;
}
const radial = (c: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
};

/** 所有贴图的样子：宽、高、画法。白色的靠 tint 染色，彩色的直接画好颜色 */
const TEX: Record<FxTex, [number, number, (c: CanvasRenderingContext2D, w: number, h: number) => void]> = {
  glow: [32, 32, (c, w) => { c.fillStyle = radial(c, w / 2, w / 2, w / 2, [[0, '#fff'], [0.35, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 0, w, w); }],
  spark: [16, 16, (c, w) => { c.fillStyle = radial(c, w / 2, w / 2, w / 2, [[0, '#fff'], [0.38, '#fff'], [0.5, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 0, w, w); }],
  ring: [72, 72, (c, w) => {
    c.shadowColor = '#fff'; c.shadowBlur = 8; c.strokeStyle = '#fff'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 9, 0, Math.PI * 2); c.stroke();
  }],
  ringFat: [80, 80, (c, w) => {
    c.shadowColor = '#fff'; c.shadowBlur = 12; c.strokeStyle = '#fff'; c.lineWidth = 7;
    c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 13, 0, Math.PI * 2); c.stroke();
    c.fillStyle = radial(c, w / 2, w / 2, w / 2 - 13, [[0.6, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,.35)']]); c.fill();
  }],
  slash: [80, 10, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2, h / 2 - 1.5, 0, 0, Math.PI * 2); c.fill();
  }],
  shard: [10, 22, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(1, '#8fe4ff');
    c.fillStyle = g; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w, h / 2); c.lineTo(w / 2, h); c.lineTo(0, h / 2); c.closePath(); c.fill();
  }],
  diamond: [10, 10, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w, h / 2); c.lineTo(w / 2, h); c.lineTo(0, h / 2); c.closePath(); c.fill(); }],
  flame: [20, 28, (c, w, h) => {
    c.fillStyle = radial(c, w / 2, h * 0.62, h * 0.55, [[0, '#fff6c0'], [0.35, '#ffb040'], [0.7, '#ff5a10'], [1, 'rgba(180,40,0,0)']]);
    c.beginPath(); c.moveTo(w / 2, 0); c.bezierCurveTo(w, h * 0.45, w, h, w / 2, h); c.bezierCurveTo(0, h, 0, h * 0.45, w / 2, 0); c.fill();
  }],
  bubble: [16, 16, (c, w) => { c.fillStyle = radial(c, w * 0.38, w * 0.32, w * 0.62, [[0, '#e6ffd0'], [0.5, '#5fd35f'], [0.9, '#23701f'], [1, 'rgba(35,112,31,0)']]); c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2); c.fill(); }],
  drip: [8, 11, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b8ff80'); g.addColorStop(1, '#3ea83a'); c.fillStyle = g; c.beginPath(); c.moveTo(w / 2, 0); c.bezierCurveTo(w, h * 0.5, w, h, w / 2, h); c.bezierCurveTo(0, h, 0, h * 0.5, w / 2, 0); c.fill(); }],
  plus: [18, 18, (c, w) => { c.shadowColor = '#3fd48a'; c.shadowBlur = 5; c.fillStyle = '#fff'; const t = 5; c.fillRect(w / 2 - t / 2, 2, t, w - 4); c.fillRect(2, w / 2 - t / 2, w - 4, t); }],
  vortex: [76, 76, (c, w) => {
    c.shadowColor = '#fff'; c.shadowBlur = 8; c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([3, 6]);
    c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 6, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
    c.setLineDash([]); c.lineWidth = 2; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 18, Math.PI * 1.75, Math.PI * 3.1); c.stroke();
  }],
  streak: [4, 26, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#ffe066'); g.addColorStop(1, 'rgba(255,224,102,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }],
  dome: [100, 100, (c, w) => {
    c.fillStyle = radial(c, w / 2, w / 2, w / 2 - 2, [[0.55, 'rgba(142,194,255,0)'], [0.92, 'rgba(142,194,255,.45)'], [1, 'rgba(142,194,255,0)']]); c.fillRect(0, 0, w, w);
    c.shadowColor = '#5a9cff'; c.shadowBlur = 10; c.strokeStyle = '#bfe0ff'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 4, 0, Math.PI * 2); c.stroke();
  }],
  // 攻击弹道：尾部透明、头部白亮的光梭（朝右，旋转到飞行方向）
  bolt: [40, 12, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, '#fff');
    c.shadowColor = '#fff'; c.shadowBlur = 5; c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 2.5, 0, 0, Math.PI * 2); c.fill();
  }],
  fireball: [44, 26, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,90,10,0)'); g.addColorStop(0.6, 'rgba(255,120,30,.8)'); g.addColorStop(1, 'rgba(255,160,60,.2)');
    c.fillStyle = g; c.beginPath(); c.ellipse(w * 0.42, h / 2, w * 0.4, h * 0.33, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = radial(c, w - 13, h / 2, 13, [[0, '#fff2a0'], [0.45, '#ff9a2a'], [0.85, '#c0300a'], [1, 'rgba(180,40,0,0)']]); c.beginPath(); c.arc(w - 13, h / 2, 13, 0, Math.PI * 2); c.fill();
  }],
  venom: [30, 22, (c, w, h) => {
    c.fillStyle = radial(c, w * 0.62, h * 0.38, w * 0.6, [[0, '#e6ffd0'], [0.45, '#6fe05a'], [1, '#23701f']]);
    c.beginPath(); c.moveTo(w, h / 2); c.bezierCurveTo(w, h * 0.82, w * 0.8, h, w * 0.57, h); c.bezierCurveTo(w * 0.33, h, w * 0.13, h * 0.73, 0, h / 2); c.bezierCurveTo(w * 0.13, h * 0.27, w * 0.33, 0, w * 0.57, 0); c.bezierCurveTo(w * 0.8, 0, w, h * 0.18, w, h / 2); c.fill();
  }],
  icebolt: [40, 14, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(190,240,255,.15)'); g.addColorStop(0.7, '#e8fbff'); g.addColorStop(1, '#fff');
    c.shadowColor = '#6fd6ff'; c.shadowBlur = 6; c.fillStyle = g; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w * 0.6, 1); c.lineTo(w, h / 2); c.lineTo(w * 0.6, h - 1); c.closePath(); c.fill();
  }],
  orb: [30, 30, (c, w) => {
    c.fillStyle = radial(c, w / 2, w / 2, 13, [[0, '#f0e0ff'], [0.25, '#f0e0ff'], [0.55, '#b07dff'], [0.95, '#5a2a9a'], [1, 'rgba(90,42,154,0)']]); c.beginPath(); c.arc(w / 2, w / 2, 13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(200,160,255,.85)'; c.lineWidth = 2.5; c.setLineDash([2, 4]); c.beginPath(); c.arc(w / 2, w / 2, 14, Math.PI * 1.2, Math.PI * 2.8); c.stroke();
  }],
  wind: [36, 12, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,224,102,0)'); g.addColorStop(0.5, 'rgba(255,224,102,.6)'); g.addColorStop(1, '#fffbe0'); c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2, h / 2 - 1, 0, 0, Math.PI * 2); c.fill(); }],
  // 速度线：细长、两头透明
  ray: [160, 4, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, h / 2 - 1, w, 2); }],
  // 放射光芒：大招时在目标处旋转
  rays: [160, 160, (c, w) => {
    const n = 14, r = w / 2;
    c.translate(r, r);
    for (let i = 0; i < n; i++) {
      c.rotate((Math.PI * 2) / n);
      const g = c.createLinearGradient(0, 0, r, 0); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(r, -r * (i % 2 ? 0.05 : 0.09)); c.lineTo(r, r * (i % 2 ? 0.05 : 0.09)); c.closePath(); c.fill();
    }
  }],
  // 冲击波：内侧透明、外缘亮的粗环
  shock: [120, 120, (c, w) => { c.fillStyle = radial(c, w / 2, w / 2, w / 2, [[0, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,.05)'], [0.9, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 0, w, w); }],
  // 镜头光斑：横向拉长的光
  flare: [120, 24, (c, w, h) => { c.fillStyle = radial(c, w / 2, h / 2, w / 2, [[0, 'rgba(255,255,255,1)'], [0.15, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]); c.save(); c.scale(1, h / w); c.fillRect(0, 0, w, w); c.restore(); }],
  line: [14, 3, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.fillRect(0, 0, w, h); }],
};

export class FxGL {
  ready = false;
  private app?: Application;
  private stage?: Container;
  private tex = {} as Record<FxTex, Texture>;
  private white?: Texture;
  private pool: Sprite[] = [];
  private live: Live[] = [];
  private flashSp?: Sprite;
  private flashT0 = 0;
  private flashDur = 0;
  private flashA = 0;
  private dead = false;
  private SpriteC?: typeof Sprite;

  constructor(private host: HTMLElement, z = 6) {
    void this.init(z);
  }

  private async init(z: number) {
    try {
      // 调试 / 对比：localStorage hdqx-fx=dom 时只用网页特效
      if (!fxGLOn()) return;
      const PIXI = await preloadFxGL();
      if (this.dead) return;
      const app = new PIXI.Application();
      await app.init({
        backgroundAlpha: 0,
        resizeTo: this.host,
        antialias: false,
        autoDensity: true,
        // 发光粒子本来就是柔边的，1 倍分辨率看不出差别，填充量只有 2 倍分辨率的四分之一
        resolution: Math.min(1.25, window.devicePixelRatio || 1),
        preference: 'webgl',
        powerPreference: 'high-performance',
        autoStart: false,
      });
      if (this.dead) { app.destroy(true); return; }
      const cv = app.canvas;
      cv.className = 'fx-gl';
      cv.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
      this.host.appendChild(cv);
      for (const [id, [w, h, fn]] of Object.entries(TEX) as [FxTex, (typeof TEX)[FxTex]][]) {
        this.tex[id] = PIXI.Texture.from(draw(w, h, fn));
      }
      this.white = PIXI.Texture.WHITE;
      this.SpriteC = PIXI.Sprite;
      this.stage = new PIXI.Container();
      app.stage.addChild(this.stage);
      const fl = new PIXI.Sprite(this.white);
      fl.visible = false;
      fl.blendMode = 'add';
      app.stage.addChild(fl);
      this.flashSp = fl;
      this.app = app;
      // 自己决定什么时候重画（没有特效时不画）
      app.ticker.remove(app.render, app);
      app.ticker.add(() => this.tick(this.clock()));
      // 预热：把所有贴图和两种混合模式各画一次，第一次出手时不卡（上传贴图、编译着色器）
      const warm = (Object.keys(TEX) as FxTex[]).map((id, i) => {
        const sp = new PIXI.Sprite(this.tex[id]);
        sp.alpha = 0.01;
        sp.blendMode = i % 2 ? 'add' : 'normal';
        this.stage!.addChild(sp);
        return sp;
      });
      app.render();
      for (const sp of warm) sp.destroy();
      app.render();
      app.start();
      this.ready = true;
    } catch (e) {
      console.warn('WebGL 特效层不可用，使用网页特效', e);
    }
  }

  /** 画布大小（CSS 像素） */
  get size() { return this.app ? { w: this.app.screen.width, h: this.app.screen.height } : { w: 0, h: 0 }; }

  /** 当前在画的特效数量 */
  get count() { return this.live.length; }

  emit(spec: FxSpec) {
    if (!this.ready || !this.stage || !this.SpriteC) { spec.done?.(); return; }
    const sp = this.pool.pop() ?? new this.SpriteC();
    const tex = this.tex[spec.tex];
    sp.texture = tex;
    sp.anchor.set(0.5);
    sp.tint = spec.tint ?? 0xffffff;
    sp.blendMode = spec.add ? 'add' : 'normal';
    sp.visible = false;
    // 贴图按 2 倍像素画的：宽度换算成 CSS 像素
    const base = (spec.w ?? TEX[spec.tex][0]) / tex.width;
    const n = spec.keys.length;
    const k = spec.keys.map((q, i) => ({
      x: q.x ?? 0, y: q.y ?? 0,
      sx: (q.sx ?? q.s ?? 1) * base, sy: (q.sy ?? q.s ?? 1) * base,
      s: 1, r: q.r ?? 0, o: q.o ?? 1,
      at: q.at ?? (n > 1 ? i / (n - 1) : 0),
    }));
    this.stage.addChild(sp);
    this.live.push({ sp, spec, t0: this.clock() + (spec.delay ?? 0), k, trailAt: 0, tw: TEX[spec.tex][0] });
  }

  /** 全屏闪光（叠加混合） */
  flash(color: number, alpha = 0.55, dur = 260) {
    if (!this.ready || !this.flashSp) return false;
    this.flashSp.tint = color;
    this.flashT0 = this.clock();
    this.flashDur = dur;
    this.flashA = alpha;
    this.flashSp.visible = true;
    return true;
  }

  private tick(now: number) {
    const L = this.live;
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i];
      const raw = (now - f.t0) / f.spec.dur;
      if (raw < 0) continue;
      if (raw >= 1) {
        this.release(f.sp);
        L[i] = L[L.length - 1];
        L.pop();
        f.spec.done?.();
        continue;
      }
      const t = ease[f.spec.ease ?? 'out'](raw);
      const k = f.k;
      let j = 0;
      while (j < k.length - 2 && t > k[j + 1].at) j++;
      const a = k[j], b = k[Math.min(j + 1, k.length - 1)];
      const q = b.at > a.at ? Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))) : 1;
      const lerp = (u: number, v: number) => u + (v - u) * q;
      const sp = f.sp;
      sp.visible = true;
      const x = f.spec.x + lerp(a.x, b.x), y = f.spec.y + lerp(a.y, b.y);
      sp.position.set(x, y);
      sp.scale.set(lerp(a.sx, b.sx), lerp(a.sy, b.sy));
      sp.angle = lerp(a.r, b.r);
      sp.alpha = lerp(a.o, b.o);
      if (f.spec.trail && now - f.trailAt >= (f.spec.trailMs ?? 34)) { f.trailAt = now; f.spec.trail(x, y); }
    }
    if (this.flashSp?.visible && this.app) {
      const p = (now - this.flashT0) / this.flashDur;
      const fl = this.flashSp;
      if (p >= 1) fl.visible = false;
      else {
        fl.width = this.app.screen.width;
        fl.height = this.app.screen.height;
        fl.alpha = this.flashA * (p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75);
      }
    }
    // 没有特效时不重画，省电
    if (L.length || this.flashSp?.visible) this.app?.render();
    else if (this.dirty) { this.app?.render(); this.dirty = false; }
    if (L.length || this.flashSp?.visible) this.dirty = true;
  }
  private dirty = false;
  /** 慢镜头：特效时间按倍率流逝（1 = 正常） */
  timeScale = 1;
  private vt = 0;
  private lastReal = 0;
  private clock() {
    const now = performance.now();
    if (!this.lastReal) { this.lastReal = now; this.vt = now; }
    this.vt += (now - this.lastReal) * this.timeScale;
    this.lastReal = now;
    return this.vt;
  }

  private release(sp: Sprite) {
    sp.removeFromParent();
    if (this.pool.length < 300) this.pool.push(sp);
    else sp.destroy();
  }

  /** 战斗结束 / 跳过：清掉所有特效（不触发回调） */
  clear() {
    for (const f of this.live) this.release(f.sp);
    this.live = [];
    if (this.flashSp) this.flashSp.visible = false;
    this.dirty = true;
  }

  destroy() {
    this.dead = true;
    this.ready = false;
    this.live = [];
    try { this.app?.destroy(true, { children: true }); } catch { /* 已销毁 */ }
  }
}
