# 配音流程

## 两套配音

| 用途 | 工具 | 说明 |
|---|---|---|
| 剧情 / 战斗台词（`public/voice/`） | edge-tts | `scripts/voice-list.ts` → `scripts/gen-voice.py` |
| 睡前故事 · 精品（`engine: 'cosy'`） | CosyVoice2-0.5B（本地，Apache-2.0） | 可以按语气指令说话，更有感情；CPU 上 1 秒音频约 4.5 秒 |
| 睡前故事 · 长篇（`engine: 'edge'`） | edge-tts | 快，适合几十分钟的长篇 |

## 睡前故事

故事文本在 `src/data/tales/*.ts`，每幕一张图（`img` 是 IMAGES 的 key），`text` 每行一段。
每段配音文件名由「引擎 + 声音 + 语速/语气 + 文本」算出，改了哪段只会重新生成那段。

```bash
npx vite-node scripts/tale-list.ts > tales.json
python3 scripts/gen-tale-edge.py tales.json                         # edge 段落
<CosyVoice 的 python> scripts/gen-tale-cosy.py tales.json [故事id]   # cosy 段落（很慢，放后台）
python3 scripts/tale-durations.py tales.json                        # 写时长表，并删掉不再用到的旧配音
```

播放器只显示所有段落都有配音的故事。背景音（雨、风、篝火、虫鸣、溪流）在 `src/ui/ambient.ts` 实时合成，不占安装包。

## 安装 CosyVoice（CPU 即可）

```bash
git clone --depth 1 --recursive https://github.com/FunAudioLLM/CosyVoice.git /root/tts/CosyVoice
uv venv -p 3.10 /root/tts/venv && . /root/tts/venv/bin/activate
uv pip install torch==2.3.1 torchaudio==2.3.1 --index-url https://download.pytorch.org/whl/cpu
uv pip install "setuptools<70" wheel && uv pip install --no-build-isolation openai-whisper==20231117
uv pip install conformer==0.3.2 diffusers==0.29.0 hydra-core==1.3.2 HyperPyYAML==1.2.3 inflect==7.3.1 librosa==0.10.2 \
  lightning==2.2.4 modelscope==1.20.0 omegaconf==2.3.0 onnx==1.16.0 onnxruntime==1.18.0 protobuf==4.25 pyarrow==18.1.0 \
  pydantic==2.7.0 pyworld==0.3.4 rich soundfile==0.12.1 transformers==4.51.3 x-transformers==2.11.24 wetext==0.0.4 \
  wget gdown matplotlib==3.7.5 networkx==3.1 numpy==1.26.4 huggingface_hub
python -c "from huggingface_hub import snapshot_download; snapshot_download('FunAudioLLM/CosyVoice2-0.5B', local_dir='/root/tts/CosyVoice2-0.5B')"
```

参考音色放在 `/root/tts/ref/<声音名>.wav`（16kHz 单声道，6～10 秒），用 edge-tts 读一句中性的话生成即可；
`voice` 字段填这个文件名，`rate` 字段填语气指令（例如"用温柔、轻缓、像在睡前给人讲故事一样的语气，慢慢地说"）。

## 换配音的流程（不影响正在用的旧版）

把新版本放进 `src/data/tales/index.ts` 的 `PENDING_TALES`（同一个 id、换 engine / voice / rate），`tale-list.ts` 会把它也列出来生成。
生成完后把它挪进 `TALES`、删掉旧版，再跑一次 `tale-durations.py`（会顺手删掉旧配音文件）。

## AI 现写的故事

睡前故事页里「让 DeepSeek 写一篇」：DeepSeek 只写文字和挑插画，保存在本机，用手机 / 浏览器自带的中文朗读播放（engine: 'device'）。
