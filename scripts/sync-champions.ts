// 收录玩家上传的冠军阵容：从仓库 Issues 里找 "HDQX1:" 阵容码，校验后写进 src/data/champions-community.ts
// 用法：npx vite-node scripts/sync-champions.ts [issues.json]
//   - 给了 issues.json（数组，每项含 number / title / body）就直接读文件
//   - 没给就请求 GitHub API（私有仓库需要设置环境变量 GITHUB_TOKEN）
import fs from 'node:fs';
import { decodeChampion, championPower, validChampion, type Champion } from '../src/core/champion';
import { HERO_MAP } from '../src/data/relics';
import { CONFIG, type Difficulty } from '../src/core/config';
import { COMMUNITY_CHAMPIONS } from '../src/data/champions-community';

const REPO = 'yan43050030/bank-flow-analyzer';
const OUT = 'src/data/champions-community.ts';

interface Issue { number: number; title: string; body?: string | null; user?: { login: string } | null }

async function loadIssues(): Promise<Issue[]> {
  const file = process.argv[2];
  // 玩家直接发来的阵容码：粘贴进项目根目录的 champions-inbox.txt（一行或多行，随便夹杂文字）
  const inbox: Issue[] = fs.existsSync('champions-inbox.txt') ? [{ number: 0, title: 'inbox', body: fs.readFileSync('champions-inbox.txt', 'utf8') }] : [];
  if (file) return [...inbox, ...(JSON.parse(fs.readFileSync(file, 'utf8')) as Issue[])];
  if (process.argv.includes('--inbox-only')) return inbox;
  const all: Issue[] = [];
  for (let page = 1; page < 50; page++) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
    });
    if (!r.ok) throw new Error(`GitHub API ${r.status}`);
    const list = (await r.json()) as Issue[];
    all.push(...list);
    if (page === 1) all.push(...inbox);
    if (list.length < 100) break;
  }
  return all;
}

/** 同一套阵容（主角 + 伙伴位置星级 + 秘宝）只收一次 */
const signature = (c: Champion) => [c.heroId, ...c.board.map((u) => `${u.defId}${u.star}@${u.r},${u.c}`).sort(), ...[...c.relics].sort()].join('|');

const prev: Champion[] = COMMUNITY_CHAMPIONS;
const seen = new Set(prev.map(signature));
const out = [...prev];
let found = 0, invalid = 0, dup = 0;
for (const is of await loadIssues()) {
  for (const m of (is.body ?? '').matchAll(/HDQX1:[A-Za-z0-9+/=]+/g)) {
    found++;
    const c = decodeChampion(m[0]);
    if (!c || !validChampion(c)) { invalid++; continue; }
    const sig = signature(c);
    if (seen.has(sig)) { dup++; continue; }
    seen.add(sig);
    out.push({ ...c, id: `community-${is.number}-${out.length}`, name: `【${CONFIG.difficulty[c.difficulty as Difficulty]?.name ?? c.difficulty}】${is.user?.login ? is.user.login + '的' : ''}${HERO_MAP[c.heroId].name}冠军（#${is.number}）`, builtin: true });
  }
}
out.sort((a, b) => championPower(b) - championPower(a));
fs.writeFileSync(OUT, `// 玩家上传的冠军阵容（自动生成：scripts/sync-champions.ts，来源是仓库 Issues）\nimport type { Champion } from '../core/champion';\n\nexport const COMMUNITY_CHAMPIONS: Champion[] = ${JSON.stringify(out, null, 1)};\n`);
const byDiff = out.reduce<Record<string, number>>((m, c) => ((m[c.difficulty] = (m[c.difficulty] ?? 0) + 1), m), {});
console.log(`找到阵容码 ${found} 个：新收录 ${out.length - prev.length}，重复 ${dup}，无效 ${invalid}；共 ${out.length} 个玩家冠军，按难度：${JSON.stringify(byDiff)}`);
