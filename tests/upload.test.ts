import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkEndpointUrl, flushLineups, isLanHost, lineupQueue, lineupSent, LINEUP_ENDPOINT, resetEndpoints, setBackupEndpoint, setLocalEndpoint, testEndpoint, uploadEndpoints } from '../src/ui/upload';

const store: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('window', {});
});
afterEach(() => vi.unstubAllGlobals());

describe('阵容收集双地址', () => {
  it('内网 http 地址通过格式检查，公网 http 不行', () => {
    expect(isLanHost('192.168.123.14')).toBe(true);
    expect(isLanHost('10.1.2.3')).toBe(true);
    expect(isLanHost('172.20.0.1')).toBe(true);
    expect(isLanHost('172.32.0.1')).toBe(false);
    expect(checkEndpointUrl('http://192.168.123.14:8898')).toBeNull();
    expect(checkEndpointUrl('https://x.workers.dev')).toBeNull();
    expect(checkEndpointUrl('http://example.com')).not.toBeNull();
    expect(checkEndpointUrl('http://8.8.8.8')).not.toBeNull();
  });

  it('地址列表：默认在前、备用在后；恢复默认清掉两个', () => {
    expect(uploadEndpoints()).toEqual([LINEUP_ENDPOINT]);
    setBackupEndpoint('http://192.168.123.14:8898/');
    expect(uploadEndpoints()).toEqual([LINEUP_ENDPOINT, 'http://192.168.123.14:8898']);
    setLocalEndpoint('https://mine.example.com');
    expect(uploadEndpoints()[0]).toBe('https://mine.example.com');
    resetEndpoints();
    expect(uploadEndpoints()).toEqual([LINEUP_ENDPOINT]);
  });

  it('默认失败就试备用，成功后出队销账', async () => {
    setBackupEndpoint('http://192.168.123.14:8898');
    store['hdqx-lineup-queue'] = JSON.stringify(Array.from({ length: 35 }, (_, i) => ({ kind: 'stage', difficulty: 'hard', mode: 'classic', v: 'x', t: i })));
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url);
      return { ok: url.startsWith('http://192.168'), text: async () => '' } as Response;
    }));
    await flushLineups();
    expect(calls).toEqual([LINEUP_ENDPOINT + '/submit', 'http://192.168.123.14:8898/submit']);
    expect(lineupQueue().length).toBe(5);
    expect(lineupSent()).toBe(30);
  });

  it('两条都失败：队列不动', async () => {
    setBackupEndpoint('http://192.168.123.14:8898');
    store['hdqx-lineup-queue'] = JSON.stringify([{ kind: 'stage', difficulty: 'hard', mode: 'classic', v: 'x', t: 1 }]);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await flushLineups();
    expect(lineupQueue().length).toBe(1);
  });

  it('测试局域网地址：健康检查标准不变', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => JSON.stringify({ ok: true, name: '荒灯棋匣阵容收集' }) }) as Response));
    expect(await testEndpoint('http://192.168.123.14:8898')).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => JSON.stringify({ ok: true, name: 'other' }) }) as Response));
    expect(await testEndpoint('http://192.168.123.14:8898')).not.toBeNull();
  });
});
