# 荒灯棋匣

单机手游：肉鸽探索 + 3×5 格子编队 + 自动战斗。集齐 7 座奖杯通关。

## 开发

```bash
npm install
npm run dev      # 本地运行，手机和电脑在同一网络时可用手机浏览器打开
npm test         # 战斗规则与流程测试
npx vite-node scripts/sim.ts 300   # 平衡性模拟
```

## 安卓安装包

在 GitHub 的 Actions 页面手动运行「打包安卓 APK」，打包好的 APK 会发布在 Releases 页面（标签 `build-<分支名>`）。推送代码不会自动打包。

## 目录

- `src/core/`：战斗引擎、编队格子、一局流程、敌人生成（与界面无关，可单测）
- `src/data/`：伙伴、秘宝、主角、奇遇事件数据（加内容主要改这里）
- `src/ui/`：界面与战斗特效
