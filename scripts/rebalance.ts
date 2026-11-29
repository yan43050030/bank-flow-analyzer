// 按强度标准自动调平：npx tsx scripts/rebalance.ts > /tmp/rebalance.json
// 超出 ±20% 的伙伴：数值型按比例缩放主效果，纯辅助 / 触发型调冷却或触发效果。迭代几轮（燃烧等是非线性的）
import { PARTNERS } from '../src/data/partners';
import { rate, BAND } from '../src/core/rating';
import type { PartnerDef } from '../src/core/types';

const TIME = new Set(['haste', 'slow', 'freeze']);
const SKIP = new Set(['pawn_imp', 'gold_beetle', 'merchant_rat', 'forest_deer']); // 经济型价值在金币；林间鹿的治疗在测试里被剧毒对手放大
const changed = new Set<string>();
// 护栏：相对原始数值最多 ×0.7 ~ ×1.4；冷却最多 ×0.8 ~ ×1.25 且不低于 4 秒（控制 / 加速不能连锁）
const MIN_F = Number(process.env.MIN_F ?? 0.7), MAX_F = Number(process.env.MAX_F ?? 1.4);
const allActs = (p: PartnerDef) => [...p.actions, ...(p.triggers ?? []).flatMap((t) => t.actions ?? []), ...(p.deathActions ?? [])];
const orig = new Map(PARTNERS.map((p) => [p.id, { cd: p.cd, vals: allActs(p).map((a) => a.value) }]));

function scaleDef(p: PartnerDef, f: number) {
  const o = orig.get(p.id)!;
  const acts = allActs(p);
  const idx = acts.map((a, i) => (!TIME.has(a.kind) && a.kind !== 'detonate' ? i : -1)).filter((i) => i >= 0);
  let did = false;
  if (idx.length) {
    for (const i of idx) {
      const nv = Math.max(1, Math.round(Math.max(o.vals[i] * MIN_F, Math.min(o.vals[i] * MAX_F, acts[i].value * f))));
      if (nv !== acts[i].value) { acts[i].value = nv; did = true; }
    }
  } else if (p.cd !== undefined && o.cd !== undefined) {
    const nc = Math.round(Math.max(4, o.cd * 0.8, Math.min(o.cd * 1.25, p.cd / f)) * 2) / 2;
    if (nc !== p.cd) { p.cd = nc; did = true; }
  }
  return did;
}

for (let round = 0; round < 4; round++) {
  let n = 0;
  for (const p of PARTNERS) {
    if (p.token || p.retired || SKIP.has(p.id)) continue;
    const r = rate(p.id, 1);
    if (r.ratio >= 1 - BAND * 0.6 && r.ratio <= 1 + BAND * 0.6) continue; // 往中间靠一点
    if (round > 0 && r.ratio >= 1 - BAND && r.ratio <= 1 + BAND) continue;
    // 缩放系数：收敛到目标，单轮最多 ×0.6 ~ ×1.7
    const f = Math.max(0.6, Math.min(1.7, Math.pow(1 / Math.max(0.05, r.ratio), 0.8)));
    if (scaleDef(p, f)) { changed.add(p.id); n++; }
  }
  console.error(`第 ${round + 1} 轮调整 ${n} 个`);
  if (!n) break;
}
const out: Record<string, { cd?: number; values: { kind: string; value: number }[] }> = {};
for (const id of changed) {
  const p = PARTNERS.find((x) => x.id === id)!;
  out[id] = { cd: p.cd, values: allActs(p).map((a) => ({ kind: a.kind, value: a.value })) };
}
const left = PARTNERS.filter((p) => !p.token && !p.retired).map((p) => rate(p.id, 1)).filter((r) => r.verdict !== '标准');
console.error('仍不在标准内：', left.map((r) => `${r.name}×${r.ratio}`).join('、'));
console.log(JSON.stringify(out, null, 1));
