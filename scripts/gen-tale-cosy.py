# 用 CosyVoice2 给助眠故事配音（engine: 'cosy' 的段落），输出 public/tales/<key>.mp3
# 先装好 CosyVoice（见 docs/voice.md），再：
#   npx vite-node scripts/tale-list.ts > tales.json
#   <CosyVoice 的 python> scripts/gen-tale-cosy.py tales.json
# voice 字段是参考音色（REF_DIR 下的 <voice>.wav），rate 字段是语气指令
import json, os, subprocess, sys, tempfile, time
COSY = os.environ.get('COSY_DIR', '/root/tts/CosyVoice')
MODEL = os.environ.get('COSY_MODEL', '/root/tts/CosyVoice2-0.5B')
REF_DIR = os.environ.get('COSY_REF', '/root/tts/ref')
sys.path.insert(0, COSY); sys.path.insert(0, COSY + '/third_party/Matcha-TTS')
from cosyvoice.cli.cosyvoice import CosyVoice2
import torch, torchaudio

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tales')
SPEED = float(os.environ.get('COSY_SPEED', '0.92'))

def main(path, only=None):
    os.makedirs(OUT, exist_ok=True)
    items = [i for i in json.load(open(path, encoding='utf-8')) if i['engine'] == 'cosy' and (not only or i['tale'] == only)]
    todo = [i for i in items if not os.path.exists(os.path.join(OUT, i['key'] + '.mp3'))]
    # 每次最多生成多少段（分批跑，避免一次跑太久）；COSY_MAX=0 表示不限
    cap = int(os.environ.get('COSY_MAX', '0'))
    if cap > 0:
        todo = todo[:cap]
    print(f'{len(items)} 段，待生成 {len(todo)}', flush=True)
    if not todo:
        return
    torch.set_num_threads(os.cpu_count() or 4)
    m = CosyVoice2(MODEL, load_jit=False, load_trt=False, fp16=False)
    t0 = time.time()
    for n, it in enumerate(todo):
        ref = os.path.join(REF_DIR, it['voice'] + '.wav')
        chunks = [o['tts_speech'] for o in m.inference_instruct2(it['text'], it['rate'] + '<|endofprompt|>', ref, stream=False, speed=SPEED)]
        wav = tempfile.mktemp(suffix='.wav')
        torchaudio.save(wav, torch.cat(chunks, dim=1), m.sample_rate)
        dst = os.path.join(OUT, it['key'] + '.mp3')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '40k', dst], check=True)
        os.remove(wav)
        print(f'ok {n + 1}/{len(todo)} {it["key"]} {it["text"][:14]} ({time.time() - t0:.0f}s)', flush=True)

main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
