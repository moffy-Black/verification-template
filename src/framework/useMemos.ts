import { useSyncExternalStore } from "react";
import { memoStore } from "./store";

export function useMemos() {
  return useSyncExternalStore(
    (listener) => memoStore.subscribe(listener),
    () => memoStore.getSnapshot(),
    () => memoStore.getSnapshot(),
  );
}
