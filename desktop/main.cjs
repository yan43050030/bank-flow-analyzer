// 荒灯棋匣 电脑版（Electron）：把打包好的网页版装进一个窗口，存档保存在本机用户目录
// 联网增量升级：和安卓版共用 ota 分支的 latest.json，按 SHA-256 只下载变化的文件，存到用户目录，下次直接用新版本
const { app, BrowserWindow, protocol, net, shell, dialog, Menu, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const BUILTIN = path.join(__dirname, 'game');
const REPO = 'yan43050030/bank-flow-analyzer';
/** 电脑版外壳版本：只有 main.cjs / preload 需要大改时才加 1，latest.json 里 minDesktop 高于它才提示重装 */
const SHELL_VERSION = 4;
const MIRRORS = ['gcore.jsdelivr.net', 'testingcf.jsdelivr.net', 'quantil.jsdelivr.net', 'fastly.jsdelivr.net', 'cdn.jsdelivr.net'];
/** GitHub 加速代理（国内 jsDelivr 不通时用） */
const GH_PROXIES = ['ghfast.top', 'gh-proxy.com'];
const viaProxies = (raw) => GH_PROXIES.map((h) => `https://${h}/${raw}`);

const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const OTA = () => path.join(app.getPath('userData'), 'ota');
const CUR = () => path.join(OTA(), 'current.json');

/** 现在用哪一份游戏文件：用户目录里更新过的（版本不低于安装包自带的）优先 */
let root = BUILTIN, rootVersion = '0.0.0';
function pickRoot() {
  root = BUILTIN; rootVersion = app.getVersion();
  try {
    const c = JSON.parse(fs.readFileSync(CUR(), 'utf8'));
    const dir = path.join(OTA(), c.dir);
    if (cmp(c.version, rootVersion) > 0 && fs.existsSync(path.join(dir, 'index.html'))) { root = dir; rootVersion = c.version; }
  } catch { /* 没有更新过 */ }
}

// app:// 协议当成正规网站，localStorage / fetch / 音频都能正常用
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

let mainWin = null;
function createWindow() {
  // v3 外壳：按屏幕大小开宽窗口（游戏自己会切到横屏两栏布局），并记住上次的位置 / 大小 / 是否最大化
  const wa = screen.getPrimaryDisplay().workArea;
  let b = { width: Math.round(Math.min(1600, wa.width * 0.86)), height: Math.round(Math.min(1000, wa.height * 0.9)) };
  let maximized = true; // 第一次打开直接最大化
  const BOUNDS = path.join(app.getPath('userData'), 'window.json');
  try {
    const sv = JSON.parse(fs.readFileSync(BOUNDS, 'utf8'));
    const onScreen = screen.getAllDisplays().some((d) => sv.x + 80 > d.workArea.x && sv.x < d.workArea.x + d.workArea.width - 80 && sv.y >= d.workArea.y - 20 && sv.y < d.workArea.y + d.workArea.height - 80);
    if (sv.width >= 380 && sv.height >= 560 && onScreen) b = { x: sv.x, y: sv.y, width: sv.width, height: sv.height };
    maximized = !!sv.maximized;
  } catch { /* 第一次打开 */ }
  const win = new BrowserWindow({
    ...b, minWidth: 380, minHeight: 560, show: false,
    backgroundColor: '#16121c', title: '荒灯棋匣', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.once('ready-to-show', () => { if (maximized) win.maximize(); win.show(); });
  win.on('close', () => {
    try { fs.writeFileSync(BOUNDS, JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() || win.isFullScreen() })); } catch { /* 写不了就算了 */ }
  });
  win.loadURL('app://game/index.html');
  // 外部链接用系统浏览器打开
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
  mainWin = win;
  return win;
}

async function fetchT(url, ms = 15000, opts = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await net.fetch(url, { ...opts, signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
}
/** 取最新的 latest.json：先问 GitHub 拿 ota 分支最新提交（绕开 CDN 缓存），再从各镜像读 */
async function fetchLatest() {
  const urls = [];
  try {
    const r = await fetchT(`https://api.github.com/repos/${REPO}/commits/ota`, 4000, { headers: { 'User-Agent': 'hdqx-desktop', Accept: 'application/vnd.github+json' } });
    if (r.ok) { const sha = (await r.json()).sha; if (sha) urls.push(...MIRRORS.slice(0, 3).map((h) => `https://${h}/gh/${REPO}@${sha}/latest.json`), ...viaProxies(`https://raw.githubusercontent.com/${REPO}/${sha}/latest.json`), `https://raw.githubusercontent.com/${REPO}/${sha}/latest.json`); }
  } catch { /* 用下面的 */ }
  urls.push(...MIRRORS.map((h) => `https://${h}/gh/${REPO}@ota/latest.json`), ...viaProxies(`https://raw.githubusercontent.com/${REPO}/ota/latest.json`), `https://raw.githubusercontent.com/${REPO}/ota/latest.json`);
  // 所有线路同时问，谁先给出完整的清单就用谁（以前一条条试，最慢要等一两分钟）
  const one = async (u) => { const r = await fetchT(u + '?t=' + Date.now(), 12000); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (j && j.version && Array.isArray(j.manifest)) return j; throw new Error('bad'); };
  // CDN 可能缓存旧清单：第一份到手后再等 1.5 秒，取版本最高的那份
  const got = [];
  const all = urls.map((u) => one(u).then((j) => { got.push(j); return j; }));
  try { await Promise.any(all); } catch { return null; }
  await Promise.race([Promise.allSettled(all), new Promise((r) => setTimeout(r, 1500))]);
  return got.reduce((a, b) => (cmp(b.version, a.version) > 0 ? b : a));
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
/** 一个文件的几个下载地址：清单里的 + 其他镜像 + GitHub 原始地址 */
function altUrls(u) {
  const m = /^https:\/\/[^/]+\/gh\/([^@]+)@([^/]+)\/(.+)$/.exec(u);
  if (!m) return [u];
  const raw = `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
  return [u, ...MIRRORS.map((h) => `https://${h}/gh/${m[1]}@${m[2]}/${m[3]}`).filter((x) => x !== u), ...viaProxies(raw), raw];
}
async function download(f) {
  for (const u of altUrls(f.download_url)) {
    try { const r = await fetchT(u, 60000); if (!r.ok) continue; const b = Buffer.from(await r.arrayBuffer()); if (sha256(b) === f.file_hash) return b; } catch { /* 换一个 */ }
  }
  throw new Error('下载失败：' + f.file_name);
}
const safeJoin = (base, rel) => { const p = path.normalize(path.join(base, rel)); if (!p.startsWith(base + path.sep)) throw new Error('bad path'); return p; };

/** 外壳自更新（Windows）：找到最新的 pc-v 发布里的安装包，下载到临时目录后打开它，然后退出游戏 */
async function installShell(win) {
  try {
    const r = await fetchT(`https://api.github.com/repos/${REPO}/releases?per_page=30`, 8000);
    if (!r.ok) throw new Error('查不到发布');
    const rel = (await r.json()).filter((x) => /^pc-v/.test(x.tag_name)).sort((a, b) => cmp(b.tag_name.slice(4), a.tag_name.slice(4)))[0];
    const asset = rel && rel.assets.find((a) => /win-x64\.exe$/i.test(a.name));
    if (!asset) throw new Error('没找到安装包');
    const url = asset.browser_download_url;
    let buf = null;
    for (const u of [url, ...viaProxies(url)]) {
      try {
        if (win && !win.isDestroyed()) win.setTitle('荒灯棋匣 · 正在下载新外壳…');
        const d = await fetchT(u, 300000);
        if (!d.ok) continue;
        const b = Buffer.from(await d.arrayBuffer());
        if (b.length > 1e6 && (!asset.size || b.length === asset.size)) { buf = b; break; }
      } catch { /* 换一条线路 */ }
    }
    if (!buf) throw new Error('下载失败');
    const out = path.join(app.getPath('temp'), asset.name);
    fs.writeFileSync(out, buf);
    const err = await shell.openPath(out);
    if (err) throw new Error(err);
    setTimeout(() => app.quit(), 1500);
    return true;
  } catch (e) {
    if (win && !win.isDestroyed()) win.setTitle('荒灯棋匣');
    await dialog.showMessageBox(win, { type: 'warning', title: '自动安装没成功', message: String(e && e.message || e), detail: '会打开发布页，手动下载 .exe 安装包覆盖安装即可。' });
    return false;
  }
}

let busy = false;
let staged = null; // 已下载好、等重启生效的版本
const restart = (win) => { pickRoot(); staged = null; if (win && !win.isDestroyed()) win.reload(); };
/** 检查并升级；manual=true 时连"已是最新""没网"也弹窗告诉玩家 */
async function checkUpdate(manual) {
  if (busy) return { status: 'busy' };
  busy = true;
  const win = mainWin;
  try {
    const l = await fetchLatest();
    if (!l) { if (manual) await dialog.showMessageBox(win, { type: 'warning', title: '检查更新', message: '连接不上更新服务器，请检查网络后再试。', detail: `当前版本 v${rootVersion}` }); return { status: 'offline' }; }
    if (staged && cmp(l.version, staged) <= 0) {
      const r = await dialog.showMessageBox(win, { type: 'info', buttons: ['立即重启游戏', '稍后'], defaultId: 0, title: '检查更新', message: `v${staged} 已下载好，重新载入后生效` });
      if (r.response === 0) restart(win);
      return { status: 'staged', version: staged };
    }
    if (cmp(l.version, rootVersion) <= 0) { if (manual) await dialog.showMessageBox(win, { type: 'info', title: '检查更新', message: `已经是最新版本 v${rootVersion}` }); return { status: 'latest', version: rootVersion }; }
    const notes = (l.notes || []).slice(0, 8).map((n) => '· ' + n).join('\n');
    if ((l.minDesktop || 0) > SHELL_VERSION) {
      const auto = process.platform === 'win32';
      const r = await dialog.showMessageBox(win, { type: 'info', buttons: [auto ? '自动下载并安装' : '去下载', '以后再说'], defaultId: 0, cancelId: 1, title: '有新版本', message: `荒灯棋匣 v${l.version} 需要更新电脑版外壳`, detail: notes + (auto ? '\n\n会自动下载新安装包并打开，按提示点「安装」即可，存档不会丢。' : '\n\n下载新安装包覆盖安装，存档不会丢。') });
      if (r.response !== 0) return { status: 'later', version: l.version };
      if (!auto || !(await installShell(win))) shell.openExternal(`https://github.com/${REPO}/releases`);
      return { status: 'installer', version: l.version };
    }
    // 算出要下载的部分：本地已有且指纹相同的直接复制
    const have = new Map();
    for (const f of l.manifest) { try { const p = safeJoin(root, f.file_name); if (fs.existsSync(p) && sha256(fs.readFileSync(p)) === f.file_hash) have.set(f.file_name, p); } catch { /* 不算 */ } }
    const need = l.manifest.filter((f) => !have.has(f.file_name));
    const bytes = need.reduce((s, f) => s + (f.size || 0), 0);
    const mb = bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
    const ask = await dialog.showMessageBox(win, { type: 'info', buttons: ['现在更新', '以后再说'], defaultId: 0, cancelId: 1, title: '发现新版本', message: `荒灯棋匣 v${l.version}（当前 v${rootVersion}）`, detail: `${notes}\n\n只需下载 ${need.length} 个变动文件，约 ${mb}。` });
    if (ask.response !== 0) return { status: 'later', version: l.version };
    const dir = 'v' + l.version, stage = path.join(OTA(), dir + '.part'), final = path.join(OTA(), dir);
    fs.rmSync(stage, { recursive: true, force: true });
    fs.mkdirSync(stage, { recursive: true });
    let done = 0;
    for (const f of l.manifest) {
      const out = safeJoin(stage, f.file_name);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      if (have.has(f.file_name)) fs.copyFileSync(have.get(f.file_name), out);
      else { fs.writeFileSync(out, await download(f)); done++; if (win && !win.isDestroyed()) { win.setProgressBar(done / need.length); win.setTitle(`荒灯棋匣 · 正在更新 ${done}/${need.length}`); } }
    }
    fs.rmSync(final, { recursive: true, force: true });
    fs.renameSync(stage, final);
    fs.writeFileSync(CUR(), JSON.stringify({ version: l.version, dir, date: l.date }));
    // 清掉更早的版本，只留当前这份
    for (const d of fs.readdirSync(OTA())) if (d !== dir && d !== 'current.json' && path.join(OTA(), d) !== root) fs.rmSync(path.join(OTA(), d), { recursive: true, force: true });
    staged = l.version;
    if (win && !win.isDestroyed()) { win.setProgressBar(-1); win.setTitle('荒灯棋匣'); }
    const r = await dialog.showMessageBox(win, { type: 'info', buttons: ['立即重启游戏', '稍后'], defaultId: 0, title: '更新完成', message: `已更新到 v${l.version}`, detail: '重新载入后生效（选稍后则下次打开时生效），存档不会丢。' });
    if (r.response === 0) restart(win);
    return { status: 'updated', version: l.version };
  } catch (e) {
    if (win && !win.isDestroyed()) { win.setProgressBar(-1); win.setTitle('荒灯棋匣'); }
    if (manual) await dialog.showMessageBox(win, { type: 'error', title: '更新失败', message: String(e && e.message || e), detail: '可以稍后再试；游戏照常能玩。' });
    return { status: 'error' };
  } finally { busy = false; }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  pickRoot();
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(root, decodeURIComponent(pathname)));
    if (!file.startsWith(root)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.handle('hdqx-update', () => checkUpdate(true));
  // 设置里的「窗口大小」：全屏 / 最大化 / 指定分辨率（超出屏幕时按屏幕缩小）
  ipcMain.handle('hdqx-window', (_e, mode) => {
    const w = mainWin;
    if (!w) return null;
    if (mode === 'full') { w.setFullScreen(true); return 'full'; }
    if (w.isFullScreen()) w.setFullScreen(false);
    if (mode === 'max') { w.maximize(); return 'max'; }
    const m = /^(\d{3,4})x(\d{3,4})$/.exec(String(mode));
    if (!m) return w.isFullScreen() ? 'full' : w.isMaximized() ? 'max' : `${w.getContentSize()[0]}x${w.getContentSize()[1]}`;
    if (w.isMaximized()) w.unmaximize();
    const area = screen.getDisplayMatching(w.getBounds()).workArea;
    w.setContentSize(Math.min(+m[1], area.width), Math.min(+m[2], area.height - 40));
    w.center();
    return mode;
  });
  // 阵容收集的局域网中转（http 内网地址）：页面是安全来源，直接 fetch http 会被拦，由外壳代发。
  // 只允许内网地址的 / 和 /submit，不做通用代理
  ipcMain.handle('hdqx-lan', async (_e, req) => {
    try {
      const u = new URL(String(req && req.url));
      const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(u.hostname);
      const a = m ? +m[1] : -1, b = m ? +m[2] : -1;
      const lan = a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
      if (u.protocol !== 'http:' || !lan || !['/', '/submit'].includes(u.pathname)) return { status: 0, text: 'blocked' };
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      const post = req.method === 'POST';
      const r = await net.fetch(u.toString(), { method: post ? 'POST' : 'GET', headers: post ? { 'Content-Type': 'application/json' } : {}, body: post ? String(req.body ?? '') : undefined, signal: ctl.signal }).finally(() => clearTimeout(timer));
      return { status: r.status, text: await r.text() };
    } catch (e) {
      return { status: 0, text: String(e && e.message || e) };
    }
  });
  ipcMain.handle('hdqx-version', () => ({ game: rootVersion, shell: SHELL_VERSION, app: app.getVersion() }));
  const win = createWindow();
  win.webContents.once('did-finish-load', () => setTimeout(() => checkUpdate(false), 3000));
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
