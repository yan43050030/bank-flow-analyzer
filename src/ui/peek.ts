// 长按预览：按住商店 / 奖励里的伙伴卡片，弹出放大的卡片说明；松手就收起（不用再点关闭）
import type { Star } from '../core/types';
import { detailHTML } from './components';

const HOLD_MS = 380;

export function installPeek(root: HTMLElement) {
  let timer = 0;
  let start: { x: number; y: number } | null = null;
  let shown: HTMLElement | null = null;
  let swallowClick = false;

  const cancel = () => {
    clearTimeout(timer);
    start = null;
  };
  const hide = () => {
    cancel();
    shown?.remove();
    shown = null;
  };

  root.addEventListener('pointerdown', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.mcard[data-def]');
    if (!card || e.button > 0 || (e.target as HTMLElement).closest('button.btn')) return;
    start = { x: e.clientX, y: e.clientY };
    timer = window.setTimeout(() => {
      shown = document.createElement('div');
      shown.className = 'peek';
      shown.innerHTML = `<div class="peek-card">${detailHTML(card.dataset.def!, Number(card.dataset.star ?? 1) as Star)}</div>`;
      document.body.appendChild(shown);
      swallowClick = true;
      navigator.vibrate?.(12);
    }, HOLD_MS);
  });
  window.addEventListener('pointermove', (e) => {
    if (start && !shown && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  window.addEventListener('pointerup', hide);
  window.addEventListener('pointercancel', hide);
  // 长按松手后浏览器还会补一个 click：吞掉，避免又打开详情页 / 买下
  root.addEventListener('click', (e) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // 长按时不要弹出系统菜单
  root.addEventListener('contextmenu', (e) => {
    if ((e.target as HTMLElement).closest('.mcard[data-def]')) e.preventDefault();
  });
}
