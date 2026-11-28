"""重新生成书法标题字体子集（新增了文字后运行）：python3 scripts/build-font.py
从 Google Fonts 按"游戏里用到的字"取 马善政毛笔楷书（Ma Shan Zheng，OFL 授权），写到 src/fonts/。
"""
import glob, os, re, urllib.parse, urllib.request

chars = set('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz★☆·—…，。！？：；（）《》「」【】+-/%')
for f in glob.glob('src/**/*.ts', recursive=True):
    for ch in open(f, encoding='utf-8').read():
        o = ord(ch)
        if 0x3000 <= o <= 0x9fff or 0xff00 <= o <= 0xffef or 0x2000 <= o <= 0x206f:
            chars.add(ch)
chars = ''.join(sorted(chars))
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'}
for old in glob.glob('src/fonts/mashanzheng-*.woff2'):
    os.remove(old)
faces = []
for n, i in enumerate(range(0, len(chars), 350)):
    ch = chars[i:i + 350]
    css = urllib.request.urlopen(urllib.request.Request('https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&display=swap&text=' + urllib.parse.quote(ch), headers=UA), timeout=30).read().decode()
    src = re.search(r'url\((https://[^)]+)\)', css).group(1)
    data = urllib.request.urlopen(urllib.request.Request(src, headers=UA), timeout=30).read()
    open(f'src/fonts/mashanzheng-{n}.woff2', 'wb').write(data)
    faces.append(f"@font-face {{ font-family: 'HDQX Brush'; src: url('./mashanzheng-{n}.woff2') format('woff2'); font-display: swap; unicode-range: {','.join('U+%X' % ord(c) for c in ch)}; }}")
open('src/fonts/fonts.css', 'w').write('/* 马善政毛笔楷书（Ma Shan Zheng，SIL Open Font License），只打包游戏里用到的字，分成几块按需加载 */\n' + '\n'.join(faces) + '\n')
print(len(chars), 'chars,', len(faces), 'files')
