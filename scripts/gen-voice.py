# 生成配音：npx vite-node scripts/voice-list.ts > voice.json && python3 scripts/gen-voice.py voice.json
# 需要 pip install edge-tts，并装好 ffmpeg；输出 public/voice/<key>.mp3（单声道 32kbps）
import asyncio, json, os, subprocess, sys, tempfile
import certifi
if os.path.exists('/root/.ccr/ca-bundle.crt'):
    certifi.where = lambda: '/root/.ccr/ca-bundle.crt'
import edge_tts

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'voice')
PROXY = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')

async def one(item, sem):
    dst = os.path.join(OUT, item['key'] + '.mp3')
    if os.path.exists(dst):
        return
    async with sem:
        for attempt in range(3):
            try:
                tmp = tempfile.mktemp(suffix='.mp3')
                c = edge_tts.Communicate(item['text'], item['voice'], rate=item.get('rate') or '+0%', pitch=item.get('pitch') or '+0Hz', proxy=PROXY)
                await c.save(tmp)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-ac', '1', '-ar', '22050', '-b:a', '32k', dst], check=True)
                os.remove(tmp)
                print('ok', item['key'], item['text'][:16])
                return
            except Exception as e:
                print('retry', item['key'], e)
                await asyncio.sleep(2)

async def main(path):
    os.makedirs(OUT, exist_ok=True)
    items = json.load(open(path, encoding='utf-8'))
    sem = asyncio.Semaphore(4)
    await asyncio.gather(*(one(i, sem) for i in items))
    keep = {i['key'] + '.mp3' for i in items}
    for f in os.listdir(OUT):
        if f not in keep:
            os.remove(os.path.join(OUT, f))

asyncio.run(main(sys.argv[1]))
