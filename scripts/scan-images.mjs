// 扫描 public/art/ 下的图片，生成 src/data/images.ts（有图片的伙伴 / 主角 / 秘宝优先显示图片）
import fs from 'node:fs';
const files = fs.existsSync('public/art') ? fs.readdirSync('public/art').filter((f) => /\.(webp|png|jpg|jpeg)$/i.test(f)) : [];
const map = Object.fromEntries(files.map((f) => [f.replace(/\.[^.]+$/, ''), 'art/' + f]));
fs.writeFileSync('src/data/images.ts', `// 自动生成：node scripts/scan-images.mjs\nexport const IMAGES: Record<string, string> = ${JSON.stringify(map, null, 2)};\n`);
console.log('images', files.length);
