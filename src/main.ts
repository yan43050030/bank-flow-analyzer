import './style.css';
import { App } from './ui/app';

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
