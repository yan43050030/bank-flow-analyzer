# 主角数值批量修改：python3 scripts/hero-tune.py '{"alchemist":{"hp":225,"effect":{"poisonPct":10}}, ...}'
# effect 里的数字会同时替换说明文字里对应的旧数字（按出现顺序匹配同一个数）
import json, re, sys
cfg = json.loads(sys.argv[1])
p = 'src/data/relics.ts'; s = open(p).read()
for hid, c in cfg.items():
    st = s.index(f"id: '{hid}'"); en = s.index("\n  },", st); b = s[st:en]
    if 'hp' in c: b = re.sub(r"hp: \d+", f"hp: {c['hp']}", b, count=1)
    for k, v in c.get('effect', {}).items():
        m = re.search(r"effect: \{[^}]*\b" + k + r": (\d+(?:\.\d+)?)", b)
        if not m: print('缺少', hid, k); continue
        old = m.group(1)
        b = b[:m.start(1)] + str(v) + b[m.end(1):]
        # 说明文字（desc）里的同一个数字也换掉
        d = re.search(r"desc: '([^']*)'", b)
        if d and old in d.group(1):
            nd = re.sub(r"(?<!\d)" + re.escape(old) + r"(?!\d)", str(v), d.group(1), count=1)
            b = b[:d.start(1)] + nd + b[d.end(1):]
    s = s[:st] + b + s[en:]
open(p, 'w').write(s)
