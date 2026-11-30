// 高塔远征：模拟一个存档连续打很多局（星砂学天赋、强化器物、从营地出发），看多少局能登顶
// npx vite-node scripts/sim-expedition.ts [局数] [难度]
import { Game, type TowerStart, type RunState } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { TOWER_TALENTS, BASE_PACK } from '../src/data/towerTalents';
import { gearUpgradeCost, GEAR_MAX_LV, type Gear } from '../src/core/gear';
const runs = Number(process.argv[2] ?? 30);
const diff = (process.argv[3] ?? 'normal') as any;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
const camps: Record<number, RunState> = {};
const tm = { sand: 0, talents: {} as Record<string, number>, stash: [] as Gear[], mastery: {} as Record<string, number>, camp: 0, summits: 0 };
let stuck = 0;
const score = (g: Gear) => g.q * 10 + g.lv * 3;
for (let i = 0; i < runs; i++) {
  // 花星砂：先学天赋（便宜的先），再强化最好的器物
  for (;;) {
    const opts = TOWER_TALENTS.filter((t) => (tm.talents[t.id] ?? 0) < t.cost.length).map((t) => ({ t, c: t.cost[tm.talents[t.id] ?? 0] })).sort((a, b) => a.c - b.c);
    if (opts.length && tm.sand >= opts[0].c) { tm.sand -= opts[0].c; tm.talents[opts[0].t.id] = (tm.talents[opts[0].t.id] ?? 0) + 1; continue; }
    const g = [...tm.stash].sort((a, b) => score(b) - score(a)).find((x) => x.lv < GEAR_MAX_LV && tm.sand >= gearUpgradeCost(x));
    if (g && !opts.length) { tm.sand -= gearUpgradeCost(g); g.lv++; continue; }
    break;
  }
  const pack = [...tm.stash].sort((a, b) => score(b) - score(a)).slice(0, BASE_PACK + (tm.talents.pack ?? 0));
  tm.stash = tm.stash.filter((x) => !pack.includes(x));
  // 从最高营地出发（太难就退一个营地）
  // 在营地卡住两次就从第 1 层重新组队
  const startFloor = tm.camp >= 10 && stuck < 2 ? Math.min(tm.camp + 1, 51) : 1;
  const start: TowerStart = { gear: pack, talents: { ...tm.talents }, mastery: { ...tm.mastery }, startFloor, cycle: 0, trial: true };
  let g: Game;
  if (startFloor > 1 && camps[startFloor - 1]) { g = new Game(JSON.parse(JSON.stringify(camps[startFloor - 1]))); g.initTower(start, false, 777 + i * 13); }
  else g = Game.newRun(heroes[i % 6], 4242 + i * 31, { mode: 'tower', difficulty: diff, tower: { ...start, startFloor: 1 } });
  for (let k = 0; k < 9000 && g.s.phase.kind !== 'over'; k++) botStep(g, 2);
  const tw = g.s.tower!;
  stuck = startFloor > 1 && g.floor < startFloor + 4 ? stuck + 1 : 0;
  tm.sand += tw.sand;
  for (const [id, xp] of Object.entries(tw.mastery)) tm.mastery[id] = Math.max(tm.mastery[id] ?? 0, xp);
  tm.camp = Math.max(tm.camp, tw.camp ?? 0);
  Object.assign(camps, tw.campSnaps ?? {});
  if (tw.summit) tm.summits++;
  tm.stash.push(...g.allGear());
  // 仓库太多就拆最差的
  tm.stash.sort((a, b) => score(b) - score(a));
  while (tm.stash.length > 12) { const x = tm.stash.pop()!; tm.sand += (x.q + 1) * 4 + x.lv * 3; }
  console.log(`第 ${i + 1} 局：从 ${startFloor} 层出发 → 第 ${g.floor} 层${tw.summit ? '（登顶）' : ''}，星砂 +${tw.sand}（余 ${tm.sand}），器物 ${tm.stash.length}（最好 ${tm.stash.slice(0, 3).map((x) => 'Q' + x.q + '+' + x.lv).join(' ')}），营地 ${tm.camp}`);
}
