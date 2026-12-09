# 荒灯棋匣 · 美术改进计划

> 2026-12-09 定版 · 负责人：Sunny / Jack
> 游戏：《荒灯棋匣》—— 单机手游，肉鸽探索 + 3×5 格子编队 + 自动战斗，集齐 7 座奖杯通关
> 仓库：https://github.com/yan43050030/bank-flow-analyzer（仓库名是旧的，游戏名以 README 为准）
> 本文件夹是美术改进的工作底本，不直接改仓库。成品图按游戏内文件名放在这里，Jack 交给负责制作游戏的模型替换进 `public/art/`。

## 文件夹结构

```
art-improvement-plan/
  README.md                  本文件：总览、定版标准、怎么用
  01-style-guide.md          风格定版：暗色标准、比例、解剖、参照物，远古龙王 v1–v11 的教训
  02-dynamic-effects.md      三档动效：例子、代价、制作建议
  03-production-plan.md      分阶段生产计划、批次、额度、交付方式
  examples/
    elder_dragon_final.webp          远古龙王定版 v11（横版战斗图，l/h，见下）
    elder_dragon_full_reference_v2.webp  远古龙王竖版详情参考 v2（未最终定版，见 01）
    iron_wolf_dark_remake.webp       铁颚狼暗色重制样张
    world_turtle_dark_remake.webp    世界龟暗色重制样张
    tier2-video-loop.mp4             二档 AI 视频循环示例（远古龙王）
    tier3-live2d-mockup.mp4          三档骨骼动画模拟示例（远古龙王，非真 Live2D 文件）
  tier1-css-snippet.css      一档 CSS 动效示例代码（呼吸 + 金光扫过）
  prompt-pack-batch1.md      第一批并行外发提示词包（待按 01 修订，见 03）
```

## 定版结论（2026-12-09）

- **风格方向已定：暗色电影感写实。** 暗 ≠ 黑夜，暗 = 冷灰 + 焦土 + 压迫感。白天阴云也可以很暗。
- **远古龙王基本定版：v11。** 横版战斗图，`elder_dragon` 在游戏里是 size l / orient h（1 行 × 3 列，横版），v11 就是按这个做的。
  - 文件：`examples/elder_dragon_final.webp`，游戏内对应 `elder_dragon.webp`
  - 竖版详情图 `elder_dragon_full.webp`（3:4）尚未按 v11 标准重出，v2 仅作参考，不要直接当定版用。
- **动效三档已定，见 02-dynamic-effects.md。** 建议：一档全上，二档只给传说 / 首领，三档先只试远古龙王一个。

## 怎么用这个文件夹

1. 给画图模型（GPT / Gemini / 豆包 / 即梦等）发图时：把 `examples/` 里三张重制样张 + `01-style-guide.md` 一起发，风格不漂移。
2. 给做游戏的模型发任务时：把 `02-dynamic-effects.md` + `03-production-plan.md` + 对应成品图一起发，按文件里的代价和范围做，不要超范围。
3. 新图进来先按 01 里的检查清单验：解剖是否连着、参照物比例是否统一、是不是黑夜、龙够不够凶、勇士是不是抢了主角。

## 额度（2026-12-09 15:45 查）

- 无订阅，免费每周额度已用 5%，重置：2026-12-15 19:47 CST，额外额度 1B 未用。
- Sunny 每轮最多出 4 张图，建议每天 1 批（4 张），第一阶段 36 张约 9 天，第二阶段 40 张约 10 天，共约 3 周，会跨过 12-15 额度重置。
- 每批出图后报一次额度，接近上限就停，等重置。
