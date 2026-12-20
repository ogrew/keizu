# keizu — 系図

系図（けいず）：親から子へ、代々のつながりを書き連ねた図。

漢字を IDC（漢字構成記述文字）の木にほどき、その部品を状態にした 1 次元セル・オートマトンを、上の行から 1 行ずつ下へ書き連ねる。
どのマスも、上の行の 3 マス（左・自分・右）を親として、次の部品が決まる。並んだ部品が字の形どおりになったところは、その字として現れる。

kanji are broken down into their parts along the tree of ideographic description characters, and the parts become the states of a one-dimensional cellular automaton, written out one row at a time from top to bottom.
every cell takes its three parents in the row above (left, itself, right) and becomes the next part. where the parts happen to line up in the shape of a real kanji, the kanji appears.

**https://ogrew.github.io/keizu/**

## 仕組み

- **状態**：入力の字（複数可）をいちばん深い段までほどき、部品を名前でまとめて状態にする。釧路 → 金・川・足・夂・口 の 5 状態。Blank を入れると「空」が加わる
- **1 行ずつ下へ**：次の行のマスは、上の行の左・自分・右の部品から決める
- **字になる**：⿰ の字は横に、⿱ の字は上の行 → 下の行に、部品が順に並ぶと、その字として描く（金の右に川で 釧、田の下に心で 思）
- **字が字を生む（Emerge）**：辞書の字の組み立て（IDC＋部品の名前）を逆に引く表を持ち、並んだ部品が辞書の字の組み立てどおりになると、その字が新しい状態になる。入力に無い字も現れる（時計 → 昌・晶・早・詩…）。生まれた字はさらに大きな字の部品になり（木木 → 林、木 の下に 林 → 森）、寿命（Life）が来ると 1 段ほどけて部品に戻る
- **世代交代（Generations）**：部品の帯をひと回りしたら、その世代でいちばん多く生まれた字の上位 2 つが次の世代の親になる。親の字をほどいた部品が次の世代の状態になり、テープは同じ名前の部品はそのまま引き継ぐ（時計 → 早討 → …）。新しい字が生まれなかった世代は、今の部品を持つ辞書の字（親戚）を迎える
- **流れ続ける**：H 行で止まらず、古い行を上へ流して伸び続ける（Scroll）。止めた画面をそのまま PNG にできる
- **行の高さ（Height）**：既定の motion では、上の行から部品が変わったマスが多い行ほど高く、変わらない行ほど低く描く。模様が動いている時間が引き伸ばされ、静かな時間は縮む。高い行では、字もマスも縦に伸びて行を埋める（画の太さは変えない）。斜めに走る線は、行の高さが変わるところで傾きが変わり、しなる。高さは、最近の行の中で変わったマスがどれだけ多いかで決め、行ができたときに決めたら変えない
- **帯で切り替える**：時間（縦）をランダムな長さの帯に割り、帯ごとに全幅で 1 つのルールを使う。同じ模様がしばらく続き、境目でガラッと別の模様に変わる。帯は画面の高さとは関係なく、行が進むたびに作る（同じ周期で繰り返さない）
- **粗密**：状態 0 はルールの表で「静かな状態」になり、画面の 6 割前後を占める地になる。Blank が ON なら 0 は「空」、OFF（既定）ならインクのいちばん少ない部品を 0 にする。ルールは、地でないマスの割合（密度）が帯ごとに疎（0.35 以下）・密（0.6 以上）と交互になるように選ぶ（ids は部品の帯の順に、bands は帯ごとに、grid と columns は列ごとにも）
- **描き方（Draw）**：計算はそのままで、マスの描き方だけを変えられる（既定は keizu）。glyph は部品の字のまま。sink は、真上から同じ部品が続いたマスほど薄く描き、地が沈んで動く模様が浮く。keizu は、上の行の左・自分・右から同じ部品を受け継いだマスを親と線でつなぎ（系図の線）、新しく現れたマスだけを字にする。線は長く続いたほど細く薄く、新しく分かれた枝ほど太く濃い
- **ルールを選ぶ**：ルールは試し走りで、止まるもの・単純すぎるもの（市松や 2 行周期）・カオスになるものを外して引く。表は Langton の λ（0 以外へ行く欄の割合）を種から決めて作る

## ルール（Rule）

