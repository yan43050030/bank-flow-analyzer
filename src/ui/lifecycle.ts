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
