// 列出还缺哪些美术图：npx vite-node scripts/art-missing.ts
import fs from 'node:fs';
import { PARTNERS } from '../src/data/partners';
import { HEROES, RELICS } from '../src/data/relics';
import { ARENA_FOES, WILD_FOES } from '../src/core/enemy';
import { EVENTS } from '../src/data/events';
import { CHAPTERS, CHAPTERS2 } from '../src/data/story';
const dirs = ['public/art', 'art-inbox'].filter((d) => fs.existsSync(d));
const have = new Set(dirs.flatMap((d) => fs.readdirSync(d)).map((f) => f.replace(/\.[^.]+$/, '')));
const groups: Record<string, string[]> = {
  伙伴: PARTNERS.flatMap((p) => [p.id, p.id + '_full']),
  主角: HEROES.flatMap((h) => ['hero_' + h.id, 'hero_' + h.id + '_full']),
  敌人: [...ARENA_FOES, ...WILD_FOES].map((f) => 'enemy_' + f.id),
  秘宝: RELICS.map((r) => 'relic_' + r.id),
  奇遇: EVENTS.map((e) => 'event_' + e.id),
  背景: ['bg_title', 'bg_map', 'bg_shop', 'bg_event', 'bg_battle'],
  界面: ['ui_logo', 'ui_board', 'ui_bench'],
  故事: [...CHAPTERS.flatMap((c) => ['boss_' + c.boss.id, 'boss_' + c.boss.id + '_full', c.bg]), ...CHAPTERS2.flatMap((c) => ['boss_' + c.boss.id, 'boss_' + c.boss.id + '_full', 'bg_' + c.id, 'bg_battle_' + c.id]), 'item_potion', 'item_mystery', 'node_enchanter', 'node_boss'],
};
for (const [g, list] of Object.entries(groups)) {
  const miss = list.filter((x) => !have.has(x));
  console.log(`${g}：${list.length - miss.length}/${list.length}` + (miss.length ? `，缺 ${miss.join(' ')}` : ''));
}
