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
  // 横屏（平板横放 / 手机横屏 / 电脑宽窗口）：局内改成左右两栏，左边地图 / 商店，右边棋盘
  // 1.15：折叠屏展开横放（约 1104×884）也算横屏
  const land = w / h >= 1.15 && w >= 640 && h <= 1100;
  app.classList.toggle('land', land);
  let nk = 1;
  if (land) {
    nk = Math.max(0.5, Math.min(1.6, Math.min(h / 600, w / 980)));
    if (Math.abs(nk - 1) < 0.04) nk = 1;
  } else if (phone) {
    // 折叠屏外屏等特别窄的手机（< 360）：按 360 宽排版再整体缩小，避免地图节点挤在一起
    if (w < MIN_W) nk = w / MIN_W;
  } else {
    nk = Math.min(h / BASE_H, w / MIN_W);
    nk = Math.max(0.5, Math.min(1.6, nk));
    if (Math.abs(nk - 1) < 0.04) nk = 1;
  }
  k = nk;
  const H = h / k;
  // v2.8.1：竖屏也铺满整个宽度（折叠屏内屏、平板竖放不再是中间一条），内容在里面居中
  const W = land ? Math.min(1280, w / k) : w / k;
  app.classList.toggle('wide', !land && W > MAX_W + 8);
  const root = document.documentElement.style;
  root.setProperty('--vh', H / 100 + 'px');
  // 按宽度算的尺寸（棋盘格子等）最多按 560 宽算；横屏时按右栏宽度算
  root.setProperty('--vw', (land ? Math.min(600, W * 0.48) : Math.min(MAX_W, W)) / 100 + 'px');
  root.setProperty('--ui-k', String(k));
  if (k === 1 && !land) {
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
