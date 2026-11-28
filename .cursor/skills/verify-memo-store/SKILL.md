---
name: verify-memo-store
description: Re-check memoStore create, update, and remove against generated inputs when src/framework/store.ts changes. Use when editing memo persistence, or when asked whether saved memos can be lost or overwritten.
---

# memoStore の保存

`src/framework/store.ts` の `memoStore.create`、`memoStore.update`、`memoStore.remove` を変えたら、製品コードを直す前に `npm run prove` を実行する。Node 24 で、このリポジトリのルートから行う。

性質は三つある。

- 作成したメモは一覧の先頭に乗る。それまでのメモは、同じ中身と同じ順で、その後ろに残る。
- 更新は、指定した id のタイトルと本文だけを変える。他のメモは id も中身も時刻も変わらない。存在しない id を更新しても、今あるメモは変わらない。
- 削除は、渡した id だけを消す。それ以外は順序も中身もそのまま残る。同じ id を重ねて渡しても、一覧にない id を渡しても、残すメモは消えない。

どれが壊れても、利用者は別のメモを失うか、頼んでいないメモの本文が書き換わる。保存の直後、`localStorage` の `memo.v1` は `memoStore.getSnapshot()` と同じ配列である。再読込で別の内容になるのを防ぐ。

## 実行

```bash
npm run prove
```

中身は `vitest run tests/features/memos/store.property.test.ts` である。fast-check 4.11 が、上記の関数を生成した入力で 200 回ずつ呼ぶ。このコマンドが実行するのは `src/framework/store.ts` の関数です。件数と文字数の上限を外した定義は `proof/` にあり、`npm run prove:lean` がそれをビルドします。Lean の定義と TypeScript が同じかは、このスキルの検査では見ません。

範囲は次のとおり。

- メモは 0 件から 12 件。タイトルは 40 文字まで、本文は 80 文字まで。
- 更新の添字は -1 から 12。範囲外は id `missing` として、存在しないメモへの更新になる。
- 削除の添字は -2 から 14 で、最大 12 個。範囲外は同じ `missing`。

これはその範囲の生成例であり、あらゆる文字列とあらゆる長さの証明ではない。

## 失敗の読み方

fast-check は縮約した `Counterexample` を出す。

- 作成の検査が落ち、先頭の id が最後に作ったメモでない。`create` が先頭ではなく末尾へ足している。
- 更新の検査が落ち、指定していないメモの `title` か `body` が変わっている。`update` が id を無視している。反例の添字が範囲外なら、存在しない id への更新が他のメモを書き換えている。
- 削除の検査が落ち、残るべきメモが消えているか、消した id が残っている。`remove` の条件が逆か、削除していない。空の id 配列でメモが消えるなら、条件が逆である。

期待と `store.ts` の意図した変更が食い違うときは、モデルのずれである。たとえば `updatedAt` を固定値と比較している。意図した変更なら検査の期待を直し、意図しない差分なら製品のバグとして報告する。性質を弱めて通してはならない。

## 対象と同期

対象は `src/framework/store.ts` の `create`、`update`、`remove` と、`persist` が書く `memo.v1`。

確認したファイルの sha256 は `2b09ec369fed9912524b8b91a670129528411dc7efb7dbb4d3ec3e665812c09e`。検証した時点で git のコミットはない。

対象ファイルがこの sha256 と違う、またはコミットができたあとにそのファイルが変わっているなら、検査は古い。コードを読んでは検査がまだそのコードを説明していると確認できたあとだけ、sha256 と `git rev-parse HEAD` をこの節で前へ進める。確認する前にこの値を書き換えない。

対象外は、起動時の `readStored` と壊れた JSON、容量不足、別タブ、画面、スワイプ、ルーターである。

変更後に検査がずれたままなら `/maintain-formal-verification-skill` を使う。
