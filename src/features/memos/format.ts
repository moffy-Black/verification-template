import type { Memo } from "../../framework/store";

export function clock(time: number) {
  const date = new Date(time);
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${hour}:${minute}`;
}

export function noteStamp(time: number) {
  const date = new Date(time);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${clock(time)}`;
}

function dayLabel(time: number) {
  const date = new Date(time);
  const now = new Date();
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return "今日";
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return "昨日";
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

export function groupMemos(memos: Memo[]) {
  const groups: { label: string; memos: Memo[] }[] = [];
  for (const memo of memos) {
    const label = dayLabel(memo.updatedAt);
    const last = groups.at(-1);
    if (last?.label === label) last.memos.push(memo);
    else groups.push({ label, memos: [memo] });
  }
  return groups;
}
