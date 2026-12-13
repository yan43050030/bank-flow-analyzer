// 阵容收集：通关的冠军阵容、高难度擂台 / 首领战赢下时的阵容，先存在本机队列里。
// 配好上传地址后自动匿名上传（只有阵容、难度、版本号，没有任何个人信息）；
// 没配好时可以在「冠军阵容」页一键导出成一段收集码，发给开发者。
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { APP_VERSION } from './updater';

/** 收集服务器地址（Cloudflare Worker，见 docs/lineup-upload.md）。空 = 只存本机 */
export const LINEUP_ENDPOINT = 'https://hdqx-lineups.yan-1118.workers.dev';

export interface LineupItem {
  kind: 'champion' | 'stage';
  /** 冠军：阵容码；关卡：阵容 JSON */
  code?: string;
  ghost?: unknown;
  difficulty: string;
  mode: string;
  /** 第几段 / 第几座擂台、哪种战斗 */
  segment?: number;
  arena?: number;
  node?: string;
  v: string;
  t: number;
}

const QKEY = 'hdqx-lineup-queue';
const SENT = 'hdqx-lineup-sent';
const BATCH_PREFIX = 'HDQXB1:';

const read = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 存储满 */ } };

const K1 = 'hdqx-upload-url';
const K2 = 'hdqx-upload-url2';

/** 局域网内网地址（192.168/16、10/8、172.16/12）：允许 http，供家里的中转服务用 */
export function isLanHost(host: string): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

type Desk = { lanRequest?: (r: { url: string; method: string; body?: string }) => Promise<{ status: number; text: string }> };

/**
 * 发请求：https 直接 fetch；局域网 http 地址在网页里会被浏览器当成「混合内容」拦下，
 * 所以手机版走原生网络请求，电脑版交给外壳代发（需要新外壳 / 新安装包）
 */
async function send(url: string, method: 'GET' | 'POST', body: string | undefined, ms: number): Promise<{ ok: boolean; text: string }> {
  const lanHttp = url.startsWith('http://') && isLanHost(new URL(url).hostname);
  if (lanHttp && Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.request({ url, method, headers: body ? { 'Content-Type': 'application/json' } : {}, data: body ? JSON.parse(body) : undefined, connectTimeout: ms, readTimeout: ms, responseType: 'text' });
    return { ok: r.status >= 200 && r.status < 300, text: typeof r.data === 'string' ? r.data : JSON.stringify(r.data) };
  }
  const desk = (window as unknown as { hdqxDesktop?: Desk }).hdqxDesktop;
  if (lanHttp && desk?.lanRequest) {
    const r = await desk.lanRequest({ url, method, body });
    return { ok: r.status >= 200 && r.status < 300, text: r.text };
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body, signal: ctl.signal });
    return { ok: r.ok, text: await r.text() };
  } finally {
    clearTimeout(timer);
  }
}

/** 地址格式检查：https 任意域名，或 http 的内网地址（可带端口）；不合格返回原因 */
export function checkEndpointUrl(url: string): string | null {
  const u = url.trim().replace(/\/$/, '');
  let p: URL;
  try { p = new URL(u); } catch { return '地址格式不对，例如 https://hdqx-lineups.xxx.workers.dev 或 http://192.168.1.10:8898'; }
  if (p.protocol === 'https:') return null;
  if (p.protocol === 'http:' && isLanHost(p.hostname)) return null;
  return '地址要以 https:// 开头；只有局域网内网地址（192.168.x.x、10.x.x.x、172.16～31.x.x）可以用 http://';
}

