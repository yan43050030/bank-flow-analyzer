// 构建后运行：为 dist/ 里每个文件计算 SHA-256，写入 dist/ota-manifest.json
// App 用它判断"本机已有哪些文件"，从而只下载变化的部分
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}

export function hashFiles(dir) {
  return walk(dir)
    .filter((f) => f !== 'ota-manifest.json' && !f.endsWith('.gitkeep'))
    .sort()
    .map((f) => {
      const buf = fs.readFileSync(path.join(dir, f));
      return { file_name: f, file_hash: crypto.createHash('sha256').update(buf).digest('hex'), size: buf.length };
    });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = hashFiles('dist');
  fs.writeFileSync('dist/ota-manifest.json', JSON.stringify(list));
  console.log('ota-manifest', list.length, 'files');
}
