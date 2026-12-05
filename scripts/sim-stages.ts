// 打法在前中后期是否都能玩（v2.3）：几套花费相近的阵容在不同等级 / 品质下互相对打。
// BG=辅助成长比例（覆盖 CONFIG.buffGrow）。npx vite-node scripts/sim-stages.ts
import { Battle } from '../src/core/battle';
import { CONFIG } from '../src/core/config';
import { starPrice } from '../src/core/run';
import { partnerDef } from '../src/data/partners';
import { cellsAt } from '../src/core/grid';
import type { Loadout, Placed } from '../src/core/types';

if (process.env.BG) CONFIG.buffGrow = Number(process.env.BG);
// 试铁匠数值：SMITH=每次加多少,冷却  FORGE=四个阶段的磨刀成长（例 0,10,30,60）
if (process.env.SMITH) { const [amt, cd] = process.env.SMITH.split(',').map(Number); const d = partnerDef('smith_apprentice'); d.cd = cd; for (const t of d.triggers ?? []) if (t.on === 'selfActivate') for (const b of t.buffs ?? []) b.amount = amt; }
const FORGE = (process.env.FORGE ?? '0,10,30,60').split(',').map(Number);
type Spec = [string, number, number][];
const ARCH: Record<string, Spec> = {
  大型重击: [['frost_bear', 0, 0], ['elder_dragon', 1, 0], ['chrono_dragon', 2, 0], ['rage_boar', 0, 3], ['battle_mech', 2, 3], ['mantis', 0, 4]],
  快攻加辅助: [['mantis', 0, 0], ['whetsmith', 0, 1], ['mantis', 0, 2], ['alpha_wolf', 0, 3], ['mantis', 1, 0], ['mantis', 1, 1], ['smith_apprentice', 1, 2], ['mantis', 1, 3], ['spark_beetle', 2, 0], ['falconer', 2, 1], ['spark_beetle', 2, 2], ['spark_beetle', 2, 3]],
  纯快攻: [['mantis', 0, 0], ['mantis', 0, 1], ['mantis', 0, 2], ['mantis', 0, 3], ['mantis', 1, 0], ['mantis', 1, 1], ['spark_beetle', 1, 2], ['spark_beetle', 1, 3], ['spark_beetle', 2, 0], ['spark_beetle', 2, 1], ['spark_beetle', 2, 2], ['spark_beetle', 2, 3]],
  重击加石肤: [['frost_bear', 0, 0], ['elder_dragon', 1, 0], ['chrono_dragon', 2, 0], ['rage_boar', 0, 3], ['stone_skin', 2, 3], ['mantis', 0, 4]],
  重击加铁匠: [['frost_bear', 0, 0], ['elder_dragon', 1, 0], ['chrono_dragon', 2, 0], ['smith_apprentice', 1, 3], ['battle_mech', 2, 3], ['rage_boar', 0, 4]],
  中型混搭: [['rage_boar', 0, 0], ['hawk', 0, 1], ['iron_wolf', 0, 2], ['mantis', 0, 4], ['whetsmith', 1, 2], ['mantis', 1, 3], ['spark_beetle', 1, 4], ['battle_mech', 2, 0], ['breaker', 2, 2], ['spark_beetle', 2, 4]],
};
const board = (spec: Spec, lv: number, qual: number, forge = 0): Placed[] => {
  const used = new Set<string>();
  return spec.map(([id, r, c], i) => {
    for (const [a, b] of cellsAt(partnerDef(id), r, c)) { const k = `${a},${b}`; if (used.has(k) || a > 2 || b > 4) throw new Error(`格子冲突 ${id} ${k}`); used.add(k); }
    return { uid: 900 + i, defId: id, star: 1, r, c, lv, qual: qual as 0, affixes: [], ...(partnerDef(id).forge ? { forge } : {}) };
  });
};
for (const [n, s] of Object.entries(ARCH)) { board(s, 1, 0); console.log(`${n}：${s.length} 个伙伴，${s.reduce((m, [id]) => m + starPrice(partnerDef(id), 1), 0)} 金`); }
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const names = Object.keys(ARCH);
console.log(`辅助成长比例 ${CONFIG.buffGrow}`);
for (const [si, [label, lv, q, hp]] of ([['前期 Lv1 普通', 1, 0, 600], ['中前 Lv5 精良', 5, 1, 1200], ['中期 Lv10 史诗', 10, 2, 2500], ['后期 Lv15 传说', 15, 3, 5000]] as const).entries()) {
  const mk = (n: string): Loadout => ({ name: n, icon: 'x', maxHp: hp, board: board(ARCH[n], lv, q, FORGE[si]), effects: [], relicIds: [] });
  const wr = (a: string, b: string) => SEEDS.filter((s) => new Battle(mk(a), mk(b), s).runToEnd() === 0).length / SEEDS.length;
  const avg: Record<string, number> = {};
  const rows = names.map((x) => {
    const cells = names.map((y) => (x === y ? null : wr(x, y)));
    avg[x] = cells.filter((c): c is number => c !== null).reduce((a, b) => a + b, 0) / (names.length - 1);
    return `  ${x.padEnd(5, '　')} ` + cells.map((c) => (c === null ? '  —  ' : `${String(Math.round(c * 100)).padStart(3)}% `)).join(' ') + `  | 平均 ${Math.round(avg[x] * 100)}%`;
  });
  console.log(`\n${label}（主角生命 ${hp}）：行打列\n` + rows.join('\n'));
}
