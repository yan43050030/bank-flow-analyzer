// 用机器人的通关阵容生成内置冠军：npx vite-node scripts/gen-champions.ts
import fs from 'node:fs';
import { simulateRun } from '../src/core/balance';
import { championPower, type Champion } from '../src/core/champion';
import { HERO_MAP } from '../src/data/relics';

const heroes = Object.keys(HERO_MAP);
const found: Champion[] = [];
for (let i = 0; i < 400 && found.length < 120; i++) {
  const x = simulateRun(100003 + i * 7919, heroes[i % heroes.length], Math.floor(i / heroes.length) % 3 === 0 ? 'hard' : 'normal');
  if (x.champion) found.push(x.champion);
}
// 每个主角取强度最高的 2 个
const out: Champion[] = [];
for (const h of heroes) {
  const mine = found.filter((c) => c.heroId === h).sort((a, b) => championPower(b) - championPower(a)).slice(0, 2);
  mine.forEach((c, k) => out.push({ ...c, id: `builtin-${h}-${k + 1}`, name: `传说·${HERO_MAP[h].name}${k ? '（二）' : ''}`, date: '2026-11-28', builtin: true }));
}
fs.writeFileSync('src/data/champions.ts', `// 内置冠军阵容（自动生成：scripts/gen-champions.ts；玩家上传的阵容见 champions-community.ts）\nimport type { Champion } from '../core/champion';\nimport { COMMUNITY_CHAMPIONS } from './champions-community';\n\nconst GENERATED: Champion[] = ${JSON.stringify(out, null, 1)};\n\n/** 内置冠军 = 机器人生成的 + 玩家上传收录的 */\nexport const BUILTIN_CHAMPIONS: Champion[] = [...GENERATED, ...COMMUNITY_CHAMPIONS];\n`);
console.log('wins', found.length, 'builtin', out.length, out.map((c) => `${c.name} Lv${c.level} 力${championPower(c)}`).join(' | '));