| Rule | 使う情報 | |
|---|---|---|
| sum | 左・自分・右の ID の合計 | 合計 → 次の部品の表。Rule # が表そのもの（K 進数の各桁） |
| table | 左・自分・右の並び（K³ 通り） | 並びごとに次の部品を決めた表。Rule # はその種 |
| excite | 部品の輪の順番（0 は休み、1 番目は興奮、ほかは疲れ） | 休み → 興奮 → 疲れ → 休み と回る。休みは、左か右が興奮しているか、まれに自分から興奮する。山形の波が広がる。Rule # は種（部品の並びと、自分から興奮する割合） |
| weave | 部品の並び（奇数番目は右へ、偶数番目は左へ） | 部品が糸になって斜めに 1 マスずつ進む。すれ違うと通り抜け、同じマスで正面からぶつかると消え、まれに生まれる。斜めの糸が交わって織物のようになる。Rule # は種（部品の並びと、糸が生まれる割合）。部品が 1 つだけのときは、左＋右＋2 行前の自分（2 で割った余り） |
| cyclic | 部品の輪の順番 | 左か右に「輪の次の部品」があれば進む |
| bond | 字になる相手（IDC の組） | 左の部品の「右に来る相手」、右の部品の「左に来る相手」に寄る。無ければ上の部品の「下に来る相手」、それも無ければ表 |

Rule # を手で入れたときは、その番号のまま使う（試し走りで外さない）。table / bond の Rule # は表を作る種で、画面に見えている番号を入れると同じ表になる。⚄ Rule と部品ごとの ⚄ は、試し走りを通ったものを引く。cyclic は部品が 5 つ以上だと必ず止まり（1 次元の cyclic の性質）、bond は縞で固まりやすいので、種類も引くとき（Split=ids の部品ごと、Types=mixed）は sum・table・excite・weave を先に試し、cyclic・bond は後回しにする

## 使い方

- **▶ Grow / ❚❚ Stop**（Space）：伸ばす／止める（止めたところから続ける）・**↺ Restart**：上の行から伸ばし直す・**⚄ Reset**：最初のテープを引き直す・**↓ PNG**：いま画面にある H 行を書き出す
- **KANJI**：Kanji（複数字を入れられる。開くたびに熟語からランダムに 1 つ）、⚄ Kanji（ランダムに選ぶ。熟語：よく使う 2 字の熟語から／2 字：字の一覧から 1 字ずつ別々に）
- **RULE**：Rule（Split=none と、Types=same の grid / bands / columns で使う種類）、Rule #、⚄ Rule、Blank（「空」の状態を入れる）。Split=ids では Rule・Rule #・⚄ Rule は出さない（部品ごとのルールは Map の欄）
- **MAP**：Split（時空の割り方）
  - ids：入力の字の部品を、IDS の木の順（左→右、上→下、外→内）に 1 つずつ帯にする。境目の形は前後の部品の共通の親の IDC で、⿱ はまっすぐ、⿰（⿲）は左から順に、囲みは内側が先で閉じた辺の側があとから切り替わる。部品ごとのルールは種類も番号もランダム。Map の欄の ⚄ で、全部の部品の種類と番号をまとめて引き直す。種類は部品ごとにメニューでも変えられる（⚄ を押すとランダムに戻る）。番号は見るだけ
  - bands：帯ごとに新しいルール。grid：帯の中をさらに列に割る（列の位置も帯ごとに変わる）。columns：列だけ（時間では切り替えない）。Band（帯の長さの目安・行）、Columns、Irregular（帯の長さと列の幅を 0.35〜1.65 倍にばらつかせる）、Types（same：Rule の種類／mixed：種類も引く。cyclic・bond は後回し）
  - none：ルール 1 つ
  - Blend（境目のぼかし）、Show borders（帯・ブロックの境目の赤い線と、部品・ルールの名前を重ねる。初期は OFF。PNG には入らない）
  - 行が全部同じ状態で止まったら（空だけ・1 つの部品だけ）、その行をまき直して続ける
- **EMERGE**：Emerge（既定 OFF。ON：辞書のすべての字が生まれる／OFF：入力の字の形に揃ったところを重ねて描くだけ）、Life（字が生きている行数）、Big（生まれた字を、生まれた行に 1 つ大きく描く。一辺は並んだ幅（縦の字は 2 行）で、字を部品に持つ字ほど大きい（最大 4 マス）。部品は薄くなる。Emerge が ON で Spell=kanji のときだけ）、Generations（世代交代。Emerge が ON のときだけ。columns では世代は変わらない）
  - 横に 2〜3 個並ぶ（⿰ ⿲）か、上の行の単位が下の行の単位の幅に収まる（⿱・囲み。上が外側）と字になる。名前の無い節は組み立て（⿰日日）を名前にする
  - 字はマスを押さえない（計算には手を出さず、並びを読むだけ）。字になったときの部品がそのマスに残っている間だけ生き、部品が変わると消える（子の字で部品が残っているものは生き残る）。寿命が来てほどけた行では、そのマスは字にならない
