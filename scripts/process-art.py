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


# 需要抠绿幕的界面素材
KEYED = ('ui_frame', 'ui_btn', 'ui_ribbon', 'ui_divider', 'ui_node_frame', 'map_scroll', 'home_')


def chroma_key(im):
    """纯绿（#00FF00 附近）变透明；半绿的边缘像素降低绿色、按程度半透明"""
    import numpy as np
    a = np.asarray(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    greenness = g - np.maximum(r, b)          # 绿得越多越像背景
    # 绿幕不一定是纯 #00FF00（AI 常给偏暗 / 偏黄的绿）：明显偏绿就当背景
    alpha = np.clip(1 - (greenness - 25) / 40, 0, 1)
    # 去绿边：绿色通道压到不超过红蓝的较大值
    g2 = np.where(greenness > 0, np.maximum(r, b) + greenness * alpha * 0.3, g)
    out = np.dstack([r, np.minimum(g, g2), b, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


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
    elif name.startswith(KEYED):
        # 绿幕素材：抠掉纯绿背景（含边缘发绿），裁掉多余透明边，保留透明通道
        src = Image.open(path).convert('RGB')
        if name.startswith(('ui_frame', 'ui_node_frame', 'map_scroll')):
            # 边框上下对称：水印压在底边上，用上边翻转过来盖住底部，不裁掉底边
            w0, h0 = src.size
            band = int(h0 * 0.14)
            src.paste(src.crop((0, 0, w0, band)).transpose(Image.FLIP_TOP_BOTTOM), (0, h0 - band))
        else:
            src = no_watermark(src, 0.06)
        rgba = chroma_key(src)
        bbox = rgba.getchannel('A').getbbox()
        if bbox:
            rgba = rgba.crop(bbox)
        w = 900 if name == 'map_scroll' else 600
        if rgba.size[0] > w:
            rgba = rgba.resize((w, round(rgba.size[1] * w / rgba.size[0])), Image.LANCZOS)
        rgba.save(f'{DST}/{name}.webp', 'WEBP', quality=90, method=6)
        done += 1
        continue
    elif name.endswith('_full') or name.startswith(('bg_', 'ui_')):
        out, img = name, fit_width(no_watermark(im), 720)
    elif name.startswith('event_'):
        out, img = name, fit_width(no_watermark(im, 0.1), 900)
    else:
        out, img = name, square(no_watermark(im), 384)
    img.save(f'{DST}/{out}.webp', 'WEBP', quality=80, method=6)
    done += 1
print('processed', done)
