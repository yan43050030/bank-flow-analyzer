// 整局强度评估：开局送一张某伙伴、电脑优先买它，打 N 局经典模式，看比"同种族但不指定这张卡"多拿多少奖杯
// npx vite-node scripts/sim-card.ts [分片号] [分片数] [每张卡局数] [难度] > 结果.jsonl
import { Game } from '../src/core/run';
import { botStep } from '../src/core/bot';
import { SHOP_PARTNERS } from '../src/data/partners';
const shard = Number(process.argv[2] ?? 0), shards = Number(process.argv[3] ?? 1), N = Number(process.argv[4] ?? 16);
const diff = (process.argv[5] ?? 'hard') as any;
const heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
function play(card: string | null, race: string, i: number) {
  const g = Game.newRun(heroes[i % 6], 7700 + i * 101 + Number(process.env.SEED ?? 0) * 100003, { mode: 'classic', difficulty: diff, championFight: false });
  if (card) g.acquire(card);
  const prefer = { races: [race], ids: card ? [card] : [] };
  for (let k = 0; k < 2500 && g.s.phase.kind !== 'over'; k++) botStep(g, 2, prefer);
  const won = g.s.phase.kind === 'over' && g.s.phase.won;
  return { t: g.s.trophies + (won ? 1 : 0), w: won ? 1 : 0 };
}
const cards = SHOP_PARTNERS.filter((p) => !p.token);
const jobs: (string | null)[] = [];
for (const r of ['beast', 'dragon', 'mech', 'plant', 'spirit', 'neutral']) jobs.push('race:' + r);
const only = process.env.CARDS?.split(',');
for (const p of cards) if (!only || only.includes(p.id)) jobs.push(p.id);
jobs.forEach((j, idx) => {
  if (idx % shards !== shard) return;
  let t = 0, w = 0;
  const isRace = j!.startsWith('race:');
  const card = isRace ? null : j!;
  const race = isRace ? j!.slice(5) : cards.find((p) => p.id === j)!.race;
  for (let i = 0; i < N; i++) { const r = play(card, race, i); t += r.t; w += r.w; }
  console.log(JSON.stringify({ id: j, race, t: t / N, w: w / N, n: N }));
});
