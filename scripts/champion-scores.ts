// 重新计算内置冠军阵容的实力分，写进 src/data/championScores.ts：npx vite-node scripts/champion-scores.ts
import { writeFileSync } from 'node:fs';
import { BUILTIN_CHAMPIONS } from '../src/data/champions';
import { championScore } from '../src/core/champion';
const out: Record<string, number> = {};
for (const c of BUILTIN_CHAMPIONS) out[c.id] = championScore(c);
for (const c of [...BUILTIN_CHAMPIONS].sort((a, b) => out[a.id] - out[b.id])) console.log(out[c.id], c.name);
writeFileSync('src/data/championScores.ts', `// 内置冠军阵容的实力分（scripts/champion-scores.ts 生成）\nexport const BUILTIN_SCORES: Record<string, number> = ${JSON.stringify(out, null, 1)};\n`);
