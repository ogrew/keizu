"""jukugo.json を作る：⚄ Kanji の「熟語」モードで引く 2 字の熟語（keizu 用）。

使い方:  python src/build_jukugo.py  jmdict-eng-common-3.6.2.json  chars.json  jukugo.json

  jmdict-eng-common-*.json は JMdict（EDRDG）を JSON にした jmdict-simplified の「common」版
  （https://github.com/scriptin/jmdict-simplified/releases の jmdict-eng-common-*.json.zip を展開したもの）。

選び方：
  - 漢字表記（kanji）のうち common が true で、ちょうど 2 字のもの
  - 表記のタグが rK（まれ）・sK（検索用）・iK（不規則）・oK（古い）・ateji（当て字）のものは除く
  - 語の意味のどれかに X・vulg・derog・sens（卑語・差別語・配慮が要る語）が付く語は除く
  - 2 字とも chars.json の c にある（keizu でほどける）もの
出力：{w:"熟語 熟語 …"}（空白区切り、コードポイント順。読み・意味は含めない）
"""
import json, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else 'jmdict-eng-common-3.6.2.json'
CHARS = sys.argv[2] if len(sys.argv) > 2 else 'chars.json'
OUT = sys.argv[3] if len(sys.argv) > 3 else 'jukugo.json'
d = json.load(open(SRC, encoding='utf-8'))
C = json.load(open(CHARS, encoding='utf-8'))['c']
SKIP_FORM = {'rK', 'sK', 'iK', 'oK', 'ateji'}
SKIP_WORD = {'X', 'vulg', 'derog', 'sens'}
words = set()
for w in d['words']:
    if any(m in SKIP_WORD for s in w['sense'] for m in s['misc']):
        continue
    for k in w['kanji']:
        t = k['text']
        if k['common'] and len(t) == 2 and not (set(k['tags']) & SKIP_FORM) and all(c in C for c in t):
            words.add(t)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump({'w': ' '.join(sorted(words))}, f, ensure_ascii=False, separators=(',', ':'))
    f.write('\n')
print(len(words), 'words ->', OUT, '(JMdict', d['version'], d['dictDate'] + ')')
