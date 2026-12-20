# _obs — 出力の観察（作業記録）

keizu の今の出力をよく見て、ビジュアルを加速させるアイデアを考えるために書き出したもの。アプリ本体には手を入れていない。

- `01`〜`16_*.png`：設定を変えた静止画（seed 1。アプリの drawWindow で 2400px 幅に描き出し）
- `v1_emerge_gens.mp4`（時計・Emerge＋世代交代）、`v2_bands_tone.mp4`（銀河・bands＋Tone）：Grow で流したところ
- `proto/`：提案の使い捨て試作。`*_compare.png` は左から A 今の描き方／B 変わらないマスを薄く／C 系図の線（同じ部品の親とつなぐ）／D 生まれた字を大きく
- `scripts/`：書き出しに使った Playwright スクリプト（`python3 -m http.server 8765` をリポジトリ直下で立ててから `node scripts/shoot.js <出力先>` など）
