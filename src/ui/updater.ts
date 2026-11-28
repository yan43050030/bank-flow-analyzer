// 联网增量升级（仅安卓 App 内生效，网页版本身就是最新的）
// 更新包放在 GitHub 仓库的 ota 分支，经 jsDelivr CDN 分发。
// 每个文件按 SHA-256 比对，只下载内容变化的文件。
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const APP_VERSION = __APP_VERSION__;
/** 原生外壳版本：只有新增原生插件、改权限等需要重装 APK 时才加 1 */
export const NATIVE_VERSION = 1;

const REPO = 'yan43050030/bank-flow-analyzer';
const LATEST_URLS = [
  `https://cdn.jsdelivr.net/gh/${REPO}@ota/latest.json`,
  `https://fastly.jsdelivr.net/gh/${REPO}@ota/latest.json`,
  `https://raw.githubusercontent.com/${REPO}/ota/latest.json`,
];

export interface OtaFile {
  file_name: string;
  file_hash: string;
  download_url: string;
  size: number;
}

export interface Latest {
  version: string;
  notes: string[];
  minNative: number;
  apkUrl?: string;
  date: string;
  manifest: OtaFile[];
}

export interface UpdateInfo {
  latest: Latest;
  needApk: boolean; // 需要重新安装 APK
  changedFiles: number;
  changedBytes: number;
  totalBytes: number;
}

export const isNative = () => Capacitor.isNativePlatform();

/** 版本号比较：a > b 返回正数 */
export function cmpVersion(a: string, b: string) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** 启动时告诉插件"这个版本能正常运行"，否则插件会自动回滚到上一个可用版本 */
export async function markAppReady() {
  if (!isNative()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    /* 忽略 */
  }
}

async function fetchJson<T>(url: string, ms = 8000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** 当前包内文件的指纹清单（构建时生成 ota-manifest.json） */
async function currentHashes(): Promise<Set<string>> {
  try {
    const list = await fetchJson<{ file_hash: string }[]>('ota-manifest.json', 3000);
    return new Set(list.map((f) => f.file_hash));
  } catch {
    return new Set();
  }
}

/** 检查更新：有新版本返回更新信息，否则返回 null。网络失败会抛错 */
export async function checkUpdate(): Promise<UpdateInfo | null> {
  // 同时问所有地址，取版本号最高的（某个 CDN 缓存没刷新时也能发现新版本）
  const results = await Promise.allSettled(LATEST_URLS.map((u) => fetchJson<Latest>(u)));
  let latest: Latest | null = null;
  let lastErr: unknown;
  for (const r of results) {
    if (r.status === 'rejected') lastErr = r.reason;
    else if (r.value?.version && (!latest || cmpVersion(r.value.version, latest.version) > 0)) latest = r.value;
  }
  if (!latest) throw lastErr ?? new Error('无法连接更新服务器');
  if (cmpVersion(latest.version, APP_VERSION) <= 0) return null;
  const have = await currentHashes();
  const changed = latest.manifest.filter((f) => !have.has(f.file_hash));
  return {
    latest,
    needApk: latest.minNative > NATIVE_VERSION,
    changedFiles: changed.length,
    changedBytes: changed.reduce((n, f) => n + f.size, 0),
    totalBytes: latest.manifest.reduce((n, f) => n + f.size, 0),
  };
}

/** 下载并应用更新；完成后 App 会自动重新加载到新版本 */
export async function applyUpdate(info: UpdateInfo, onProgress: (pct: number) => void) {
  const sub = await CapacitorUpdater.addListener('download', (e) => onProgress(Math.round(e.percent)));
  try {
    const bundle = await CapacitorUpdater.download({
      url: LATEST_URLS[0], // 有 manifest 时只按清单逐个下载，url 不会被使用
      version: info.latest.version,
      manifest: info.latest.manifest.map(({ file_name, file_hash, download_url }) => ({ file_name, file_hash, download_url })),
    });
    await CapacitorUpdater.set(bundle);
  } finally {
    await sub.remove();
  }
}

export function fmtBytes(n: number) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}
