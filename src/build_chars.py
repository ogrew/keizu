"""chars.json を作る：1 字を IDC の木にほどいたもの（keizu 用）。

使い方:  python src/build_chars.py  kvg_all.json  chars.json

  kvg_all.json は rigo / naiji / jigumi と同じ KanjiVG 全字データ（rigo リポジトリの src/build_kvg_all.py で生成）。

対象：学年のある字（常用・人名用）のうち、最上段で 2 つ以上にほどける字。
出力：{order:[字...], c:{字:{s:[画...], t:木}}}
  画：[x0,y0,x1,y1,...]（0..1090 の整数、1 画 9 点）
  木：葉 {e:部品名, i:[画の番号...]}  または  節 {o:IDC, n:節の名前, k:[子...]}（⿲ の囲みでは同じ葉が左右に 2 回出る）
ほどき方（節にする条件）：
  - 自分の画を持たず、子が 2 つ以上（同じ名前で part 属性のある兄弟はまとめる：国 の 囗、門 の左右など）
  - IDC は子の位置属性から決める：left/right → ⿰（3 つなら ⿲）、top/bottom → ⿱（⿳）、nyo → ⿺、tare → ⿸、
    kamae → 内側の外枠と外側の外枠の余白で ⿴ ⿵ ⿶ ⿷ ⿸ ⿹ ⿺ を決める
  - 位置属性が無いときは外枠の重なりで判定（横に離れていれば ⿰、縦なら ⿱、包んでいれば上と同じ余白の判定）
  - どれにも当てはまらない（重なっている：⿻ など）ときは、ほどかずに葉にする
"""
import json, sys
KVG = sys.argv[1] if len(sys.argv) > 1 else 'kvg_all.json'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'chars.json'
d = json.load(open(KVG))


def strokes(n):
    out = list(n.get('own', []))
    for k in n.get('kids', []):
        out += strokes(k)
    return out


def bbox_of(st):
    xs = [p[0] for s in st for p in s]; ys = [p[1] for s in st for p in s]
    return [min(xs), min(ys), max(xs), max(ys)]


def merge_kids(n):
    """同じ名前で part 属性のある兄弟（分かれて書かれる部品）を 1 つにまとめる"""
    out, seen = [], {}
    for k in n.get('kids', []):
        key = (k.get('e'), k.get('pos')) if ('p' in k and k.get('e')) else None
        st = strokes(k)
        if not st:
            continue
        if key and key in seen:
            seen[key]['st'] += st
            continue
        g = {'e': k.get('e') or '', 'pos': k.get('pos'), 'st': st, 'node': k, 'merged': False}
        if key:
            seen[key] = g
        out.append(g)
    for g in out:
        if g['st'] is not strokes(g['node']) and len(g['st']) != len(strokes(g['node'])):
            g['merged'] = True
        g['bb'] = bbox_of(g['st'])
    return out


def enclosure_idc(outer, inner):
    """外側と内側の外枠の余白から、囲みの IDC を決める（閉じている辺の組）"""
    O, I = outer, inner
    w, h = max(O[2] - O[0], 1), max(O[3] - O[1], 1)
    m = {'l': (I[0] - O[0]) / w, 'r': (O[2] - I[2]) / w, 't': (I[1] - O[1]) / h, 'b': (O[3] - I[3]) / h}
    closed = frozenset(k for k, v in m.items() if v > 0.06)
    table = {frozenset('lrtb'): '⿴', frozenset('ltr'): '⿵', frozenset('lbr'): '⿶', frozenset('ltb'): '⿷',
             frozenset('lt'): '⿸', frozenset('tr'): '⿹', frozenset('lb'): '⿺'}
    return table.get(closed)


# 名前で形が決まる囲み部品（余白の判定より先に使う）
KNOWN = {**{c: '⿵' for c in '門鬥冂几風'}, '凵': '⿶', **{c: '⿷' for c in '匚匸'}, '囗': '⿴',
         **{c: '⿹' for c in '勹气弋戈'}, **{c: '⿸' for c in '广厂尸疒戸户虍'}, **{c: '⿺' for c in '辶⻌廴走是'}}
LR_KAMAE = set('行衍')


