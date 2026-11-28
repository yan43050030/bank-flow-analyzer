// 附魔性价比：把附魔放到不同伙伴身上，测 30 秒净贡献的提升。npx vite-node scripts/enchant-value.ts
import { Battle } from '../src/core/battle';
import { findSpot, unlockedSet } from '../src/core/grid';
import type { EnchantKind, Loadout, Placed } from '../src/core/types';
import { ENCHANT_CFG, enchantName, type EnchantLv } from '../src/core/enchant';
import { partnerDef } from '../src/data/partners';

const unl = unlockedSet(15);
function team(ids: string[], uid0: number, ench?: [EnchantKind, EnchantLv]): Placed[] {
  const b: Placed[] = [];
  ids.forEach((id, i) => { const s = findSpot(b, unl, id)!; b.push({ uid: uid0 + i, defId: id, star: 1, r: s[0], c: s[1], ...(i === 0 && ench ? { enchant: ench[0], enchantLv: ench[1] } : {}) }); });
  return b;
}
const lo = (board: Placed[]): Loadout => ({ name: 'x', icon: '', maxHp: 100000, board, effects: [], relicIds: [] });
function score(ids: string[], ench?: [EnchantKind, EnchantLv]) {
  let v = 0;
  for (let s = 1; s <= 6; s++) {
    const b = new Battle(lo(team(ids, 1, ench)), lo(team(['mantis', 'fire_fox', 'iron_wolf'], 500)), s);
    while (!b.over && b.t < 29.5) b.step();
    v += (100000 - b.heroes[1].hp) - (100000 - b.heroes[0].hp);
  }
  return v / 6;
}
const kinds: EnchantKind[] = ['poison', 'burn', 'heal', 'shield', 'haste', 'slow', 'freeze'];
for (const carrier of ['mantis', 'iron_wolf', 'toad', 'hawk']) {
  const ids = [carrier, 'spark_beetle', 'fire_fox'];
  const base = score(ids);
  const line = kinds.map((k) => ([1, 2, 3] as EnchantLv[]).map((lv) => Math.round((score(ids, [k, lv]) - base) / ENCHANT_CFG.price[lv])).join('/')).join('  ');
  console.log(`${partnerDef(carrier).name.padEnd(5, '　')} 基准 ${Math.round(base)}  每金提升(小/中/大): ${kinds.map((k, i) => enchantName(k, 1).slice(2, 4)).join('    ')}\n        ${line}`);
}
