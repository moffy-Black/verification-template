export type Memo = {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
};

const storageKey = "memo.v1";

function readStored(): Memo[] {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMemo);
  } catch {
    return [];
  }
}

function isMemo(value: unknown): value is Memo {
  if (!value || typeof value !== "object") return false;
  const memo = value as Partial<Memo>;
  return (
    typeof memo.id === "string" &&
    typeof memo.title === "string" &&
    typeof memo.body === "string" &&
    typeof memo.updatedAt === "number"
  );
}

let memos = readStored();
const listeners = new Set<() => void>();

function persist() {
  localStorage.setItem(storageKey, JSON.stringify(memos));
  for (const listener of listeners) listener();
}

export const memoStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    return memos;
  },
  create(title: string, body: string) {
    const memo: Memo = {
      id: crypto.randomUUID(),
      title,
      body,
      updatedAt: Date.now(),
    };
    memos = [memo, ...memos];
    persist();
    return memo;
  },
  update(id: string, title: string, body: string) {
    memos = memos.map((memo) =>
      memo.id === id ? { ...memo, title, body, updatedAt: Date.now() } : memo,
    );
    persist();
  },
  remove(ids: string[]) {
    const idsToRemove = new Set(ids);
    memos = memos.filter((memo) => !idsToRemove.has(memo.id));
    persist();
  },
};