- **TAPE**：Cell count（横に並べるマスの数）、Aspect、Init（random / sparse / single）、Density、Seed、Cell size（書き出すときの 1 マスの px。PNG の幅＝Cell count × Cell size、高さ＝行数 × Cell size。横に結果の px を出す）、Scroll（切ると画面が埋まったところで止まる）、Height（motion：動く行ほど高く／uniform：そろえる）、Range（motion の高さの幅。1−Range〜1+Range 倍）、Speed（1〜12 行/秒。画面が埋まるまでの最初の H 行は約 1.5 秒で速く伸ばす）
- **GLYPH**：Draw（glyph / sink / keizu。既定 keizu。上の「描き方」）、Stroke、Pad、Spell（字になったところを kanji / ink / off）、Fade（字になっていない部品の薄さ）、Tone、Ink、Paper

画面では、いちばん新しい行から上へ、H 行ぶんの高さが埋まるところまでを、ウィンドウに収まる大きさで描く（Height=motion なら、画面に入る行の数は変わる）。↓ PNG はその画面を（まだ埋まっていなければ埋まるまで伸ばしてから）Cell size の大きさで描き直して書き出し、下部中央に `credits: ogrew.github.io/keizu/credits.html` の 1 行を小さく入れる。

## ファイル

| file | |
|---|---|
| `index.html` / `keizu.js` | 本体（Canvas 2D） |
| `chars.json` | 字ごとの IDC の木と画（`src/build_chars.py` で生成） |
| `jukugo.json` | ⚄ Kanji の熟語モードで引く 2 字の熟語（`src/build_jukugo.py` で生成） |
| `favicon.svg` | アイコン |
| `mono.woff2`, `mono-bold.woff2` | JetBrains Mono (OFL 1.1) |
| `src/build_chars.py` | `chars.json` の生成スクリプト |
| `src/build_jukugo.py` | `jukugo.json` の生成スクリプト |
| `credits.html`, `credits.txt`, `THIRD_PARTY_NOTICES.md`, `licenses/` | 出典・ライセンスの案内と原文 |

ビルド工程はない。静的ファイルをそのまま置けば動く。

## データと謝辞

- 字形・部品の木：[KanjiVG](https://kanjivg.tagaini.net/) © Ulrich Apel — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- 字の選択（常用・人名用）と並び順：[KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) © EDRDG — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（[kanji-data](https://github.com/davidluzgouveia/kanji-data) 経由）
- 熟語の一覧：[JMdict](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project) © EDRDG — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（[jmdict-simplified](https://github.com/scriptin/jmdict-simplified) 経由）
- フォント：[JetBrains Mono](https://www.jetbrains.com/lp/mono/) — SIL OFL 1.1

## ライセンス

自作コードは MIT License。外部のフォント・データには、それぞれの配布条件が適用されます。

[出典・第三者ライセンス](THIRD_PARTY_NOTICES.md)に、対象ファイル、著作権表示、加工内容、元データを記載しています。原文は `licenses/` に同梱しています。`chars.json` は KanjiVG（と KANJIDIC2）の派生物、`jukugo.json` は JMdict の派生物です。

↓ PNG で書き出した画像には、下部中央に `credits: ogrew.github.io/keizu/credits.html` の 1 行を小さく自動表示します。

画像を公開するときの表示例は [credits.txt](credits.txt)、画面から読める案内は [出典・ライセンス](https://ogrew.github.io/keizu/credits.html)を参照してください。

## 関連

- [rigo](https://ogrew.github.io/rigo/) — 漢字を部品にほどき、部品を別の字へ渡す装置
- [naiji](https://ogrew.github.io/naiji/) — IDS の骨格に字を入れ子にして、無い字を組み立てる装置
- [jigumi](https://ogrew.github.io/jigumi/) — 漢字の部品をブロックとして敷き詰める装置
- [ouhen](https://ogrew.github.io/ouhen/) — 漢字の部品を IDC の形どおりの塊にして、グリッドの上を行き来させる装置
