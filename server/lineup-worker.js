// 荒灯棋匣 · 阵容收集服务（Cloudflare Worker，免费额度足够）
// 部署方法见 docs/lineup-upload.md。需要绑定一个 KV 命名空间，变量名 LINEUPS。
//
// POST /submit   { items: LineupItem[] }   游戏自动上传（每次最多 30 条，每条最大 12 KB）
// GET  /list?cursor=...                     开发者收集（每页最多 200 批）
// GET  /stats                               大致收到了多少批
//
// 不记录 IP、不记录任何个人信息；限流只用当天 + IP 的哈希做计数，1 天后自动过期。

const MAX_ITEM = 12 * 1024;
const MAX_PER_DAY = 300;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors } });

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function valid(it) {
  if (!it || typeof it !== 'object') return false;
  if (it.kind !== 'champion' && it.kind !== 'stage') return false;
  if (typeof it.difficulty !== 'string' || it.difficulty.length > 20) return false;
  if (it.kind === 'champion' && (typeof it.code !== 'string' || !it.code.startsWith('HDQX1:'))) return false;
  if (it.kind === 'stage' && (typeof it.ghost !== 'object' || !Array.isArray(it.ghost.board))) return false;
  return JSON.stringify(it).length <= MAX_ITEM;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    if (req.method === 'POST' && url.pathname === '/submit') {
      let body;
      try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
      const items = Array.isArray(body?.items) ? body.items.slice(0, 30).filter(valid) : [];
      if (!items.length) return json({ ok: true, saved: 0 });
      const day = new Date().toISOString().slice(0, 10);
      const who = await sha(day + (req.headers.get('CF-Connecting-IP') ?? ''));
      const rk = `rate:${day}:${who}`;
      const used = Number((await env.LINEUPS.get(rk)) ?? 0);
      if (used + items.length > MAX_PER_DAY) return json({ error: 'too many today' }, 429);
      await env.LINEUPS.put(rk, String(used + items.length), { expirationTtl: 86400 * 2 });
      // 一批存成一条（免费额度每天 1000 次写入，按批存能多收很多）
      const at = Date.now();
      const key = `B:${at.toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
      await env.LINEUPS.put(key, JSON.stringify(items.map((it) => ({ ...it, at }))));
      return json({ ok: true, saved: items.length });
    }

    if (req.method === 'GET' && url.pathname === '/list') {
      // 每页最多 200 批（每批最多 30 条）；旧版单条记录（L: 开头）也一起返回
      const prefix = url.searchParams.get('old') ? 'L:' : 'B:';
      const res = await env.LINEUPS.list({ prefix, cursor: url.searchParams.get('cursor') ?? undefined, limit: 200 });
      const vals = await Promise.all(res.keys.map(async (k) => JSON.parse((await env.LINEUPS.get(k.name)) ?? 'null')));
      const items = vals.flatMap((v) => (Array.isArray(v) ? v : v ? [v] : []));
      return json({ items, cursor: res.list_complete ? null : res.cursor });
    }

    if (req.method === 'GET' && url.pathname === '/stats') {
      const res = await env.LINEUPS.list({ prefix: 'B:', limit: 1000 });
      return json({ batches: res.keys.length, more: !res.list_complete });
    }

    return json({ ok: true, name: '荒灯棋匣阵容收集' });
  },
};
