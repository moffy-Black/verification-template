import type { ReactNode } from "react";

export function NotesChrome({ children }: { children: ReactNode }) {
  return <div className="notes-window">{children}</div>;
}
