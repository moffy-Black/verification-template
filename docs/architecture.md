# アーキテクチャ

製品、単体テスト、画面検証は別の木です。製品の型検査にテストは含まれません。`src` にテストファイルを置くと `scripts/check-constraints.mjs` が落とします。

実行中の製品は、画面が framework の三つの入口だけを通ります。プレビューの選択だけは一覧の中に残ります。

```mermaid
flowchart TB
  App["App のルート表"]
  App --> List[ListScreen]
  App --> Editor[EditorScreen]
  List --> Preview[プレビューの選択]
  List --> Go[go]
  Editor --> Go
  Go --> Hash[URL のハッシュ]
  List --> Store[memoStore]
  Editor --> Store
  List --> Swipe[swipe.ts]
  Store --> Disk[(localStorage memo.v1)]
```

`tests/` はこの製品の関数と画面を jsdom で呼びます。`verify/` は同じ画面を Chromium で操作します。

```text
src/                         製品
  framework/router.ts        ハッシュの遷移
  framework/store.ts         メモの保存
  framework/swipe.ts         スワイプの移動量と削除判定
  framework/useMemos.ts      画面がメモ配列を読む入口
  features/memos/            一覧と編集の画面
  features/memos/paths.ts    編集パスと new の id
  App.tsx                    パスと画面の対応
  main.tsx                   ブラウザの入口

tests/                       単体テスト（jsdom）
  setup.ts                   テスト専用の下準備
  features/memos/            画面の操作と memoStore の性質

verify/                      本物のブラウザで辿る検証
  feature-map.md             機能、到達、証拠
  run.mjs                    Vite と Chromium を毎回同じ手順で動かす
  evidence/                  スクリーンショット
```

型は二つです。`tsconfig.json` は `src` だけを見ます。`tsconfig.test.json` は `tests` と `src` を見ます。

## 製品

実行場所はブラウザです。検査と開発サーバーのツールチェインは mise の Node で、24 以降です。製品コードから Node の組み込みモジュールは使いません。

状態は三つです。

| 状態                     | 置き場所                                  | 残る範囲               |
| ------------------------ | ----------------------------------------- | ---------------------- |
| メモ本体                 | `memoStore` → `localStorage` の `memo.v1` | 再読み込み後も残る     |
| 一覧か編集か             | URL のハッシュ                            | 再読み込み後も残る     |
| どのメモをプレビュー中か | `ListScreen` の中だけ                     | その画面を出している間 |

画面が使う入口は `memoStore`、`go`、`swipe.ts` です。一覧は `swipeOffset` と `swipeReachesDelete` を呼び、削除では `memoStore.remove` を呼びます。編集は `memoStore.create` と `memoStore.update` を呼びます。実装は `src/framework` にあります。

`App` のルートは次の対応表です。知らないパスは `/` の画面を出します。アドレスのハッシュはそのままです。

| パス        | 画面           |
| ----------- | -------------- |
| `/`         | `ListScreen`   |
| `/edit/:id` | `EditorScreen` |

`/edit/new` は `:id` が `paths.ts` の `newMemoId` のときです。編集フォームはメモごとに作り直し、開いたときのタイトルと本文が初期値です。

スワイプの移動量と、80px で削除するかの判定は `src/framework/swipe.ts` にあります。行の位置は、その戻り値を画面の状態として描画します。要素の `style` を直接代入しません。指を追いかけるポインタ捕捉だけは、ブラウザのイベントとして画面側に残しています。

## 検査

コマンドは `npm run lint`、`npm run format:check`、`npm run test`、`npm run prove`、`npm run check`、`npm run verify` です。それぞれが保証する内容は `quality.md` です。
