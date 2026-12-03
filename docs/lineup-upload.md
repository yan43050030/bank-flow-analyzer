# 阵容收集：怎么开通自动上传

游戏里已经在收集两种阵容（设置里「收集我的阵容」，默认开）：

- **冠军阵容**：任何难度通关时的阵容。
- **关卡阵容**：困难 / 噩梦 / 地狱赢下擂台或首领战时的阵容（记录是第几座擂台）。

只有阵容、难度、版本号，没有任何个人信息。

## 现在就能用（不用任何设置）

「冠军阵容」页最下面有 **阵容收集** 一栏：点「复制收集码」，把 `HDQXB1:` 开头的一整段粘贴到和 Claude 的对话里。下次发版本时会收进游戏。确认发出去后点「已经发给开发者了，清空」。

## 开通自动上传（约 5 分钟，免费）

需要一个免费的 Cloudflare 账号，做一个小服务器（Worker）专门收阵容。免费额度每天 10 万次请求，够用。

1. 打开 https://dash.cloudflare.com ，注册 / 登录。
2. 左边菜单 **Storage & Databases → KV**（旧界面叫 Workers & Pages → KV），点 **Create**，名字填 `hdqx-lineups`。
3. 左边菜单 **Compute (Workers) → Workers & Pages**，点 **Create → Create Worker**，名字填 `hdqx-lineups`，点 **Deploy**。
4. 部署好后点 **Edit code**，把仓库里 `server/lineup-worker.js` 的全部内容粘贴进去替换原来的代码，点 **Deploy**。
5. 回到这个 Worker 的 **Settings → Bindings**，点 **Add → KV namespace**：变量名（Variable name）填 `LINEUPS`，命名空间选第 2 步建的 `hdqx-lineups`，保存。
6. 页面上方会显示地址，类似 `https://hdqx-lineups.你的名字.workers.dev`。在浏览器打开它，看到 `{"ok":true,"name":"荒灯棋匣阵容收集"}` 就成功了。
7. 把这个地址发给 Claude。

之后 Claude 会：

- 把地址填进游戏（`src/ui/upload.ts` 的 `LINEUP_ENDPOINT`），联网升级后所有玩家有网时自动上传，之前攒在手机里的也会补传；
- 每次发版本前运行 `npx vite-node scripts/collect-lineups.ts --url 地址`，把新阵容收进 `src/data/lineupsCommunity.ts`（去重、检查当前版本里伙伴 / 秘宝都还在、太弱的冠军不收），再跑 `scripts/champion-scores.ts` 给新冠军算强度。

> 这个会话的网络如果拦了 workers.dev，Claude 会先申请把你的 Worker 地址加进允许列表。

## 收到的阵容怎么用

- **冠军阵容** → 并入内置冠军（冠军擂台按强度分档出场）。
- **关卡阵容** → 噩梦 / 地狱的经典模式擂台，同一座擂台有真实阵容时，85% 的场次用它做对手（名字显示「挑战者·主角名」），只排除和正常对手打 4 场全输的太弱阵容。困难难度上传的阵容也可以用在噩梦。
- 故事模式的首领是剧情角色，暂时不用真实阵容。
