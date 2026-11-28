// 机制核查：每种附魔 / 每个伙伴的触发 / 吸血秘宝，实际放进战斗看有没有生效。npx vite-node scripts/mech-check.ts
import { Battle } from '../src/core/battle';
import { PARTNERS, partnerDef } from '../src/data/partners';
import { RELIC_MAP } from '../src/data/relics';
import { findSpot, unlockedSet } from '../src/core/grid';
import type { BattleEvent, Loadout, Placed } from '../src/core/types';

const FULL = unlockedSet(15);
const lo = (board: Placed[], hp = 3000, relics: string[] = []): Loadout => ({ name: 't', icon: '', maxHp: hp, board, effects: relics.map((r) => RELIC_MAP[r].effect), relicIds: relics });
// 对手：几个会挨打 / 会治疗 / 会被冻结的伙伴
const FOE = [{ uid: 900, defId: 'mantis', star: 1 as const, r: 1, c: 1 }, { uid: 901, defId: 'forest_deer', star: 1 as const, r: 1, c: 2 }, { uid: 902, defId: 'iron_wolf', star: 1 as const, r: 1, c: 3 }];
const run = (mine: Placed[], foe = FOE, relics: string[] = [], hp = 3000) => {
  const b = new Battle(lo(mine, hp, relics), lo(foe), 7);
  while (!b.over && b.t < 30) b.step();
  return b;
};
const bad: string[] = [];

// 1) 附魔：每种附魔 × 每档，挂在一个冷却型伙伴上，看有没有对应效果
const kinds = ['poison', 'burn', 'heal', 'shield', 'haste', 'slow', 'freeze'] as const;
for (const k of kinds) for (const lv of [1, 2, 3] as const) {
  const host: Placed = { uid: 1, defId: 'mantis', star: 1, r: 1, c: 1, enchants: [{ k, lv, q: 0.5 }] };
  const ally: Placed = { uid: 2, defId: 'iron_wolf', star: 1, r: 1, c: 2 };
  const b = run([host, ally], FOE, [], 3000);
  const ev = b.events.filter((e) => ('uid' in e && e.uid === 1) || ('from' in e && e.from === 1));
  const ok = k === 'haste' || k === 'slow' || k === 'freeze'
    ? ev.some((e) => e.type === 'unitFx' && e.kind === k)
    : k === 'heal' ? b.events.some((e) => e.type === 'heal' && e.from === 1) || b.events.some((e) => e.type === 'enchant' && e.uid === 1)
    : ev.some((e) => e.type === 'apply' && e.kind === k) || ev.some((e) => e.type === 'damage' && e.kind === k);
  if (!ok) bad.push(`附魔 ${k} Lv${lv} 没有生效`);
}

// 2) 吸血秘宝：主角先掉血，看攻击后有没有回血
{
  const b = new Battle(lo([{ uid: 1, defId: 'mantis', star: 2, r: 1, c: 1 }], 3000, ['fang']), lo(FOE), 7);
  b.heroes[0].hp = 1000;
  while (!b.over && b.t < 10) b.step();
  const heals = b.events.filter((e) => e.type === 'heal' && e.side === 0 && e.from === 1);
  if (!heals.length) bad.push('吸血牙（直接伤害吸血）没有回血');
  else console.log(`吸血牙：10 秒内回血 ${heals.reduce((n, e) => n + (e as Extract<BattleEvent, { type: 'heal' }>).amount, 0)} 点（${heals.length} 次）`);
}

// 3) 每个有触发效果的伙伴：周围摆满各种伙伴，看触发有没有发生
const NEIGHBORS = ['mantis', 'fire_fox', 'gale_hare', 'frost_wisp', 'forest_deer', 'iron_wolf', 'thorn_poison', 'battle_mech', 'red_whelp', 'spark_beetle', 'shaman', 'assembler'];
let checked = 0;
for (const p of PARTNERS) {
  if (!p.triggers?.length || p.token) continue;
  const battleTrig = p.triggers.filter((t) => !['buy', 'sell', 'starUp', 'arenaWin', 'battleWin'].includes(t.on));
  if (!battleTrig.length) continue;
  checked++;
  let fired = false;
  // 试几种摆法：被测伙伴放中间，邻居轮换
  for (let off = 0; off < NEIGHBORS.length && !fired; off += 3) {
    const board: Placed[] = [];
    const spot = findSpot(board, FULL, p.id, [1, 1]) ?? findSpot(board, FULL, p.id)!;
    board.push({ uid: 1, defId: p.id, star: 1, r: spot[0], c: spot[1] });
    let uid = 2;
    for (let i = 0; i < 8; i++) {
      const id = NEIGHBORS[(off + i) % NEIGHBORS.length];
      const s = findSpot(board, FULL, id);
      if (s) board.push({ uid: uid++, defId: id, star: 1, r: s[0], c: s[1] });
    }
    const b = run(board);
    const mine = b.events.filter((e) => ('uid' in e && e.uid === 1 && e.type !== 'spawn') || ('from' in e && e.from === 1));
    const u = b.units[0].find((x) => x.uid === 1);
    fired = mine.some((e) => e.type === 'note' || (e.type === 'activate' && e.via)) || mine.some((e) => e.type === 'activate') || !!(u && Object.values(u.bonus).some((v) => v)) || b.units[0].some((x) => x.uid !== 1 && Object.values(x.bonus).some((v) => v));
  }
  if (!fired) bad.push(`伙伴「${p.name}」的触发效果（${battleTrig.map((t) => t.on).join('/')}）在测试里没有发生`);
}
console.log(`检查了 ${kinds.length * 3} 种附魔、吸血、${checked} 个带触发的伙伴`);
console.log(bad.length ? '有问题：\n' + bad.join('\n') : '全部正常');
