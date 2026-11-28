import { useRef, useState } from "react";
import { go } from "../../framework/router";
import { memoStore, type Memo } from "../../framework/store";
import { swipeOffset, swipeReachesDelete } from "../../framework/swipe";
import { useMemos } from "../../framework/useMemos";
import { clock, groupMemos, noteStamp } from "./format";
import { NotesChrome } from "./NotesChrome";
import { editPath, newMemoId } from "./paths";

export function ListScreen() {
  const memos = useMemos();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = memos.find((memo) => memo.id === previewId) ?? null;

  return (
    <div
      className="notes-screen list-screen"
      data-testid="list-screen"
      onPointerDown={(event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("[data-keep-preview]")) return;
        setPreviewId(null);
      }}
    >
      <NotesChrome>
        <div className="notes-split">
          <section className="list-sheet" data-screen="list">
            <header className="list-head">
              <div>
                <h1>メモ</h1>
                {memos.length > 0 ? <p className="list-count">{memos.length}件のメモ</p> : null}
              </div>
              <button
                type="button"
                className="text-action create-button"
                onClick={() => go(editPath(newMemoId))}
              >
                新規作成
              </button>
            </header>
            {memos.length === 0 ? (
              <p className="empty">メモはまだありません</p>
            ) : (
              <div className="memo-groups">
                {groupMemos(memos).map((group, index) => (
                  <section key={`${group.label}-${index}`} className="day-group">
                    <p className="day-label">{group.label}</p>
                    <ul className="memo-list">
                      {group.memos.map((memo) => (
                        <MemoRow
                          key={memo.id}
                          memo={memo}
                          selected={memo.id === preview?.id}
                          onSelect={setPreviewId}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </section>
          <div className="note-pane">
            {preview ? (
              <>
                <div className="note-toolbar">
                  <span className="toolbar-spacer" />
                  <button
                    type="button"
                    className="text-action"
                    data-keep-preview=""
                    onClick={() => go(editPath(preview.id))}
                  >
                    編集
                  </button>
                </div>
                <section aria-label="プレビュー" className="preview" data-keep-preview="">
                  <p className="note-date">{noteStamp(preview.updatedAt)}</p>
                  <h2>{preview.title}</h2>
                  <p className="preview-body">{preview.body}</p>
                </section>
              </>
            ) : null}
          </div>
        </div>
      </NotesChrome>
    </div>
  );
}

function capturePointer(target: HTMLElement, pointerId: number) {
  if (typeof target.setPointerCapture !== "function") return;
  try {
    target.setPointerCapture(pointerId);
  } catch {
    return;
  }
}

function MemoRow({
  memo,
  selected,
  onSelect,
}: {
  memo: Memo;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const originX = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);

  return (
    <li className={selected ? "is-selected" : undefined} data-keep-preview="">
      <div
        data-testid="memo-row"
        className="memo-swipe"
        style={offset === 0 ? undefined : { transform: `translateX(${offset}px)` }}
        onPointerDown={(event) => {
          originX.current = event.clientX;
        }}
        onPointerMove={(event) => {
          const origin = originX.current;
          if (origin == null) return;
          const next = swipeOffset(origin, event.clientX);
          if (next !== 0) capturePointer(event.currentTarget, event.pointerId);
          setOffset(next);
        }}
        onPointerUp={(event) => {
          const origin = originX.current;
          originX.current = null;
          setOffset(0);
          if (origin != null && swipeReachesDelete(origin, event.clientX)) {
            memoStore.remove([memo.id]);
          }
        }}
        onPointerCancel={() => {
          originX.current = null;
          setOffset(0);
        }}
      >
        <button type="button" className="choose memo-row" onClick={() => onSelect(memo.id)}>
          <span className="memo-title">{memo.title}</span>
          <span className="memo-sub">
            <time dateTime={new Date(memo.updatedAt).toISOString()} aria-hidden="true">
              {clock(memo.updatedAt)}
            </time>
            {memo.body ? <span className="memo-body">{memo.body}</span> : null}
          </span>
        </button>
      </div>
    </li>
  );
}
