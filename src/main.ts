import './fonts/fonts.css';
import './style.css';
import { App } from './ui/app';
import { IMAGES } from './data/images';
import { applyImageAliases } from './data/imageAliases';
import { initFit } from './ui/scale';

applyImageAliases();

// 图标填充用的渐变（按种族 / 品质着色）
const GRADS: Record<string, [string, string]> = {
  'g-beast': ['#fff4dc', '#e8b06a'],
  'g-dragon': ['#fff1c4', '#ff8a3c'],
  'g-mech': ['#f1f7ff', '#8fb4d8'],
  'g-plant': ['#f4ffe0', '#7fd36a'],
  'g-spirit': ['#f6ecff', '#a98cf0'],
  'g-gold': ['#fff6c8', '#e7a93a'],
  'g-silver': ['#ffffff', '#b9c6d6'],
  'g-hero': ['#fff6dc', '#f0b54d'],
  'g-enemy': ['#ffe2dc', '#e0675a'],
};
const defs = Object.entries(GRADS)
  .map(([id, [a, b]]) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`)
  .join('');
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`);

// 第二批界面素材（边框 / 按钮 / 丝带等）：有图片时给页面加上 has-<名字> 和 CSS 变量，样式自动切换成贴图
for (const k of ['ui_frame_panel', 'ui_frame_card1', 'ui_frame_card2', 'ui_frame_card3', 'ui_btn_gold', 'ui_btn_stone', 'ui_btn_red', 'ui_ribbon', 'ui_divider', 'ui_hud_plate', 'ui_node_frame']) {
  if (!IMAGES[k]) continue;
  document.documentElement.style.setProperty('--' + k.replace(/_/g, '-'), `url('${new URL(IMAGES[k], location.href).href}')`);
  document.documentElement.classList.add('has-' + k.replace(/_/g, '-'));
}

// 界面底板贴图（有图片时生效）
for (const k of ['ui_board', 'ui_bench']) if (IMAGES[k]) document.documentElement.style.setProperty('--' + k.replace('_', '-'), `url('${new URL(IMAGES[k], location.href).href}')`);

// 弹窗底图：用奇遇场景，压暗后当纹理
const modalBg = IMAGES.bg_event ?? IMAGES.bg_map;
if (modalBg) document.documentElement.style.setProperty('--modal-bg', `url('${new URL(modalBg, location.href).href}')`);
if (IMAGES.bg_title) document.documentElement.style.setProperty('--page-bg', `url('${new URL(IMAGES.bg_title, location.href).href}')`);

const root = document.getElementById('app')!;
initFit(root);
new App(root);
