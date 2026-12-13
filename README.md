# Games by sny0

Browser game builds for GitHub Pages.

## Crash Isle — ガツ掘り！トレジャー大陸 〜nocoの冒険〜

**[ブラウザで遊ぶ](https://sny0.com/games/crash-isle/)**　**[▶ PVを見る（30秒）](https://sny0.com/games/crash-isle/noco-pv.mp4)**

<a href="https://sny0.com/games/crash-isle/noco-pv.mp4"><img src="crash-isle/noco-pv.jpg" width="640" alt="ガツ掘り！トレジャー大陸のPVを見る（30秒）"></a>

水色のネコ **noco** を操作して、地形を壊しながら宝を探す3Dアクションゲームです。
氷のアーチはジャンプで飛び越えても、下からパンチで突き破ってもOK。
雨が止まった大陸で3つの水脈を開き、守り獣ガランを探しましょう。

PCではWASDで移動します。左クリックを長押しするとパンチを連打し、スペースキーを押し続けると上昇します。
スマホのタッチ操作や、Xboxコントローラー、Proコン、Proコン2にも対応しています。

### HTML 1ファイル、1MB未満でどうやって大陸を作る？

ゲーム本体は [`crash-isle/index.html`](crash-isle/index.html) の1ファイルだけ。サイズは **854,767バイト（約855KB）** です。PVとサムネイルは紹介用で、プレイには使いません。

地形は一辺1mの立方体（ボクセル）で管理しています。横400 × 奥行400 × 高さ96で、合計 **1,536万個**。材質と密度にそれぞれ1バイトを使うので、この2種類のデータだけで約30.7MBになります。

それでも1MB未満に収まるのは、HTMLに **大陸の作り方** を収めているからです。ゲームを起動すると、ブラウザがその手順に沿ってメモリ上に地形を生成します。

| 場面 | ブラウザの中で起きていること |
| --- | --- |
| 岩壁をパンチする | 壊れた場所の密度を更新し、周囲8点の密度から岩と空気の境目を求めます。地表を描く三角形を組み直すのは、破壊の影響が及んだ区画だけです。 |
| nocoが登場する | 丸い顔や耳、帽子のつば、4色の刺繍まで、数式で頂点を配置して3Dモデルを作ります。 |
| BGMや岩の砕ける音が鳴る | Web Audio APIで、音符の並びからBGMを、波形やノイズから破壊音を合成します。 |

汎用ゲームエンジンは使わず、3D描画には **Three.js（WebGL 2）** を使っています。地形生成や破壊処理、当たり判定はJavaScriptで自作しています。配布時にはesbuildで不要なコードを取り除き、Three.jsを含むJavaScriptとCSS、SVGを1つのHTMLに埋め込みます。

**[ゲームで試す](https://sny0.com/games/crash-isle/)**　PCで冒険中に `B` キーを押すと元の1m格子、`V` キーを押すと地表の三角形が見えます。「地形の補間」を0%から100%まで動かすと、四角い段差がなめらかな斜面に変わる様子を観察できます。

## MAAI — 間合い

**[ブラウザで遊ぶ](https://sny0.com/games/maai/)**　**[▶ PVを見る（30秒）](https://sny0.com/games/maai/maai-pv.mp4)**

<a href="https://sny0.com/games/maai/maai-pv.mp4"><img src="maai/maai-pv.png" width="640" alt="MAAI — 間合いのPVを見る（30秒）"></a>

弱・強の2ボタンで遊べる対戦格闘ゲームです。4人のファイターが13のステージで激突します。
一歩引いて相手の大足をかわしたら、踏み込んでストレート。画面端に追い込まれたら、後ろ投げで位置を入れ替えましょう。

PCではWASDで移動、Fで弱攻撃、Gで強攻撃、FとGの同時押しで投げます。
CPU戦や練習のほか、1台のPCにパッドを2台つないで「ふたり対戦」も楽しめます。
スマホのタッチ操作や、USB接続のNintendo Switch 2 Proコントローラーにも対応しています。

## Retro — こちら、電話交換局

**[ブラウザで遊ぶ](https://sny0.com/games/retro/)**

電話交換手になって、町の声をつなぐ180秒のゲームです。PCのマウスで操作します。
コードの両端を発信者と接続先へドラッグし、用件が伝わるまでつないでください。
Escで一時停止、右上の「全画面」で町と文字を大きく表示できます。
建物の絵を目印に接続し、火事・消火・配達など、電話と連動する町の様子を見守ってください。

This repository contains playable Web builds. Unity project sources are maintained separately.
Build metadata and file checksums: `retro/build-info.json`.
Third-party notices: `retro/ThirdPartyNotices.txt`.

Pages publishes the `main` branch root. The user site supplies the custom domain,
so this repository does not set a separate CNAME. Each game is served from its own directory.
