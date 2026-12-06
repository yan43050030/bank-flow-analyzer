// 发布联网更新：npm run ota -- "更新说明1" "更新说明2"
// 1. 构建 → 2. 把 dist/ 提交到 ota 分支的 www/ → 3. 生成 latest.json（每个文件的指纹 + CDN 地址）→ 4. 刷新 CDN 缓存
// 不消耗 GitHub Actions 配额。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { hashFiles } from './ota-manifest.mjs';

const REPO = 'yan43050030/bank-flow-analyzer';
const sh = (cmd, opts = {}) => (execSync(cmd, { stdio: 'pipe', encoding: 'utf8', ...opts }) ?? '').trim();
const DRY = process.argv.includes('--dry'); // 空跑：生成文件但不推送
const notes = process.argv.slice(2).filter((a) => a !== '--dry');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const nativeVersion = Number(/NATIVE_VERSION = (\d+)/.exec(fs.readFileSync('src/ui/updater.ts', 'utf8'))[1]);

console.log(`发布 v${pkg.version}（原生外壳 ${nativeVersion}）`);
sh('npm run build', { stdio: 'inherit' });

// 准备 ota 分支的工作目录
const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'ota-'));
let hasRemote = true;
try { sh('git fetch -q origin ota'); } catch { hasRemote = false; }
if (hasRemote) sh(`git worktree add -q --detach "${wt}" FETCH_HEAD`);
else {
  sh(`git worktree add -q --detach "${wt}"`);
  sh('git checkout -q --orphan ota-tmp', { cwd: wt });
  sh('git rm -rq --cached .', { cwd: wt });
  for (const f of fs.readdirSync(wt)) if (f !== '.git') fs.rmSync(path.join(wt, f), { recursive: true, force: true });
}
const git = (c) => sh(`git ${c}`, { cwd: wt });
try {
  const latestPrev = fs.existsSync(path.join(wt, 'latest.json')) ? JSON.parse(fs.readFileSync(path.join(wt, 'latest.json'), 'utf8')) : null;
  if (latestPrev && latestPrev.version === pkg.version) throw new Error(`v${pkg.version} 已经发布过，请先升 package.json 的版本号`);

  // 第一步：提交文件
  fs.rmSync(path.join(wt, 'www'), { recursive: true, force: true });
  fs.cpSync('dist', path.join(wt, 'www'), { recursive: true });
  git('add -A www');
  git(`commit -q -m "ota: v${pkg.version} 文件" --allow-empty`);
  const sha = git('rev-parse HEAD');

  // 第二步：生成 latest.json（下载地址固定到这次提交，CDN 永久缓存）
  // dist 里全部文件（含 ota-manifest.json 本身）
  const mf = fs.readFileSync('dist/ota-manifest.json');
  const all = [...hashFiles('dist'), { file_name: 'ota-manifest.json', file_hash: crypto.createHash('sha256').update(mf).digest('hex'), size: mf.length }];
  const latest = {
    version: pkg.version,
    notes: notes.length ? notes : ['优化与修复'],
    minNative: nativeVersion,
    // 电脑版外壳最低版本：MIN_DESKTOP=3 npm run ota 设置，之后沿用上一次的值（旧外壳会提示重装新安装包）
    ...((Number(process.env.MIN_DESKTOP) || latestPrev?.minDesktop) ? { minDesktop: Number(process.env.MIN_DESKTOP) || latestPrev.minDesktop } : {}),
    apkUrl: `https://github.com/${REPO}/releases`,
    date: new Date().toISOString().slice(0, 10),
    manifest: all.map((f) => ({ ...f, download_url: `https://gcore.jsdelivr.net/gh/${REPO}@${sha}/www/${f.file_name}` })),
  };
  fs.writeFileSync(path.join(wt, 'latest.json'), JSON.stringify(latest, null, 1));
  git('add latest.json');
  git(`commit -q -m "ota: v${pkg.version} 发布"`);
  if (DRY) {
    fs.copyFileSync(path.join(wt, 'latest.json'), 'dist/latest.preview.json');
    console.log('空跑：未推送，latest.json 预览已写到 dist/latest.preview.json');
  } else {
    git('push -q origin HEAD:refs/heads/ota');
    console.log(`已推送 ota 分支（文件提交 ${sha.slice(0, 7)}）`);
  }
  const size = all.reduce((n, f) => n + f.size, 0);
  console.log(`共 ${all.length} 个文件，完整包 ${(size / 1024 / 1024).toFixed(1)} MB`);
  if (latestPrev) {
    const old = new Set(latestPrev.manifest.map((f) => f.file_hash));
    const changed = all.filter((f) => !old.has(f.file_hash));
    console.log(`相比 v${latestPrev.version}：${changed.length} 个文件变化，增量 ${(changed.reduce((n, f) => n + f.size, 0) / 1024).toFixed(0)} KB`);
  }
} finally {
  sh(`git worktree remove --force "${wt}"`);
}
// 第三步：刷新 CDN 上 latest.json 的缓存
for (const host of DRY ? [] : ['purge.jsdelivr.net']) {
  try {
    sh(`curl -s --max-time 20 https://${host}/gh/${REPO}@ota/latest.json`);
    console.log('已请求刷新 CDN 缓存');
  } catch {
    console.log('CDN 缓存刷新失败（最多 12 小时后自动生效）');
  }
}
