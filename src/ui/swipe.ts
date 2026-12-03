// 通用左右滑动：手指（或鼠标）横向划过超过一段距离就翻页；竖向滚动不受影响。
// dir = 1 表示往左划（看下一个），-1 表示往右划（看上一个）。
export function bindSwipe(el: HTMLElement, onSwipe: (dir: 1 | -1) => void, min = 45) {
  let x0 = 0, y0 = 0, id = -1, t0 = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = performance.now();
  }, { passive: true });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.3 || performance.now() - t0 > 900) return;
    // 划动后浏览器还会补一个 click：吞掉它，免得误点到卡片 / 按钮
    const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
    el.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => el.removeEventListener('click', eat, { capture: true }), 350);
    onSwipe(dx < 0 ? 1 : -1);
  };
  el.addEventListener('pointerup', end);
  // 触屏上横向划动可能被浏览器当成手势取消掉 pointer：用 touchend 兜底
  el.addEventListener('pointercancel', (e) => { if (e.pointerId === id) id = -2; });
  el.addEventListener('touchend', (e) => {
    if (id !== -2) return;
    id = -1;
    const t = e.changedTouches[0];
    const dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) >= min && Math.abs(dx) >= Math.abs(dy) * 1.3) onSwipe(dx < 0 ? 1 : -1);
  }, { passive: true });
  el.classList.add('swipeable');
}
