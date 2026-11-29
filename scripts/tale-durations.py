# 统计每段故事配音的时长，写进 src/data/tales/durations.json（播放器用来显示进度和总时长）
#   npx vite-node scripts/tale-list.ts > tales.json && python3 scripts/tale-durations.py tales.json
import json, os, subprocess, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
items = json.load(open(sys.argv[1], encoding='utf-8'))
out, keep = {}, set()
for it in items:
    keep.add(it['key'] + '.mp3')
    f = os.path.join(ROOT, 'public', 'tales', it['key'] + '.mp3')
    if os.path.exists(f):
        out[it['key']] = round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])), 2)
json.dump(out, open(os.path.join(ROOT, 'src', 'data', 'tales', 'durations.json'), 'w'), separators=(',', ':'))
# 删掉不再用到的旧配音
for f in os.listdir(os.path.join(ROOT, 'public', 'tales')):
    if f.endswith('.mp3') and f not in keep:
        os.remove(os.path.join(ROOT, 'public', 'tales', f))
print(f'{len(out)}/{len(items)} 段有配音')
