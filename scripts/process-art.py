"""处理 art-inbox/ 里的 AI 美术图：去掉右下角水印、裁切、缩放，输出到 public/art/*.webp。
用法：python3 scripts/process-art.py [logo编号]
"""
import os, sys, glob
from PIL import Image

SRC, DST = 'art-inbox', 'public/art'
LOGO = sys.argv[1] if len(sys.argv) > 1 else '3'
os.makedirs(DST, exist_ok=True)


def no_watermark(im, frac=0.085):
    """水印在右下角底部约 7% 的高度内，裁掉底部一条"""
    w, h = im.size
    return im.crop((0, 0, w, int(h * (1 - frac))))


def fit_width(im, width):
    w, h = im.size
    return im.resize((width, round(h * width / w)), Image.LANCZOS) if w > width else im


def square(im, size):
    w, h = im.size
    s = min(w, h)
    left = (w - s) // 2
    return im.crop((left, 0, left + s, s)).resize((size, size), Image.LANCZOS)


done = 0
for path in sorted(glob.glob(f'{SRC}/*')):
    name = os.path.splitext(os.path.basename(path))[0]
    im = Image.open(path).convert('RGB')
    if name == 'app_icon':
        sq = square(no_watermark(im, 0.07), 1024)
        sq.save('resources/icon.png')
        continue
    if name.startswith('ui_logo'):
        if name != 'ui_logo' + LOGO:
            continue
        out, img = 'ui_logo', fit_width(no_watermark(im), 720)
    elif name.endswith('_full') or name.startswith(('bg_', 'ui_')):
        out, img = name, fit_width(no_watermark(im), 720)
    elif name.startswith('event_'):
        out, img = name, fit_width(no_watermark(im, 0.1), 900)
    else:
        out, img = name, square(no_watermark(im), 384)
    img.save(f'{DST}/{out}.webp', 'WEBP', quality=80, method=6)
    done += 1
print('processed', done)