def sep(groups, axis):
    """外枠が axis 方向（0:横 1:縦）に順に離れて並んでいるか（重なりは小さい幅の 25% まで許す）"""
    gs = sorted(groups, key=lambda g: (g['bb'][axis] + g['bb'][axis + 2]) / 2)
    for a, b in zip(gs, gs[1:]):
        ov = a['bb'][axis + 2] - b['bb'][axis]
        size = min(a['bb'][axis + 2] - a['bb'][axis], b['bb'][axis + 2] - b['bb'][axis])
        if ov > 0.25 * max(size, 1):
            return None
    return gs


def decide(groups):
    """子の組から (IDC, 並べた子) を決める。決まらなければ None"""
    pos = [g['pos'] for g in groups]
    n = len(groups)
    if all(p in ('left', 'right') for p in pos) or (None in pos and sep(groups, 0) and not sep(groups, 1)):
        gs = sep(groups, 0) or sorted(groups, key=lambda g: g['bb'][0])
        if n == 2: return '⿰', gs
        if n == 3: return '⿲', gs
    if all(p in ('top', 'bottom') for p in pos) or (None in pos and sep(groups, 1) and not sep(groups, 0)):
        gs = sep(groups, 1) or sorted(groups, key=lambda g: g['bb'][1])
        if n == 2: return '⿱', gs
        if n == 3: return '⿳', gs
    if all(p is None for p in pos):
        if n in (2, 3):
            if sep(groups, 0): return ('⿰' if n == 2 else '⿲'), sep(groups, 0)
            if sep(groups, 1): return ('⿱' if n == 2 else '⿳'), sep(groups, 1)
    # 囲み（外側が 1 つ、内側が 1 つ）
    outer_pos = {'kamae', 'nyo', 'tare', 'kamae1', 'kamae2'}
    outs = [g for g in groups if g['pos'] in outer_pos]
    if n == 2 and len(outs) == 1:
        o = outs[0]; i = groups[1] if groups[0] is o else groups[0]
        if o['pos'] == 'nyo': return '⿺', [o, i]
        if o['pos'] == 'tare': return '⿸', [o, i]
        if o['e'] in LR_KAMAE: return '⿲', [o, i, o]  # 行 などは左右から挟む：⿲彳圭亍 を、同じ部品を左右に置いて表す
        idc = KNOWN.get(o['e']) or enclosure_idc(o['bb'], i['bb'])
        if idc: return idc, [o, i]
    return None  # 位置属性の無い重なり（⿻ など）はほどかない


def build(n, st_all, name):
    """節 n を木にする。st_all：この字の画（id(stroke) → 番号）"""
    groups = merge_kids(n) if not n.get('own') else []
    dec = decide(groups) if len(groups) >= 2 else None
    if not dec:
        return {'e': name, 'i': sorted(st_all[id(s)] for s in strokes(n))}
    idc, gs = dec
    kids = []
    for j, g in enumerate(gs):
        if idc == '⿲' and j == 2 and g is gs[0]:
            kids.append(kids[0]); continue  # 左右から挟む囲み：同じ葉をもう一度
        outer = idc in '⿴⿵⿶⿷⿸⿹⿺' and j == 0
        if g['merged'] or 'p' in g['node'] or outer:  # 囲みの外側はほどかない（輪の形に置くため）
            kids.append({'e': g['e'], 'i': sorted(st_all[id(s)] for s in g['st'])})
        else:
            kids.append(build(g['node'], st_all, g['e']))
    return {'o': idc, 'n': name, 'k': kids}


def leaves(t):
    if 'e' in t: return [t]
    out = []
    for k in t['k']:
        for x in leaves(k):
            if all(x is not y for y in out): out.append(x)
    return out


order = [ch for ch in d['order'] if ch in d['grade'] and ch in d['tree']]
res = {}
for ch in order:
    root = d['tree'][ch]
    st = strokes(root)
    if not st:
        continue
    st_all = {id(s): i for i, s in enumerate(st)}
    t = build(root, st_all, ch)
    if 'e' in t:
        continue  # ほどけない字
    res[ch] = {'s': [[v for p in (s[::2] + [s[-1]]) for v in p] for s in st], 't': t}
out = {'order': [ch for ch in order if ch in res], 'c': res}
from collections import Counter
print(len(res), 'chars;', Counter(t['t']['o'] for t in res.values()))
print('leaves per char:', Counter(len(leaves(t['t'])) for t in res.values()))
json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('->', OUT)
