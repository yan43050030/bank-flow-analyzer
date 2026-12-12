// 首领阵容模板强度对齐：每套模板在几个强度下，和同强度的随机擂台阵容互打，算「难度分」（0~1，0.5 = 和随机阵容一样强）。
// 再在 P+1 量一次斜率，换算成建议的 adj（强度修正），让各套模板强度接近。
// npx vite-node scripts/boss-templates.ts [强度,逗号分隔]   REF=随机参照数（默认 12） S=每对场数（默认 2）
import { genEnemy } from '../src/core/enemy';
import { Battle } from '../src/core/battle';
import { Rng } from '../src/core/rng';
import { CONFIG } from '../src/core/config';
import { SHOP_PARTNERS } from '../src/data/partners';
import { BOSS_TEMPLATES, type BossTemplate } from '../src/data/bossTemplates';
import type { Loadout } from '../src/core/types';
import { applyOverrides } from './lib/measure';
applyOverrides(CONFIG);
const powers = (process.argv[2] ?? '4,7,10,13').split(',').map(Number);
const REF = Number(process.env.REF ?? 12), S = Number(process.env.S ?? 2);
const diff = CONFIG.difficulty.normal;
const gen = (seed: number, p: number, t?: BossTemplate) => genEnemy(new Rng(seed), p + (t?.adj ?? 0), 'arena', diff, SHOP_PARTNERS, { template: t }).loadout;
// x 当敌人打 y：x 输了按 y 掉血 0~0.5，x 赢了按自己剩血 0.5~1
const pain = (x: Loadout, y: Loadout, seed: number) => {
  let v = 0;
  for (let i = 0; i < S; i++) {
    const b = new Battle({ ...y, phase2: undefined }, JSON.parse(JSON.stringify(x)), seed * 7 + i);
    const [h0, h1] = b.heroes;
    v += b.runToEnd() === 0 ? 0.5 * (1 - Math.max(0, h0.hp) / h0.maxHp) : 0.5 + 0.5 * Math.max(0, h1.hp) / h1.maxHp;
  }
  return v / S;
};
const score = (p: number, t: BossTemplate | undefined, refs: Loadout[]) => {
  let v = 0, n = 0;
  for (let s = 0; s < 3; s++) { const x = gen(900 + s * 13, p, t); refs.forEach((y, j) => { v += pain(x, y, s * 100 + j); n++; }); }
  return v / n;
};
// RR=1：模板之间互打循环赛（模板普遍碾压随机阵容时，用这个比相对强弱）
if (process.env.RR) {
  const sc: Record<string, number[]> = {};
  for (const p of powers) {
    const L = BOSS_TEMPLATES.map((t, i) => [0, 1].map((s) => gen(700 + i * 11 + s * 3, p, t)));
    const v = BOSS_TEMPLATES.map(() => 0);
    let n = 0;
    BOSS_TEMPLATES.forEach((_, x) => BOSS_TEMPLATES.forEach((__, y) => { if (x === y) return; for (const a of L[x]) for (const b of L[y]) v[x] += pain(a, b, x * 31 + y); }));
    n = (BOSS_TEMPLATES.length - 1) * 4;
    BOSS_TEMPLATES.forEach((t, i) => (sc[t.id] ??= []).push(v[i] / n));
  }
  console.log(`模板循环赛（作为敌人的难度分，0.5 = 平均）  ${powers.map((p) => `P${p}`.padStart(6)).join('')}   平均   当前血量系数`);
  for (const t of BOSS_TEMPLATES) { const d = sc[t.id]; const m = d.reduce((a, b) => a + b, 0) / d.length; console.log(`${(t.name + '      ').slice(0, 6)} ${t.id.padEnd(15)}${d.map((x) => x.toFixed(2).padStart(6)).join('')}   ${m.toFixed(2)}   ${t.hpK ?? 1}`); }
  process.exit(0);
}
const rows: Record<string, number[]> = {};
const slope: Record<string, number[]> = {};
for (const p of powers) {
  const refs = Array.from({ length: REF }, (_, i) => gen(5000 + i * 31, p));
  const base = score(p, undefined, refs);
  console.log(`强度 ${p}：随机阵容自身 ${base.toFixed(2)}`);
  for (const t of BOSS_TEMPLATES) {
    const a = score(p, t, refs), b = score(p + 1, t, refs);
    (rows[t.id] ??= []).push(a - base);
    (slope[t.id] ??= []).push(Math.max(0.03, b - a));
  }
}
console.log(`\n模板            ${powers.map((p) => `P${p}`.padStart(7)).join('')}   平均差   建议 adj（当前 adj 之上再加）`);
for (const t of BOSS_TEMPLATES) {
  const d = rows[t.id], m = d.reduce((a, b) => a + b, 0) / d.length;
  const sl = slope[t.id].reduce((a, b) => a + b, 0) / slope[t.id].length;
  console.log(`${(t.name + '       ').slice(0, 7)} ${t.id.padEnd(15)}${d.map((x) => (x >= 0 ? '+' : '') + x.toFixed(2)).map((x) => x.padStart(7)).join('')}   ${(m >= 0 ? '+' : '') + m.toFixed(2)}   ${(-m / sl).toFixed(2)}`);
}
