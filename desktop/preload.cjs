// 给游戏页面一个小接口：设置里的「检查更新」走电脑版自己的增量升级
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hdqxDesktop', {
  checkUpdate: () => ipcRenderer.invoke('hdqx-update'),
  version: () => ipcRenderer.invoke('hdqx-version'),
  setWindow: (mode) => ipcRenderer.invoke('hdqx-window', mode),
  lanRequest: (req) => ipcRenderer.invoke('hdqx-lan', req),
});
