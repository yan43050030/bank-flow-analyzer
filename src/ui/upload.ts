// 阵容收集：通关的冠军阵容、高难度擂台 / 首领战赢下时的阵容，先存在本机队列里。
// 配好上传地址后自动匿名上传（只有阵容、难度、版本号，没有任何个人信息）；
// 没配好时可以在「冠军阵容」页一键导出成一段收集码，发给开发者。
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

/** 测试一个收集服务器地址：能打开首页并返回正确名字才算通 */
export async function testEndpoint(url: string): Promise<string | null> {
  const u = url.trim().replace(/\/$/, '');
  if (!/^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(u)) return '地址要以 https:// 开头，例如 https://hdqx-lineups.xxx.workers.dev';
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(u + '/', { signal: ctl.signal });
    clearTimeout(timer);
    const j = (await r.json()) as { ok?: boolean; name?: string };
    return j.ok && j.name === '荒灯棋匣阵容收集' ? null : '打开了，但不是阵容收集服务（检查第 4 步代码是否粘贴完整并点了部署）';
  } catch {
    return '连不上这个地址：检查地址是否拼对；如果在国内用手机流量也打不开，说明 workers.dev 被拦了，需要按说明第 8 步绑定自己的域名';
  }
}

/** 本机自己配置的地址（优先于内置地址） */
export function setLocalEndpoint(url: string) {
  try { if (url) localStorage.setItem('hdqx-upload-url', url.trim().replace(/\/$/, '')); else localStorage.removeItem('hdqx-upload-url'); } catch { /* 忽略 */ }
}

export function uploadEndpoint(): string {
  try { return localStorage.getItem('hdqx-upload-url') || LINEUP_ENDPOINT; } catch { return LINEUP_ENDPOINT; }
}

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
/** 有网、配了地址就把队列发出去；失败留着下次再发 */
export async function flushLineups() {
  const url = uploadEndpoint();
  if (!url || flushing || !navigator.onLine) return;
  const q = lineupQueue();
  if (!q.length) return;
  flushing = true;
  try {
    const batch = q.slice(0, 30);
    // 国内网络可能拦截：15 秒没响应就放弃，阵容留在本机下次再传
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(url.replace(/\/$/, '') + '/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: batch }), signal: ctl.signal }).finally(() => clearTimeout(timer));
    if (r.ok) {
      write(QKEY, lineupQueue().slice(batch.length));
      write(SENT, lineupSent() + batch.length);
    }
  } catch { /* 离线，下次再说 */ } finally {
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
