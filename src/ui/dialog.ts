// 游戏风格的确认框：替代浏览器自带的 confirm()（自带的又丑又会被安卓 WebView 改成英文按钮）。
// 用法和 confirm 一样同步返回：第一次返回 false 并弹出确认框；玩家点「确定」后，自动把刚才点的按钮再点一次，
// 这一次返回 true。所以调用处只要把 confirm(...) 换成 gameConfirm(...)，不用改成异步。
let lastClick: HTMLElement | null = null;
let approved: { el: HTMLElement; msg: string } | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { if (!(e.target as HTMLElement)?.closest?.('.gdlg')) lastClick = e.target as HTMLElement; }, true);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const DANGER = /删除|清除|清空|拆解|覆盖|恢复默认|恢复成|无法恢复/;

export function gameConfirm(msg: string): boolean {
  if (approved && approved.msg === msg && lastClick && (approved.el === lastClick || approved.el.contains(lastClick))) {
    approved = null;
    return true;
  }
  const el = lastClick;
  // 不是点按钮触发的（例如键盘、代码调用）：退回浏览器自带的确认框
  if (!el || typeof document === 'undefined') return confirm(msg);
  showDialog(msg, DANGER.test(msg)).then((ok) => {
    if (!ok || !el.isConnected) return;
    approved = { el, msg };
    lastClick = el;
    el.click();
    approved = null;
  });
  return false;
}

/** 弹一个确认框，返回玩家选了确定还是取消 */
export function showDialog(msg: string, danger = false, okLabel = '确定', cancelLabel = '取消'): Promise<boolean> {
  document.querySelector('.gdlg')?.remove();
  const [head, ...rest] = msg.split('\n');
  const box = document.createElement('div');
  box.className = 'gdlg';
  box.innerHTML = `<div class="gdlg-panel${danger ? ' danger' : ''}" role="dialog" aria-modal="true">
    <div class="gdlg-ribbon"><span>${danger ? '请再确认' : '提示'}</span></div>
    <p class="gdlg-msg"><b>${esc(head)}</b>${rest.length ? `<small>${esc(rest.join('\n'))}</small>` : ''}</p>
    <div class="gdlg-btns"><button class="gdlg-no">${esc(cancelLabel)}</button><button class="gdlg-ok">${esc(okLabel)}</button></div>
  </div>`;
  document.body.appendChild(box);
  return new Promise((resolve) => {
    const done = (v: boolean) => {
      box.classList.add('out');
      setTimeout(() => box.remove(), 140);
      document.removeEventListener('keydown', key);
      resolve(v);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') done(false); else if (e.key === 'Enter') done(true); };
    document.addEventListener('keydown', key);
    box.querySelector('.gdlg-ok')!.addEventListener('click', () => done(true));
    box.querySelector('.gdlg-no')!.addEventListener('click', () => done(false));
    box.addEventListener('click', (e) => { if (e.target === box) done(false); });
    (box.querySelector('.gdlg-ok') as HTMLElement).focus();
  });
}
