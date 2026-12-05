// 联网增量升级（仅安卓 App 内生效，网页版本身就是最新的）
// 更新包放在 GitHub 仓库的 ota 分支，经 jsDelivr CDN 分发。
// 每个文件按 SHA-256 比对，只下载内容变化的文件。
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const APP_VERSION = __APP_VERSION__;
/** 原生外壳版本：只有新增原生插件、改权限等需要重装 APK 时才加 1 */
export const NATIVE_VERSION = 1;

const REPO = 'yan43050030/bank-flow-analyzer';
/** jsDelivr 的几个镜像节点：国内网络下不同节点快慢差别很大，下载前先测速挑最快的 */
const JSD = ['gcore.jsdelivr.net', 'testingcf.jsdelivr.net', 'quantil.jsdelivr.net', 'fastly.jsdelivr.net', 'cdn.jsdelivr.net'];
/** GitHub 加速代理（国内 jsDelivr 不通时用）：地址形如 https://代理/https://raw.githubusercontent.com/... */
const GH_PROXIES = ['ghfast.top', 'gh-proxy.com'];
/** 全部下载线路：jsDelivr 各节点 + GitHub 加速代理 + GitHub 原始地址（开了代理 / 海外网络能用） */
export const MIRRORS = [...JSD, ...GH_PROXIES, 'raw.githubusercontent.com'];
const rawUrl = (ref: string, file: string) => `https://raw.githubusercontent.com/${REPO}/${ref}/${file}`;
/** 把一个 jsDelivr 地址换成指定线路 */
export function routeUrl(url: string, host: string) {
  const m = /^https:\/\/[^/]+\/gh\/([^@]+)@([^/]+)\/(.+)$/.exec(url);
  if (!m) return url;
  if (host.endsWith('jsdelivr.net')) return `https://${host}/gh/${m[1]}@${m[2]}/${m[3]}`;
  const raw = `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
  return host === 'raw.githubusercontent.com' ? raw : `https://${host}/${raw}`;
}
const LATEST_URLS = [
  ...JSD.map((h) => `https://${h}/gh/${REPO}@ota/latest.json`),
  ...GH_PROXIES.map((h) => `https://${h}/${rawUrl('ota', 'latest.json')}`),
  rawUrl('ota', 'latest.json'),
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

/**
 * CDN 上 "@ota" 这个分支名最多会缓存 12 小时。先问 GitHub 接口 ota 分支最新提交，
 * 再按提交号从 CDN 取 latest.json（提交号地址永远是新的）。
 */
async function latestBySha(): Promise<Latest | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  let sha = '';
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/commits/ota`, { headers: { Accept: 'application/vnd.github.sha' }, cache: 'no-store', signal: ctl.signal });
    if (r.ok) sha = (await r.text()).trim();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
  if (!/^[0-9a-f]{40}$/.test(sha)) return null;
  for (const host of ['gcore.jsdelivr.net', 'cdn.jsdelivr.net', ...GH_PROXIES, 'testingcf.jsdelivr.net']) {
    try {
      return await fetchJson<Latest>(routeUrl(`https://cdn.jsdelivr.net/gh/${REPO}@${sha}/latest.json`, host), 8000);
    } catch {
      /* 换下一个节点 */
    }
  }
  return null;
}

/** 检查更新：有新版本返回更新信息，否则返回 null。网络失败会抛错 */
/** 网页版用：只查最新版本号（不下载） */
export async function latestVersion(): Promise<string | null> {
  const results = await Promise.allSettled([...LATEST_URLS.map((u) => fetchJson<Latest>(u)), latestBySha()]);
  let v: string | null = null;
  for (const r of results) if (r.status === 'fulfilled' && r.value?.version && (!v || cmpVersion(r.value.version, v) > 0)) v = r.value.version;
  return v;
}
export const isNewer = (v: string) => cmpVersion(v, APP_VERSION) > 0;
export const RELEASES_URL = 'https://github.com/yan43050030/bank-flow-analyzer/releases/latest';

export async function checkUpdate(): Promise<UpdateInfo | null> {
  // 同时问所有地址，取版本号最高的（某个 CDN 缓存没刷新时也能发现新版本）
  const results = await Promise.allSettled(LATEST_URLS.map((u) => fetchJson<Latest>(u)));
  let latest: Latest | null = null;
  let lastErr: unknown;
  for (const r of results) {
    if (r.status === 'rejected') lastErr = r.reason;
    else if (r.value?.version && (!latest || cmpVersion(r.value.version, latest.version) > 0)) latest = r.value;
  }
  // 再按 GitHub 上的最新提交号取一次（不受 CDN 分支缓存影响）
  const fresh = await latestBySha();
  if (fresh?.version && (!latest || cmpVersion(fresh.version, latest.version) > 0)) latest = fresh;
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

const withHost = routeUrl;

/**
 * 测速：每个镜像下载同一个文件（选一个 100KB 以上的变化文件），按完成时间排序。
 * 返回从快到慢的可用镜像列表（都失败时返回默认顺序）。
 */
export async function rankMirrors(info: UpdateInfo, ms = 12000): Promise<{ host: string; secs: number }[]> {
  const have = await currentHashes();
  const changed = info.latest.manifest.filter((f) => !have.has(f.file_hash));
  const sample = [...changed].sort((a, b) => Math.abs(a.size - 300_000) - Math.abs(b.size - 300_000))[0] ?? info.latest.manifest[0];
  const results = await Promise.all(
    MIRRORS.map(async (host) => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), ms);
      const t0 = performance.now();
      try {
        const r = await fetch(withHost(sample.download_url, host) + '?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
        if (!r.ok) throw new Error();
        await r.arrayBuffer();
        return { host, secs: (performance.now() - t0) / 1000 };
      } catch {
        return { host, secs: Infinity };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  const ok = results.filter((r) => Number.isFinite(r.secs)).sort((a, b) => a.secs - b.secs);
  return ok.length ? ok : MIRRORS.map((host) => ({ host, secs: Infinity }));
}

/**
 * 下载并应用更新；完成后 App 会自动重新加载到新版本。
 * host：用哪个镜像下载。attempt：第几次尝试——换线路重试时用不同的版本标记，
 * 避免被上一次卡住的下载任务挡住（插件会复用已经下载好的文件）。
 */
export async function applyUpdate(info: UpdateInfo, onProgress: (pct: number) => void, host = MIRRORS[0], attempt = 0) {
  const sub = await CapacitorUpdater.addListener('download', (e) => onProgress(Math.round(e.percent)));
  try {
    const bundle = await CapacitorUpdater.download({
      url: LATEST_URLS[0], // 有 manifest 时只按清单逐个下载，url 不会被使用
      version: attempt ? `${info.latest.version}-r${attempt}` : info.latest.version,
      manifest: info.latest.manifest.map(({ file_name, file_hash, download_url }) => ({ file_name, file_hash, download_url: withHost(download_url, host) })),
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
