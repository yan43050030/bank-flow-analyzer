"""给纯色底的主角图换上场景背景：去掉与边缘相连的纯色底，抠出人物，合成到场景图上。
用法：python3 scripts/hero-backdrop.py   （处理 public/art/hero_<id>.webp 与 hero_<id>_full.webp）
原图会先备份到 art-src/heroes/（不进游戏包），重复运行时从备份读取。
"""
import os
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
from scipy import ndimage

ART = 'public/art'
BACKUP = 'art-src/heroes'
SCENES = {  # 主角 → 场景背景
    'keeper': 'bg_title',
    'tamer': 'bg_ch1',
    'alchemist': 'bg_ch4',
    'machinist': 'bg_ch3',
}
GLOW = {'keeper': (255, 190, 90), 'tamer': (255, 170, 90), 'alchemist': (140, 255, 110), 'machinist': (120, 200, 255)}
os.makedirs(BACKUP, exist_ok=True)


def load_src(name):
    bk = f'{BACKUP}/{name}.webp'
    if not os.path.exists(bk):
        Image.open(f'{ART}/{name}.webp').save(bk, 'WEBP', quality=95)
    return Image.open(bk).convert('RGB')


def cutout(im, tol=42):
    """与图片边缘相连、颜色接近边缘中位色的区域当作背景"""
    a = np.asarray(im).astype(np.int16)
    h, w, _ = a.shape
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(axis=2))
    cand = dist < tol
    lab, n = ndimage.label(cand)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(edge_labels))
    # 被人物围住的大块底色（两腿之间、手臂下面）：颜色更严格地接近底色、面积够大，也算背景
    tight = dist < tol * 0.7
    lab2, n2 = ndimage.label(tight)
    if n2:
        sizes = ndimage.sum(np.ones_like(dist), lab2, index=np.arange(1, n2 + 1))
        means = ndimage.mean(dist, lab2, index=np.arange(1, n2 + 1))
        big = [i + 1 for i, (sz, m) in enumerate(zip(sizes, means)) if sz > h * w * 0.002 and m < tol * 0.45]
        bgmask |= np.isin(lab2, big)
    bgmask = ndimage.binary_opening(bgmask, iterations=1)
    fg = ~bgmask
    # 只补人物身上的小洞（大洞是被围住的背景）
    holes = ndimage.binary_fill_holes(fg) & ~fg
    lab3, n3 = ndimage.label(holes)
    if n3:
        sizes3 = ndimage.sum(np.ones_like(dist), lab3, index=np.arange(1, n3 + 1))
        small = [i + 1 for i, sz in enumerate(sizes3) if sz < h * w * 0.0006]
        fg |= np.isin(lab3, small)
    fg = ndimage.binary_opening(fg, iterations=2)
    alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    # 边缘残留的紫色往人物颜色收一收：边缘像素降低饱和
    return alpha


def cover(scene, size):
    sw, sh = scene.size
    w, h = size
    k = max(w / sw, h / sh)
    scene = scene.resize((round(sw * k), round(sh * k)), Image.LANCZOS)
    left = (scene.size[0] - w) // 2
    top = max(0, (scene.size[1] - h) // 3)
    return scene.crop((left, top, left + w, top + h))


def compose(hero, name, im, alpha):
    w, h = im.size
    scene = cover(Image.open(f'{ART}/{SCENES[hero]}.webp').convert('RGB'), (w, h))
    scene = scene.filter(ImageFilter.GaussianBlur(2.2))  # 景深
    scene = ImageEnhance.Brightness(scene).enhance(0.78)
    # 暗角
    vig = Image.new('L', (w, h), 0)
    ImageDraw.Draw(vig).ellipse((-w * 0.25, -h * 0.15, w * 1.25, h * 1.2), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(min(w, h) / 6))
    scene = Image.composite(scene, Image.new('RGB', (w, h), (10, 6, 16)), vig)
    out = scene.convert('RGBA')
    a = np.asarray(alpha)
    ys, xs = np.nonzero(a > 128)
    if len(ys):
        # 脚下阴影
        feet_y = ys.max()
        x0, x1 = np.percentile(xs[ys > feet_y - h * 0.08], [5, 95]) if (ys > feet_y - h * 0.08).any() else (w * 0.3, w * 0.7)
        sh = Image.new('L', (w, h), 0)
        cx = (x0 + x1) / 2
        rx = max(30, (x1 - x0) * 0.75)
        ImageDraw.Draw(sh).ellipse((cx - rx, feet_y - h * 0.025, cx + rx, feet_y + h * 0.025), fill=170)
        sh = sh.filter(ImageFilter.GaussianBlur(h * 0.015))
        out = Image.composite(Image.new('RGBA', (w, h), (0, 0, 0, 255)), out, sh)
    # 轮廓光：人物剪影放大模糊，用主题色铺在身后
    glow = alpha.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(14))
    glow = glow.point(lambda v: int(v * 0.55))
    out = Image.composite(Image.new('RGBA', (w, h), GLOW[hero] + (255,)), out, glow)
    figure = im.convert('RGBA')
    figure.putalpha(alpha)
    out.alpha_composite(figure)
    out.convert('RGB').save(f'{ART}/{name}.webp', 'WEBP', quality=88, method=6)
    print('done', name)


for hero in SCENES:
    for suffix in ('_full', ''):
        name = f'hero_{hero}{suffix}'
        im = load_src(name)
        compose(hero, name, im, cutout(im))
