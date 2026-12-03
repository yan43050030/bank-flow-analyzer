// 收集玩家阵容 → src/data/lineupsCommunity.ts
// 用法：
//   npx vite-node scripts/collect-lineups.ts 文件1.txt 文件2.txt   （文件里是 HDQXB1: 收集码或 HDQX1: 冠军码，可以混在聊天文字里）
//   npx vite-node scripts/collect-lineups.ts --url https://xxx.workers.dev   （从收集服务器拉取）
// 会去重、检查伙伴 / 秘宝 / 主角在当前版本里都存在；冠军阵容用强度分过滤掉太弱的。
import { readFileSync, writeFileSync } from 'node:fs';
import { decodeChampion, championScore, type Champion } from '../src/core/champion';
import { decodeLineupBatch, type LineupItem } from '../src/ui/upload';
import { COMMUNITY_GHOSTS, UPLOADED_CHAMPIONS } from '../src/data/lineupsCommunity';
import { BUILTIN_CHAMPIONS } from '../src/data/champions';
import { PARTNER_MAP } from '../src/data/partners';
import { HERO_MAP, RELIC_MAP } from '../src/data/relics';
import type { Ghost } from '../src/core/run';

async function main() {
  const args = process.argv.slice(2);
  const items: LineupItem[] = [];
  const champCodes: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--url') {
      let cursor: string | null = '';
      do {
        const r = await fetch(args[++i].replace(/\/$/, '') + '/list' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
        const j = (await r.json()) as { items: LineupItem[]; cursor: string | null };
        items.push(...j.items);
        cursor = j.cursor;
      } while (cursor);
      continue;
    }
    const txt = readFileSync(args[i], 'utf8');
    for (const m of txt.match(/HDQXB1:[A-Za-z0-9+/=]+/g) ?? []) items.push(...(decodeLineupBatch(m) ?? []));
    champCodes.push(...(txt.match(/HDQX1:[A-Za-z0-9+/=]+/g) ?? []));
  }
  for (const it of items) if (it.kind === 'champion' && it.code) champCodes.push(it.code);

  const okBoard = (b: { defId: string }[]) => b.length > 0 && b.every((u) => PARTNER_MAP[u.defId]);
  const okRelics = (r: string[]) => r.every((id) => RELIC_MAP[id]);
  const key = (g: { heroId: string; board: { defId: string; star: number; r: number; c: number }[] }) => g.heroId + '|' + g.board.map((u) => `${u.defId}${u.star}@${u.r},${u.c}`).sort().join(',');

  // 关卡阵容
  const ghosts: Ghost[] = [...COMMUNITY_GHOSTS];
  const seen = new Set(ghosts.map((g) => key(g) + (g.mode ?? 'classic') + (g.mode === 'story' ? g.segment : g.arena)));
  let addG = 0;
  for (const it of items) {
    if (it.kind !== 'stage' || !it.ghost) continue;
    if ((it.mode !== 'classic' && it.mode !== 'story') || it.node !== 'arena') continue; // 经典 / 故事的擂台用真实阵容（首领不换）
    if (it.mode === 'story' && typeof it.segment !== 'number') continue;
    const g = it.ghost as Ghost;
    if (!HERO_MAP[g.heroId] || !okBoard(g.board) || !okRelics(g.relics ?? [])) continue;
    const k = key(g) + it.mode + (it.mode === 'story' ? it.segment : g.arena);
    if (seen.has(k)) continue;
    seen.add(k);
    ghosts.push({ arena: g.arena, heroId: g.heroId, level: g.level, board: g.board, relics: g.relics ?? [], bonusHp: g.bonusHp, difficulty: it.difficulty, community: true, ...(it.mode === 'story' ? { mode: 'story' as const, segment: it.segment } : {}) });
    addG++;
  }

  // 冠军阵容
  const champs: Champion[] = [...UPLOADED_CHAMPIONS];
  const cseen = new Set([...BUILTIN_CHAMPIONS].map(key));
  let addC = 0, weak = 0;
  for (const code of champCodes) {
    const c = decodeChampion(code);
    if (!c || !HERO_MAP[c.heroId] || !okBoard(c.board) || !okRelics(c.relics)) continue;
    if (cseen.has(key(c))) continue;
    cseen.add(key(c));
    // 太弱的冠军不收（强度分低于内置最弱的一档）
    const sc = championScore(c);
    if (sc < 2) { weak++; continue; }
    champs.push({ ...c, id: `upload-${Date.now().toString(36)}-${addC}`, builtin: true });
    addC++;
  }

  const head = readFileSync('src/data/lineupsCommunity.ts', 'utf8').split('export const COMMUNITY_GHOSTS')[0];
  writeFileSync('src/data/lineupsCommunity.ts', `${head}export const COMMUNITY_GHOSTS: Ghost[] = ${JSON.stringify(ghosts, null, 1)};\n\nexport const UPLOADED_CHAMPIONS: Champion[] = ${JSON.stringify(champs, null, 1)};\n`);
  const byArena = new Map<string, number>();
  for (const g of ghosts) { const k = g.mode === 'story' ? `${g.difficulty} 故事第${(g.segment ?? 0) + 1}段` : `${g.difficulty} 第${g.arena + 1}座`; byArena.set(k, (byArena.get(k) ?? 0) + 1); }
  console.log(`读到 ${items.length} 条收集、${champCodes.length} 个冠军码`);
  console.log(`新增关卡阵容 ${addG}（共 ${ghosts.length}），新增冠军 ${addC}（太弱跳过 ${weak}，共 ${champs.length}）`);
  console.log([...byArena].sort().map(([k, n]) => `${k}: ${n}`).join('\n'));
}
void main();
