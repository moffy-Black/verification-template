import { assert, array, integer, property, record, string } from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { memoStore, type Memo } from "../../../src/framework/store";

const runs = 200;
const drafts = array(
  record({
    title: string({ maxLength: 40 }),
    body: string({ maxLength: 80 }),
  }),
  { maxLength: 12 },
);

function resetMemos() {
  memoStore.remove(memoStore.getSnapshot().map((memo) => memo.id));
  localStorage.removeItem("memo.v1");
}

beforeEach(() => {
  localStorage.clear();
  resetMemos();
});

function snap(): Memo[] {
  return memoStore.getSnapshot().map((memo) => ({ ...memo }));
}

function stored(): unknown {
  return JSON.parse(localStorage.getItem("memo.v1") ?? "null");
}

describe("memoStore", () => {
  it("作成したメモは先頭に乗り、それまでのメモはその順で後ろに残る", () => {
    assert(
      property(drafts, (items) => {
        resetMemos();
        let previous = snap();
        for (const item of items) {
          const created = memoStore.create(item.title, item.body);
          const next = snap();
          expect(next[0]).toMatchObject({
            id: created.id,
            title: item.title,
            body: item.body,
          });
          expect(next.slice(1)).toEqual(previous);
          expect(stored()).toEqual(memoStore.getSnapshot());
          previous = next;
        }
      }),
      { numRuns: runs },
    );
  });

  it("更新した id だけ本文が変わり、他のメモは変わらない", () => {
    assert(
      property(
        drafts,
        string({ maxLength: 40 }),
        string({ maxLength: 80 }),
        integer({ min: -1, max: 12 }),
        (items, title, body, index) => {
          resetMemos();
          const created = items.map((item) => memoStore.create(item.title, item.body));
          const before = snap();
          const target = created[index];
          memoStore.update(target?.id ?? "missing", title, body);
          const after = snap();
          expect(after.map((memo) => memo.id)).toEqual(before.map((memo) => memo.id));
          expect(
            after
              .filter((memo) => memo.id === target?.id)
              .every((memo) => memo.title === title && memo.body === body),
          ).toBe(true);
          expect(after.filter((memo) => memo.id !== target?.id)).toEqual(
            before.filter((memo) => memo.id !== target?.id),
          );
          expect(stored()).toEqual(memoStore.getSnapshot());
        },
      ),
      { numRuns: runs },
    );
  });

  it("指定した id だけが消え、残ったメモは順序も中身も同じ", () => {
    assert(
      property(
        drafts,
        array(integer({ min: -2, max: 14 }), { maxLength: 12 }),
        (items, indexes) => {
          resetMemos();
          const created = items.map((item) => memoStore.create(item.title, item.body));
          const before = snap();
          const ids = indexes.flatMap((index) => {
            const id = created[index]?.id;
            return id === undefined ? ["missing"] : [id];
          });
          memoStore.remove(ids);
          const removed = new Set(ids);
          const after = snap();
          expect(after.find((memo) => removed.has(memo.id))).toBeUndefined();
          expect(after).toEqual(before.filter((memo) => !removed.has(memo.id)));
          expect(stored()).toEqual(memoStore.getSnapshot());
        },
      ),
      { numRuns: runs },
    );
  });
});
