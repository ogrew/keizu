# keizu の出典・第三者ライセンス

自作コードの MIT License は [LICENSE](LICENSE) を参照してください。第三者のフォント、データには、それぞれ以下の条件が適用されます。

この文書とライセンス原文は、リポジトリを複製・再配布するときも保持してください。

## 字形・部品：KanjiVG

- Copyright (C) 2009/2010/2011 Ulrich Apel.
- 出典：[KanjiVG](https://kanjivg.tagaini.net/) / [ソース](https://github.com/KanjiVG/kanjivg)
- ライセンス：[CC BY-SA 3.0 Unported](licenses/CC-BY-SA-3.0.txt)
- 対象：`chars.json` の `c`（字ごとの画 `s` と IDC の木 `t`）。
- 加工：KanjiVG の筆画を点列に変換して座標を整数化した部品の木（rigo / naiji の `kvg_all.json` の `tree`）から、字ごとに木を IDC（⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺）の節と部品の葉に置き換えた。IDC は子の位置属性（left / right / top / bottom / nyo / tare / kamae）と外枠から判定し、名前で形が決まる囲み部品（門・囗・辶 など）は名前を優先した。重なり合う組（⿻ など）はほどかず 1 つの部品とした。画の点列は 16 点から 9 点に間引いた。元の SVG そのものではない。
- 加工方法：[`src/build_chars.py`](src/build_chars.py)。

元の字形と、その加工により生じた派生字形の権利は、CC BY-SA の条件に従います。著作者が本作品を推奨・承認していることを意味しません。

## 字の選択と並び順：KANJIDIC2 / kanji-data

- Copyright: James William BREEN and the Electronic Dictionary Research and Development Group (EDRDG).
- 出典：[KANJIDIC Project](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project)
- ライセンス：[CC BY-SA 4.0 International](licenses/CC-BY-SA-4.0.txt)。[EDRDG の利用条件](licenses/EDRDG-LICENCE.txt)と[データの説明](licenses/KANJIDIC-Documentation.txt)も参照してください。
- JSON 変換元：[David Gouveia の kanji-data](https://github.com/davidluzgouveia/kanji-data)。Copyright (c) 2019 David Gouveia。[同プロジェクトの MIT License](licenses/kanji-data-MIT.txt)も保持しています。
- 対象：`chars.json` の `order`（字の並び）と、`c` に含める字の選び方。`kvg_all.json` の `grade`（学年のある字＝常用・人名用だけを使う）と `order`（学年 → 画数の並び）を読む。
- 加工：`grade` のある字のうち最上段で 2 つ以上にほどける字だけを残し、`order` の並びを保った。読み・意味（`info`）は `chars.json` に含めていない。

This project uses data derived from KANJIDIC2, copyright James William Breen and EDRDG, under CC BY-SA 4.0. The data has been filtered and converted to JSON through kanji-data.

## 熟語の一覧：JMdict / jmdict-simplified

- Copyright: James William BREEN and the Electronic Dictionary Research and Development Group (EDRDG).
- 出典：[JMdict/EDICT Project](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project)
- ライセンス：[CC BY-SA 4.0 International](licenses/CC-BY-SA-4.0.txt)。[EDRDG の利用条件](licenses/EDRDG-LICENCE.txt)も参照してください。
- JSON 変換元：[scriptin の jmdict-simplified](https://github.com/scriptin/jmdict-simplified)（JMdict から作ったファイルは JMdict と同じ条件で配布されている）。
- 対象：`jukugo.json`（⚄ Kanji の「熟語」モードで引く 2 字の熟語）。
- 加工：`jmdict-eng-common` から、common の漢字表記のうちちょうど 2 字で、2 字とも `chars.json` の `c` にあるものだけを選んだ。まれ・検索用・不規則・古い表記と当て字（rK / sK / iK / oK / ateji）の表記、卑語・差別語・配慮が要る語（X / vulg / derog / sens）の語は除いた。表記だけを残し、読み・意味は含めていない。
- 加工方法：[`src/build_jukugo.py`](src/build_jukugo.py)。

This project uses data derived from JMdict, copyright James William Breen and EDRDG, under CC BY-SA 4.0. The data has been filtered and converted to JSON through jmdict-simplified.

IDS（CJKVI-IDS / CHISE）のデータは使っていません。IDC の木は KanjiVG の部品の木から作っています。

## フォント：JetBrains Mono

- Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)
- 対象：`mono.woff2` / `mono-bold.woff2`。フォント内部のバージョンは 2.211。rigo / naiji / jigumi / ouhen と同じファイル。
- ライセンス：[SIL Open Font License 1.1](licenses/JetBrains-Mono-OFL.txt)
- 配布時のファイル名は `mono`。フォント内部の名称は JetBrains Mono のまま。これ以前の変換・サブセット処理の履歴は元配布物に記録されていない。
- keizu は画面の表示（UI・凡例・領域の名前）と、書き出した PNG のクレジットの 1 行に使う。PNG には文字を描いた画素だけが入り、フォントファイルそのものは入らない。

## 照合した入力と確認日

確認日：2026-12-15。この日付はライセンス文書の整備・照合日です（`jukugo.json` の行も同日）。

| 入力 | 照合した版 | 確認結果 |
|---|---|---|
| `kvg_all.json`（rigo） | [`d5b7dad29c1b78bcd3871dc321c9a7c29648aaac`](https://github.com/ogrew/rigo/blob/d5b7dad29c1b78bcd3871dc321c9a7c29648aaac/kvg_all.json)（SHA-256 `a33bff605742ca645ded8a395df954746f7a64b08f0752a5b75503026bd5b172`、naiji の同名ファイルと同一） | `python3 src/build_chars.py kvg_all.json chars.json` の出力が、公開中の `chars.json`（SHA-256 `b72666947a05383197bc96e38125a23392c94903205613c140acb7af75751e12`）とバイト単位で一致 |
| `jmdict-eng-common-3.6.2+20261208010459.json.zip`（[jmdict-simplified のリリース](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261208010459)、JMdict 2026-12-07 版。zip の SHA-256 `6f8cf9c5a04edc5f9f15d2a9f858cdd7fd2d7634c40820549dce8565ce579569`、中の `jmdict-eng-common-3.6.2.json` の SHA-256 `b7a4aa4ece3e41b4dea0b62d30b5e7f3e3bb978844ac43d7b853c16e7ac19f6f`） | `python3 src/build_jukugo.py jmdict-eng-common-3.6.2.json chars.json jukugo.json` の出力（6782 語）が、公開中の `jukugo.json`（SHA-256 `7be4a32eeb76047b6c85d20f18b2d79055a96f2d7a74387fa96f4ca541daa6d6`）とバイト単位で一致 |

ライセンス原文は、CC BY-SA 3.0 と OFL を ouhen の `licenses/` から、CC BY-SA 4.0・EDRDG・KANJIDIC・kanji-data の 4 つを rigo の `licenses/` からコピーし、[licenses/sources.json](licenses/sources.json) に記録された SHA-256 と一致することを確認しました。取得元 URL と取得日（2026-11-26）も同ファイルにあります。フォントファイルも ouhen の同名ファイルと SHA-256 が一致します。

## 書き出した PNG やスクリーンショットを公開・配布するとき

- keizu の画面と PNG には KanjiVG の字形・部品から作った派生字形が含まれます。KanjiVG・Ulrich Apel・CC BY-SA 3.0 の表示とリンク、字形を加工した旨を添えてください。派生字形を共有するときは、CC BY-SA 3.0 または同ライセンスが認める条件に従ってください。
- クレジットは作品の説明欄、展示キャプション、配布物に同梱する文書など、作品を受け取る人が確認できる場所に置いてください。
- フォントファイルそのものを再配布するときは、[JetBrains Mono の著作権表示と OFL 原文](licenses/JetBrains-Mono-OFL.txt)を保持してください。

[公開用クレジット例](credits.txt)を用意しています。↓ PNG で書き出した画像には、この案内への URL を下部中央に `credits: ogrew.github.io/keizu/credits.html` の 1 行で小さく自動表示します。スクリーンショットや画面録画など、keizu の書き出しを通さない画像・動画には自動では入らないので、説明欄などに添えてください。

SNS で公開するときは、トリミングやスタンプでクレジットを隠さないでください。クレジットを切り取る場合は、投稿の説明欄などで同じ情報を確認できるようにしてください。SNS の利用規約との整合は、利用するサービスごとに確認してください。

画像全体にどの条件が及ぶかは、含まれる素材と加工の内容によります。自作コードの MIT License だけを根拠に、第三者の素材に由来する部分を独占的な条件で配布することはできません。
