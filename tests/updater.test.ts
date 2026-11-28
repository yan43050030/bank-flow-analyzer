import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_VERSION, checkUpdate, cmpVersion } from '../src/ui/updater';


const file = (name: string, hash: string, size: number) => ({ file_name: name, file_hash: hash, size, download_url: 'https://cdn/x/' + name });

function mockFetch(latest: unknown, local: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = url.startsWith('ota-manifest.json') ? local : latest;
    return { ok: true, json: async () => body } as Response;
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe('联网升级', () => {
  it('版本号比较', () => {
    expect(cmpVersion('0.5.1', '0.5.0')).toBeGreaterThan(0);
    expect(cmpVersion('0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(cmpVersion('0.5.0', '0.5.0')).toBe(0);
    expect(cmpVersion('0.4.9', '0.5.0')).toBeLessThan(0);
  });

  it('只统计指纹变化的文件（增量）', async () => {
    mockFetch(
      { version: '9.0.0', notes: ['x'], minNative: 1, date: '', manifest: [file('index.html', 'h1', 500), file('art/a.webp', 'same', 40000), file('assets/app.js', 'new', 300000)] },
      [{ file_hash: 'h1' }, { file_hash: 'same' }, { file_hash: 'old' }],
    );
    const info = await checkUpdate();
    expect(info).not.toBeNull();
    expect(info!.changedFiles).toBe(1);
    expect(info!.changedBytes).toBe(300000);
    expect(info!.totalBytes).toBe(340500);
    expect(info!.needApk).toBe(false);
  });

  it('需要更新原生外壳时提示重装 APK', async () => {
    mockFetch({ version: '9.0.0', notes: [], minNative: 99, date: '', manifest: [] }, []);
    expect((await checkUpdate())!.needApk).toBe(true);
  });

  it('没有新版本返回 null', async () => {
    mockFetch({ version: APP_VERSION, notes: [], minNative: 1, date: '', manifest: [] }, []);
    expect(await checkUpdate()).toBeNull();
  });
});