/** 测试一个收集服务器地址：能打开首页并返回正确名字才算通 */
export async function testEndpoint(url: string): Promise<string | null> {
  const u = url.trim().replace(/\/$/, '');
  const bad = checkEndpointUrl(u);
  if (bad) return bad;
  try {
    const r = await send(u + '/', 'GET', undefined, 8000);
    const j = JSON.parse(r.text) as { ok?: boolean; name?: string };
    return j.ok && j.name === '荒灯棋匣阵容收集' ? null : '打开了，但不是阵容收集服务（检查第 4 步代码是否粘贴完整并点了部署）';
  } catch {
    return isLanHost(new URL(u).hostname)
      ? '连不上这个局域网地址：确认手机和中转服务在同一个 Wi-Fi、服务已启动、端口没拼错'
      : '连不上这个地址：检查地址是否拼对；如果在国内用手机流量也打不开，说明 workers.dev 被拦了，可以再填一个备用地址';
  }
}

const getKey = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const setKey = (k: string, url: string) => {
  try { if (url) localStorage.setItem(k, url.trim().replace(/\/$/, '')); else localStorage.removeItem(k); } catch { /* 忽略 */ }
};

/** 本机自己配置的主地址（优先于内置地址） */
export function setLocalEndpoint(url: string) { setKey(K1, url); }
/** 本机备用地址（例如家里局域网的中转服务） */
export function setBackupEndpoint(url: string) { setKey(K2, url); }
export const localEndpoint = () => getKey(K1);
export const backupEndpoint = () => getKey(K2);
/** 恢复默认：清掉本机的主地址和备用地址，回到内置地址 */
export function resetEndpoints() { setKey(K1, ''); setKey(K2, ''); }

/** 上传地址列表，按顺序轮试：默认（本机主地址或内置地址）在前，备用在后 */
export function uploadEndpoints(): string[] {
  const list = [getKey(K1) || LINEUP_ENDPOINT, getKey(K2)].filter(Boolean).map((u) => u.replace(/\/$/, ''));
  return [...new Set(list)];
}

/** 当前默认地址（显示用） */
export function uploadEndpoint(): string { return uploadEndpoints()[0] ?? ''; }

/** 待上传 / 待导出的阵容 */
export const lineupQueue = () => read<LineupItem[]>(QKEY, []);
/** 已上传过的数量（只用于显示） */
export const lineupSent = () => read<number>(SENT, 0);

export function queueLineup(item: Omit<LineupItem, 'v' | 't'>, enabled: boolean) {
  if (!enabled) return;
  const q = lineupQueue();
  q.push({ ...item, v: APP_VERSION, t: Date.now() });
  write(QKEY, q.slice(-200));
  void flushLineups();
}

let flushing = false;
/** 发一批到某个地址：15 秒没响应或非 200 都算失败 */
async function postBatch(url: string, batch: LineupItem[]): Promise<boolean> {
  try {
    return (await send(url + '/submit', 'POST', JSON.stringify({ items: batch }), 15000)).ok;
  } catch {
    return false;
  }
}

/** 有网、配了地址就把队列发出去：先默认地址，失败再试备用；任一成功就销账，全失败留着下次再发 */
export async function flushLineups() {
  const urls = uploadEndpoints();
  if (!urls.length || flushing || !navigator.onLine) return;
  const q = lineupQueue();
  if (!q.length) return;
  flushing = true;
  try {
    const batch = q.slice(0, 30);
    for (const url of urls) {
      if (await postBatch(url, batch)) {
        write(QKEY, lineupQueue().slice(batch.length));
        write(SENT, lineupSent() + batch.length);
        break;
      }
    }
  } finally {
    flushing = false;
  }
}

/** 把队列打包成一段收集码（发给开发者） */
export function exportLineups(): string {
  const bytes = new TextEncoder().encode(JSON.stringify(lineupQueue()));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return BATCH_PREFIX + btoa(bin);
}

/** 导出后清空（确认对方收到后再点） */
export function clearLineupQueue(n: number) {
  write(QKEY, lineupQueue().slice(n));
  write(SENT, lineupSent() + n);
}

export function decodeLineupBatch(code: string): LineupItem[] | null {
  const s = code.trim();
  if (!s.startsWith(BATCH_PREFIX)) return null;
  try {
    const bin = atob(s.slice(BATCH_PREFIX.length));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as LineupItem[];
  } catch {
    return null;
  }
}
