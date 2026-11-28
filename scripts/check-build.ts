// 用玩家分享的阵容码测强度：对各章首领（困难）打多场，看伤害和输赢。npx vite-node scripts/check-build.ts <阵容码>
import { decodeChampion, championLoadout } from '../src/core/champion';
import { Battle } from '../src/core/battle';
import { genEnemy } from '../src/core/enemy';
import { Rng } from '../src/core/rng';
import { CONFIG } from '../src/core/config';
import { CHAPTERS } from '../src/data/story';
import { PARTNERS } from '../src/data/partners';
const code = process.argv[2];
const c = decodeChampion(code)!;
const me = championLoadout(c, CONFIG.difficulty.normal);
me.maxHp = Math.round((260 + 20 * (c.level - 1)) * CONFIG.hpScale) + (c.bonusHp ?? 0);
console.log('阵容：', c.board.map((u) => `${u.defId}★${u.star}`).join(' '), '| 秘宝', c.relics.join(','), '| 生命', me.maxHp);
const diff = CONFIG.difficulty.hard;
for (const ch of CHAPTERS) {
  let wins = 0, dealtToMe = 0, time = 0;
  const N = 12;
  for (let i = 0; i < N; i++) {
    const rng = new Rng(100 + i);
    const seg = CHAPTERS.indexOf(ch) * 3 + 2;
    const power = 1 + seg * 0.88 + 0.8 + 0.25;
    const b0 = ch.boss;
    const spec = genEnemy(rng, power, 'arena', diff, PARTNERS.filter((p) => p.race === ch.race || p.race === 'neutral'), { bias: ch.race, fixed: rng.pick([b0.fixed, ...(b0.alts ?? [])]), hpMul: b0.hpMul, relicIds: b0.relics, look: { name: b0.name, icon: b0.icon, art: b0.art, img: 'boss_' + b0.id } });
    const b = new Battle(me, spec.loadout, 7 + i);
    const w = b.runToEnd();
    if (w === 0) wins++;
    dealtToMe += me.maxHp - Math.max(0, b.heroes[0].hp);
    time += b.t;
  }
  console.log(`${ch.name} 首领 ${ch.boss.name}：胜 ${wins}/${N}，平均让我掉血 ${Math.round(dealtToMe / N)}，平均用时 ${(time / N).toFixed(1)} 秒`);
}
