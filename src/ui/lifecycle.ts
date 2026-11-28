// 原生 App 前后台事件（需要新版安装包里的 @capacitor/app 插件；旧安装包没有时自动跳过，靠网页事件兜底）
import { Capacitor } from '@capacitor/core';

export async function watchAppState(onPause: () => void, onResume: () => void) {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('App')) return;
  try {
    const { App } = await import('@capacitor/app');
    await App.addListener('pause', onPause);
    await App.addListener('resume', onResume);
    await App.addListener('appStateChange', (s) => (s.isActive ? onResume() : onPause()));
  } catch {
    /* 旧安装包没有这个插件 */
  }
}

// ───────── 屏幕常亮（游戏开着时不自动熄屏） ─────────
type Sentinel = { release: () => Promise<void>; addEventListener: (t: string, f: () => void) => void };
let sentinel: Sentinel | null = null;
let wantAwake = false;

async function requestLock() {
  const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
  if (!wantAwake || !wl || sentinel || document.visibilityState !== 'visible') return;
  try {
    sentinel = await wl.request('screen');
    sentinel.addEventListener('release', () => (sentinel = null));
  } catch {
    sentinel = null; // 浏览器不支持或被拒绝：安装包里另有原生的常亮设置
  }
}

export function setKeepAwake(on: boolean) {
  wantAwake = on;
  if (on) void requestLock();
  else if (sentinel) {
    void sentinel.release().catch(() => {});
    sentinel = null;
  }
}

// 切回前台 / 点一下屏幕时重新申请（系统会在后台时自动释放）
document.addEventListener('visibilitychange', () => void requestLock());
document.addEventListener('pointerdown', () => void requestLock(), { passive: true });
