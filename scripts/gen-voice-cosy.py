# 用 CosyVoice2 重新生成剧情 / 战斗台词（public/voice/<key>.mp3），角色设定见 scripts/voice_cast.py
#   npx vite-node scripts/voice-list.ts > voice.json
#   <CosyVoice 的 python> scripts/gen-voice-cosy.py voice.json
# 进度记在 COSY_STATE（默认 /root/tts/voice-done.txt）（中断后重跑会跳过已完成的句子）；装法见 docs/voice.md
import json, os, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__))
COSY = os.environ.get('COSY_DIR', '/root/tts/CosyVoice')
MODEL = os.environ.get('COSY_MODEL', '/root/tts/CosyVoice2-0.5B')
sys.path[:0] = [HERE, COSY, COSY + '/third_party/Matcha-TTS']
from cosyvoice.cli.cosyvoice import CosyVoice2
import torch, torchaudio
from voice_cast import instruct

OUT = os.path.join(HERE, '..', 'public', 'voice')
DONE = os.environ.get('COSY_STATE', '/root/tts/voice-done.txt')

def main(path):
    items = json.load(open(path, encoding='utf-8'))
    done = set(open(DONE).read().split()) if os.path.exists(DONE) else set()
    todo = [i for i in items if i['key'] not in done]
    print(f'{len(items)} 句，待生成 {len(todo)}', flush=True)
    if not todo:
        return
    torch.set_num_threads(os.cpu_count() or 4)
    m = CosyVoice2(MODEL, load_jit=False, load_trt=False, fp16=False)
    t0 = time.time()
    for n, it in enumerate(todo):
        ref, ins = instruct(it['speaker'], it.get('kind'))
        chunks = [o['tts_speech'] for o in m.inference_instruct2(it['text'], ins, ref, stream=False)]
        wav = tempfile.mktemp(suffix='.wav')
        torchaudio.save(wav, torch.cat(chunks, dim=1), m.sample_rate)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '40k', os.path.join(OUT, it['key'] + '.mp3')], check=True)
        os.remove(wav)
        with open(DONE, 'a') as f:
            f.write(it['key'] + '\n')
        print(f'ok {n + 1}/{len(todo)} {it["speaker"]} {it["text"][:14]} ({time.time() - t0:.0f}s)', flush=True)

main(sys.argv[1])
