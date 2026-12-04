// 荒灯棋匣 电脑版（Electron）：把打包好的网页版装进一个窗口，存档保存在本机用户目录
const { app, BrowserWindow, protocol, net, shell, dialog, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const GAME = path.join(__dirname, 'game');
const REPO = 'yan43050030/bank-flow-analyzer';

// app:// 协议当成正规网站，localStorage / fetch / 音频都能正常用
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

function createWindow() {
  const win = new BrowserWindow({
    width: 560, height: 980, minWidth: 380, minHeight: 640,
    backgroundColor: '#16121c', title: '荒灯棋匣', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.loadURL('app://game/index.html');
  // 外部链接用系统浏览器打开
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
  return win;
}

/** 启动时看看有没有新的电脑版 */
async function checkUpdate(win) {
  try {
    const res = await net.fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { 'User-Agent': 'hdqx-desktop' } });
    if (!res.ok) return;
    const list = await res.json();
    const rel = list.find((r) => typeof r.tag_name === 'string' && r.tag_name.startsWith('pc-v'));
    if (!rel) return;
    const latest = rel.tag_name.slice(4);
    const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
    if (cmp(latest, app.getVersion()) <= 0) return;
    const r = await dialog.showMessageBox(win, { type: 'info', buttons: ['去下载', '以后再说'], defaultId: 0, title: '有新版本', message: `荒灯棋匣 v${latest} 已发布（当前 v${app.getVersion()}）`, detail: '下载新安装包直接覆盖安装，存档不会丢。' });
    if (r.response === 0) shell.openExternal(rel.html_url);
  } catch { /* 没网就算了 */ }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(GAME, decodeURIComponent(pathname)));
    if (!file.startsWith(GAME)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const win = createWindow();
  win.webContents.once('did-finish-load', () => setTimeout(() => checkUpdate(win), 3000));
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
