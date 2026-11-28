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

## 美术图片

把图片放进 `public/art/`，文件名对应角色 id，构建时会自动接入：

- `<伙伴id>.png`：头像（格子、卡片），`<伙伴id>_full.png`：全身立绘（详情页）
- `hero_<主角id>.png` / `hero_<主角id>_full.png`，`relic_<秘宝id>.png`
- 背景：`bg_title`、`bg_map`、`bg_shop`、`bg_event`、`bg_battle`

AI 生成的原图放进 `art-inbox/` 后运行 `python3 scripts/process-art.py`（自动去掉右下角水印、裁切、压缩成 WebP 放到 `public/art/`），`npx vite-node scripts/art-missing.ts` 查看还缺哪些图。

没有图片的角色继续显示图标。全部提示词见 `docs/art-prompts.md`（`npx vite-node scripts/gen-prompts.ts > docs/art-prompts.md` 重新生成）。

## 联网升级（安卓 App）

App 内置增量升级：启动时每天自动检查一次，菜单里也可以手动「检查更新」。每个文件按 SHA-256 比对，只下载内容变化的文件（只改代码时通常几百 KB）。

发布新版本（不消耗 GitHub Actions 配额）：

1. 升 `package.json` 的 `version`（如 0.5.0 → 0.5.1）
2. `npm run ota -- "更新说明1" "更新说明2"`（先加 `--dry` 空跑检查）

脚本会构建、把 `dist/` 提交到 `ota` 分支，并生成 `latest.json`，文件经 jsDelivr CDN 分发。
新增原生插件或权限时，把 `src/ui/updater.ts` 里的 `NATIVE_VERSION` 加 1 并重新打包 APK，旧 App 会提示去下载新安装包。
