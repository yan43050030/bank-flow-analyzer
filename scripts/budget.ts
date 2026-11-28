// 统一预算检查：npx vite-node scripts/budget.ts
import { PARTNERS } from '../src/data/partners';
import { budgetCheck } from '../src/core/balance';

for (const p of PARTNERS.filter((x) => !x.token)) {
  const b = budgetCheck(p.id);
  const flag = b.ratio === null ? '（触发 / 被动，靠实战模拟）' : b.ratio < 0.75 ? '  ← 偏低' : b.ratio > 1.15 ? '  ← 偏高' : '';
  console.log(`${p.name.padEnd(6, '　')} T${p.tier} ${p.size} 预算 ${String(b.budget).padStart(5)}  主动 ${String(b.perSec ?? '—').padStart(5)}  比例 ${b.ratio ?? '—'}${flag}`);
}
