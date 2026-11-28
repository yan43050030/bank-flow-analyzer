import './style.css';
import { App } from './ui/app';
import { IMAGES } from './data/images';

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

// 界面底板贴图（有图片时生效）
for (const k of ['ui_board', 'ui_bench']) if (IMAGES[k]) document.documentElement.style.setProperty('--' + k.replace('_', '-'), `url('${IMAGES[k]}')`);

const root = document.getElementById('app')!;
new App(root);

// 阻止双击缩放
let lastTouch = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    if (now - lastTouch < 300) e.preventDefault();
    lastTouch = now;
  },
  { passive: false },
);
