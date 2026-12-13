# 荒灯棋匣 · 给 Claude 的项目说明

- 发布：每次发布都推送浏览器版（push 到 main 触发网页版发布）和联网升级（`npm run ota -- "说明"`）；**APK 只在用户要求时才打**；电脑版（`.github/workflows/desktop.yml`，发布为 pc-v版本号）和苹果侧载 IPA（`ios.yml`，发布为 ios-v版本号）同样只在用户要求时才打，都是在 GitHub 上手动触发。开发分支推送后同步推到 main。
- **每次发版前先收一次玩家阵容**：`npx vite-node scripts/collect-lineups.ts --url https://hdqx-lineups.yan-1118.workers.dev`（会去重、校验伙伴/秘宝/主角是否还存在、按强度分过滤冠军），看新增几条、值不值得收录进 `src/data/lineupsCommunity.ts`，在发版说明里告诉用户收了几条（没有新的也说一声）。`relay-test` 之类的测试数据不收。
- 电脑版（Electron）从 v2.0.4 外壳起和安卓共用 ota 分支增量升级（`desktop/main.cjs` 的 SHELL_VERSION；只有外壳本身要改时才加 1，并在 latest.json 加 minDesktop 提示重装）。
- 平衡标准和工具见 `docs/balance-standard.md`（强度分、等金币对抗、流派 / 主角整局胜率）。
- **以后升级时要提出的备忘见 `docs/roadmap.md`**（例如 PixiJS 特效层）：讨论画面、特效、动画、性能或大版本升级时，主动把相关条目提出来。
- 给用户的素材提示词 md：沿用 `docs/缺的素材-v1.18.md` 的格式——每张图一行「- 名称（`文件名`）：完整提示词」，不要用代码块（用户整行复制，分段会断开）。
