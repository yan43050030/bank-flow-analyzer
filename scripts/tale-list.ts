// 列出助眠故事要配音的段落：npx vite-node scripts/tale-list.ts > tales.json
// 然后 edge 用 python3 scripts/gen-voice.py 的同类流程，cosy 用 scripts/gen-tale-cosy.py
import { PENDING_TALES, TALES } from '../src/data/tales';
import { paraKey, paras } from '../src/data/tales/types';
const out: { key: string; text: string; engine: string; voice: string; rate: string; tale: string }[] = [];
for (const t of [...TALES, ...PENDING_TALES]) for (const s of t.scenes) for (const p of paras(s)) out.push({ key: paraKey(t, p), text: p, engine: t.engine, voice: t.voice, rate: t.rate, tale: t.id });
console.log(JSON.stringify(out));
