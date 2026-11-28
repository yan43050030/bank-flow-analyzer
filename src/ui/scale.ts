// 窗口自适应：手机按原尺寸；电脑浏览器 / 平板把游戏当成一个竖屏"手机画面"，按窗口大小整体缩放
let k = 1;
/** 当前缩放倍数（坐标换算用：屏幕像素 ÷ k = 游戏内像素） */
export const uiK = () => k;

const BASE_H = 860; // 设计高度
const MIN_W = 360; // 游戏画面最窄宽度
const MAX_W = 560;

export function fitApp(app: HTMLElement) {
  const w = window.innerWidth, h = window.innerHeight;
  const phone = matchMedia('(pointer: coarse)').matches && w < 620;
  let nk = 1;
  if (!phone) {
    nk = Math.min(h / BASE_H, w / MIN_W);
    nk = Math.max(0.5, Math.min(1.6, nk));
    if (Math.abs(nk - 1) < 0.04) nk = 1;
  }
  k = nk;
  const H = h / k;
  const W = Math.min(MAX_W, w / k);
  const root = document.documentElement.style;
  root.setProperty('--vh', H / 100 + 'px');
  root.setProperty('--vw', W / 100 + 'px');
  root.setProperty('--ui-k', String(k));
  if (k === 1) {
    app.classList.remove('scaled');
    app.style.cssText = '';
    return;
  }
  app.classList.add('scaled');
  app.style.width = W + 'px';
  app.style.height = H + 'px';
  app.style.left = (w - W * k) / 2 + 'px';
  app.style.top = '0px';
  app.style.transform = `scale(${k})`;
}

export function initFit(app: HTMLElement) {
  fitApp(app);
  let t = 0;
  const on = () => {
    cancelAnimationFrame(t);
    t = requestAnimationFrame(() => fitApp(app));
  };
  window.addEventListener('resize', on);
  window.visualViewport?.addEventListener('resize', on);
}
