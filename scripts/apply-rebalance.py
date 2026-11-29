# 把 rebalance.ts 输出的数值写回 src/data/partners.ts：python3 scripts/apply-rebalance.py 数值.json
import json, re, sys
d = json.load(open(sys.argv[1]))
p = 'src/data/partners.ts'; s = open(p).read()
skipped = []
for pid, info in d.items():
    st = s.index(f"id: '{pid}'"); en = s.index("\n  },", st)
    block = s[st:en]
    occ = list(re.finditer(r"kind: '(\w+)', value: (\d+(?:\.\d+)?)", block))
    want = info['values']
    if [m.group(1) for m in occ] != [w['kind'] for w in want]:
        skipped.append(pid); continue
    nb = block
    for m, w in reversed(list(zip(occ, want))):
        v = w['value']; v = int(v) if float(v).is_integer() else v
        nb = nb[:m.start(2)] + str(v) + nb[m.end(2):]
    if info.get('cd') is not None:
        c = info['cd']; c = int(c) if float(c).is_integer() else c
        nb = re.sub(r"cd: \d+(?:\.\d+)?", f"cd: {c}", nb, count=1)
    s = s[:st] + nb + s[en:]
open(p, 'w').write(s)
print('更新', len(d) - len(skipped), '跳过', skipped)
