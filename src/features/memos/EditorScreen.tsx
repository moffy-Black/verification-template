import { useState } from "react";
import { go, type RouteParams } from "../../framework/router";
import { memoStore, type Memo } from "../../framework/store";
import { useMemos } from "../../framework/useMemos";
import { noteStamp } from "./format";
import { NotesChrome } from "./NotesChrome";
import { newMemoId } from "./paths";

export function EditorScreen({ params }: { params: RouteParams }) {
  const id = params.id ?? "";
  const memos = useMemos();
  const memo = id === newMemoId ? null : (memos.find((item) => item.id === id) ?? null);

  if (id !== newMemoId && !memo) {
    return (
      <section data-screen="edit" className="notes-screen">
        <NotesChrome>
          <div className="note-pane missing-pane">
            <p className="empty">メモが見つかりません</p>
            <button type="button" className="text-action" onClick={() => go("/")}>
              一覧へ戻る
            </button>
          </div>
        </NotesChrome>
      </section>
    );
  }

  return <EditorForm key={memo?.id ?? newMemoId} memo={memo} />;
}

function EditorForm({ memo }: { memo: Memo | null }) {
  const [title, setTitle] = useState(memo?.title ?? "");
  const [body, setBody] = useState(memo?.body ?? "");
  const [error, setError] = useState("");
  const [openedAt] = useState(() => Date.now());

  function save() {
    const nextTitle = title.trim();
    if (!nextTitle) {
      setError("タイトルを入力してください");
      return;
    }
    if (memo) memoStore.update(memo.id, nextTitle, body);
    else memoStore.create(nextTitle, body);
    go("/");
  }

  return (
    <section data-screen="edit" className="notes-screen">
      <NotesChrome>
        <form
          className="note-pane editor"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <header className="note-toolbar">
            <h1>{memo ? "メモを編集" : "新規メモ"}</h1>
            <span className="toolbar-spacer" />
            <button type="button" className="text-action" onClick={() => go("/")}>
              一覧へ戻る
            </button>
            <button type="submit" className="text-action primary">
              保存
            </button>
          </header>
          <div className="editor-fields">
            <p className="note-date">{noteStamp(memo?.updatedAt ?? openedAt)}</p>
            <label>
              <span className="sr-only">タイトル</span>
              <input
                value={title}
                placeholder="タイトル"
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <label className="body-field">
              <span className="sr-only">本文</span>
              <textarea
                value={body}
                placeholder="本文"
                onChange={(event) => setBody(event.target.value)}
              />
            </label>
          </div>
        </form>
      </NotesChrome>
    </section>
  );
}
