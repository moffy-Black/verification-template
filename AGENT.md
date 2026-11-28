# 仕様変更の対応

次の順で適用する。製品コードから始めない。Node 24 以降で、このリポジトリのルートから行う。Node の版は mise の 26 の最新です。

仕様の正本は `docs/specification.md` です。構成は `docs/architecture.md`、各層が止めるものは `docs/quality.md` です。

## 1. docs

変更した仕様を `docs/specification.md` に書く。画面の到達と、完了時に残る証拠が変わるときは `verify/feature-map.md` も同じ内容にする。置き場所や保証の層が変わるときだけ `docs/architecture.md` と `docs/quality.md` を直す。

## 2. テストコード

文書に書いた操作を、先にテストへ落とす。この時点では製品はまだ古くてよい。

- 画面の操作は `tests/features/memos/memos.test.tsx`
- 保存の作成、更新、削除の性質が変わるときは `tests/features/memos/store.property.test.ts`。手順は `.cursor/skills/verify-memo-store/SKILL.md`
- 機能マップの操作が変わるときは `verify/run.mjs`

テストは `tests/` に置く。`src` にテストファイルを戻さない。既存の断言を、通すために弱めない。新しい仕様は断言を足して表す。

## 3. プロダクトコード

テストが表した仕様になるように `src/` を直す。`docs/architecture.md` の置き場所に従う。

- 画面は `src/features/memos`。保存と遷移は `src/framework` の `memoStore` と `go` だけを使う。
- スワイプの移動量と削除判定は `src/framework/swipe.ts` を使う。要素の `style` を直接代入しない。
- `src` では `useEffect` と `setTimeout` を書かない。コメントも書かない。禁止の理由は `scripts/check-constraints.mjs` の文言に書く。
- ルートを増やすときは `src/App.tsx` のパスと画面の対応表に足す。
- Node 22 を固定しない。アプリはブラウザだけで動かす。

## 4. テストチェック

`npm run check` を通す。lint、整形、製品とテストの型、制約、`tests/` の単体テストがまとめて走る。ここで落とす書き方は `docs/quality.md` の静的解析にある。

## 5. 検証

`npm run verify` を通す。機能マップの操作を Chromium が辿り、スクリーンショットを `verify/evidence/` に残す。単体テストが緑なだけでは完了にしない。

`src/framework/store.ts` の作成、更新、削除に触れたときは、同じ検証の中で `npm run prove` も通す。`proof/` の保存かスワイプの定義を変えたときは `npm run prove:lean` を通す。

`.github/workflows/ci.yml` が、push と pull request で `npm run check`、`npm run prove`、`npm run verify` と、`store.ts` の sha256 の一致を実行します。差分が `docs/quality.md` の人間のレビューに触れていれば、人がそれを見ます。
