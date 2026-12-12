// 专属进化强度：同一套阵容里这个伙伴 ★3，分别选专属进化 / 破军 / 其他通用进化，打同一批随机擂台对手，比难度分。
// 差值 > 0 表示专属比破军强。npx vite-node scripts/evo-power.ts [强度=9]  N=阵容数 F=对手数 S=每对场数
import { genEnemy } from '../src/core/enemy';
import { Rng } from '../src/core/rng';
import { CONFIG } from '../src/core/config';
import { SHOP_PARTNERS, partnerDef } from '../src/data/partners';
import { EVO_OWNERS, EVOS, evoChoices } from '../src/core/evolve';
import type { Loadout } from '../src/core/types';
import { applyOverrides, trial, mean } from './lib/measure';
applyOverrides(CONFIG);
const P = Number(process.argv[2] ?? 9), N = Number(process.env.N ?? 6), F = Number(process.env.F ?? 8), S = Number(process.env.S ?? 4);
const diff = CONFIG.difficulty.normal;
const only = process.env.ONLY?.split(',');
const foes = Array.from({ length: F }, (_, i) => genEnemy(new Rng(5000 + i * 17), P, 'arena', diff, SHOP_PARTNERS).loadout);
const withEvo = (l: Loadout, id: string, evo: string): Loadout => {
  const c = JSON.parse(JSON.stringify(l)) as Loadout;
  const u = c.board.find((x) => x.defId === id)!;
  u.star = 3; u.evo = evo; u.affixes = [...(u.affixes ?? []), ...EVOS[evo].affixes];
  return c;
};
const rows: [string, number, number][] = [];
for (const id of EVO_OWNERS) {
  if (only && !only.includes(id)) continue;
  const def = partnerDef(id);
  const opts = evoChoices(def);
  const sc: Record<string, number[]> = {};
  for (let i = 0; i < N; i++) {
    const me = genEnemy(new Rng(800 + i * 29), P, 'arena', diff, SHOP_PARTNERS, { fixed: [[id, 3]], bias: def.race }).loadout;
    if (!me.board.some((x) => x.defId === id)) continue;
    for (const evo of opts) {
      const L = withEvo(me, id, evo);
      const p = mean(foes.map((f, j) => trial(L, f, S, i * 1000 + j).pain));
      (sc[evo] ??= []).push(p);
    }
  }
  const x = `x_${id}`;
  const d = (k: string) => (mean(sc.might) - mean(sc[k])) * 100; // 难度分越低越强 → 正值 = 比破军强
  const gens = opts.filter((k) => k !== x && k !== 'might');
  console.log(`${def.name.padEnd(6, '　')} ${EVOS[x].name.padEnd(5, '　')} 专属比破军 ${d(x) >= 0 ? '+' : ''}${d(x).toFixed(1)}  ${gens.map((k) => `${EVOS[k].name} ${d(k) >= 0 ? '+' : ''}${d(k).toFixed(1)}`).join('  ')}`);
  rows.push([id, d(x), Math.max(0, ...gens.map(d))]);
}
console.log('专属平均（相对破军，难度分×100）', mean(rows.map((r) => r[1])).toFixed(2));
