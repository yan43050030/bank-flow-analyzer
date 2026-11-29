# 用 edge-tts 给助眠故事配音（engine: 'edge' 的段落），输出 public/tales/<key>.mp3
#   npx vite-node scripts/tale-list.ts > tales.json && python3 scripts/gen-tale-edge.py tales.json
import asyncio, json, os, subprocess, sys, tempfile
import certifi
if os.path.exists('/root/.ccr/ca-bundle.crt'):
    certifi.where = lambda: '/root/.ccr/ca-bundle.crt'
import edge_tts
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tales')
PROXY = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')

async def one(it, sem):
    dst = os.path.join(OUT, it['key'] + '.mp3')
    if os.path.exists(dst):
        return
    async with sem:
        for _ in range(4):
            try:
                tmp = tempfile.mktemp(suffix='.mp3')
                await edge_tts.Communicate(it['text'], it['voice'], rate=it['rate'], proxy=PROXY).save(tmp)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-ac', '1', '-ar', '24000', '-b:a', '40k', dst], check=True)
                os.remove(tmp)
                print('ok', it['key'], it['text'][:14], flush=True)
                return
            except Exception as e:
                print('retry', it['key'], e, flush=True)
                await asyncio.sleep(3)

async def main(path):
    os.makedirs(OUT, exist_ok=True)
    items = [i for i in json.load(open(path, encoding='utf-8')) if i['engine'] == 'edge']
    sem = asyncio.Semaphore(4)
    await asyncio.gather(*(one(i, sem) for i in items))

asyncio.run(main(sys.argv[1]))
