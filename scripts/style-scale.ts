// 按流派整体缩放数值（等金币对抗校准用）：SCALE='{"burn":0.85,"attack":1.2}' npx tsx scripts/style-scale.ts > 数值.json
import { PARTNERS } from '../src/data/partners';
const SCALE = JSON.parse(process.env.SCALE ?? '{}') as Record<string, number>;
const TIME = new Set(['haste', 'slow', 'freeze', 'detonate']);
const out: Record<string, { cd?: number; values: { kind: string; value: number }[] }> = {};
for (const p of PARTNERS) {
  if (p.token || p.retired) continue;
  const f = SCALE[(p.styles ?? [])[0] ?? 'attack'];
  if (!f || f === 1) continue;
  const acts = [...p.actions, ...(p.triggers ?? []).flatMap((t) => t.actions ?? []), ...(p.deathActions ?? [])];
  out[p.id] = { cd: p.cd, values: acts.map((a) => ({ kind: a.kind, value: TIME.has(a.kind) ? a.value : Math.max(1, Math.round(a.value * f)) })) };
}
console.log(JSON.stringify(out));
