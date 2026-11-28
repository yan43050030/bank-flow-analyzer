// 生成"双击就能打开"的网页版：把 JS / CSS 内嵌进一个 html（浏览器不允许 file:// 加载模块脚本文件）
// 用法：npm run build 之后 node scripts/offline-html.mjs → dist/荒灯棋匣.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const files = readdirSync('dist/assets');
const css = readFileSync('dist/assets/' + files.find((f) => /^index-.*\.css$/.test(f)), 'utf8').replace(/url\(\.\//g, 'url(assets/');
const js = readFileSync('dist/assets/' + files.find((f) => /^index-.*\.js$/.test(f)), 'utf8')
  .replace(/<\/script/gi, '<\\/script')
  // 动态加载的小模块仍在 assets/ 下
  .replace(/"\.\/((?:web|esm)-[\w-]+\.js)"/g, '"./assets/$1"');
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#16121c"><title>荒灯棋匣</title>
<style>${css}</style></head>
<body><div id="app"></div>
<script type="module">
${js}
</script></body></html>
`;
writeFileSync('dist/荒灯棋匣.html', html);
writeFileSync('dist/使用说明.txt', `荒灯棋匣 · 网页版

【最简单】直接双击「荒灯棋匣.html」，用 Chrome / Edge 打开就能玩。
  - 这种方式下少数录音音效会换成合成音效，其他功能都正常。
  - 存档保存在浏览器里；换浏览器或清理浏览器数据前，请在 设置 → 存档管理 里下载存档文件。

【完整版】在这个文件夹里开一个本地服务器，再用浏览器打开：
  - 装了 Python：在文件夹里运行  python -m http.server 8080  然后打开 http://localhost:8080
  - 装了 Node.js：运行  npx serve  然后打开它显示的地址

更新：到 GitHub 仓库的 Releases（发布）页面下载最新的 hdqx-web-*.zip，解压覆盖即可，存档不受影响
（同一个浏览器、同一种打开方式下存档通用）。
`);
console.log('offline html', (html.length / 1024).toFixed(0), 'KB');
