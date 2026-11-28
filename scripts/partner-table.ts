// 导出伙伴数据表：npx vite-node scripts/partner-table.ts > /tmp/x.json
import { PARTNERS, RACE_INFO } from '../src/data/partners';
import { describe } from '../src/ui/describe';
import { scaleAction, scaledCd } from '../src/core/stats';
import { sellPrice, starPrice } from '../src/core/run';
import { partnerScore } from '../src/core/balance';
import type { Star } from '../src/core/types';

const rows = PARTNERS.filter((p) => !p.token).map((p) => {
  const cells = p.size === 's' ? 1 : p.size === 'm' ? 2 : 3;
  const per = ([1, 2, 3] as Star[]).map((st) => {
    const cd = scaledCd(p, st);
    const sum = p.actions.map((a) => scaleAction(a, st)).filter((a) => !['haste', 'slow', 'freeze'].includes(a.kind)).reduce((n, a) => n + a.value * (a.hits ?? 1), 0);
    return {
      star: st,
      cd,
      lines: describe(p, st).lines,
      perSec: cd ? +(sum / cd).toFixed(2) : null,
      buy: starPrice(p, st),
      sell: sellPrice({ uid: 0, defId: p.id, star: st }),
    };
  });
  const sc = partnerScore(p.id, 1);
  return { id: p.id, name: p.name, race: RACE_INFO[p.race].name, tier: p.tier, size: p.size, orient: p.orient, cells, kinds: [...new Set([...p.actions, ...(p.triggers ?? []).flatMap((t) => t.actions ?? [])].map((a) => a.kind))], per, score: sc.value, scorePerCell: sc.perCell };
});
console.log(JSON.stringify(rows));
