import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../../../src/App";
import { go } from "../../../src/framework/router";
import { memoStore } from "../../../src/framework/store";

function resetMemos() {
  memoStore.remove(memoStore.getSnapshot().map((memo) => memo.id));
  localStorage.removeItem("memo.v1");
}

beforeEach(() => {
  localStorage.clear();
  resetMemos();
  go("/");
});

afterEach(() => {
  cleanup();
});

function renderApp() {
  return render(<App />);
}

describe("メモ", () => {
  it("一覧に新規作成がある", () => {
    renderApp();
    expect(screen.getByRole("heading", { name: "メモ" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "新規作成" })).toBeInTheDocument();
    expect(screen.getByText("メモはまだありません")).toBeInTheDocument();
  });

  it("新規作成すると一覧にタイトルと本文が出る", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "買い物");
    await user.type(screen.getByLabelText("本文"), "牛乳と卵");
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByRole("button", { name: /買い物/ })).toBeInTheDocument();
    expect(screen.getByText("牛乳と卵")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "削除" })).not.toBeInTheDocument();
  });

  it("選択すると本文のプレビューが出て、編集はそこから開く", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "下書き");
    await user.type(screen.getByLabelText("本文"), "まだ途中");
    await user.click(screen.getByRole("button", { name: "保存" }));
    await user.click(screen.getByRole("button", { name: /下書き/ }));
    expect(screen.queryByLabelText("タイトル")).not.toBeInTheDocument();
    const preview = screen.getByRole("region", { name: "プレビュー" });
    expect(preview).toHaveTextContent("下書き");
    expect(preview).toHaveTextContent("まだ途中");
    await user.click(screen.getByRole("button", { name: "編集" }));
    const title = screen.getByLabelText("タイトル");
    await user.clear(title);
    await user.type(title, "清書");
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByRole("button", { name: /清書/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /下書き/ })).not.toBeInTheDocument();
  });

  it("余白をクリックするとプレビューが閉じる", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "買い物");
    await user.type(screen.getByLabelText("本文"), "牛乳と卵");
    await user.click(screen.getByRole("button", { name: "保存" }));
    await user.click(screen.getByRole("button", { name: /買い物/ }));
    expect(screen.getByRole("region", { name: "プレビュー" })).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId("list-screen"));
    expect(screen.queryByRole("region", { name: "プレビュー" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /買い物/ })).toBeInTheDocument();
    expect(screen.queryByLabelText("タイトル")).not.toBeInTheDocument();
  });

  it("短い移動では行が戻り、削除しない", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "残す");
    await user.type(screen.getByLabelText("本文"), "まだ要る");
    await user.click(screen.getByRole("button", { name: "保存" }));
    const row = screen.getByTestId("memo-row");
    row.setPointerCapture = () => {};
    fireEvent.pointerDown(row, { clientX: 280, pointerId: 1 });
    fireEvent.pointerMove(row, { clientX: 220, pointerId: 1 });
    expect(row).toHaveStyle({ transform: "translateX(-60px)" });
    fireEvent.pointerUp(row, { clientX: 220, pointerId: 1 });
    expect(row).not.toHaveStyle({ transform: "translateX(-60px)" });
    expect(screen.getByText("残す")).toBeInTheDocument();
  });

  it("左へスワイプすると削除できる", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "捨てる");
    await user.type(screen.getByLabelText("本文"), "不要");
    await user.click(screen.getByRole("button", { name: "保存" }));
    const row = screen.getByTestId("memo-row");
    row.setPointerCapture = () => {};
    fireEvent.pointerDown(row, { clientX: 280, pointerId: 1 });
    fireEvent.pointerMove(row, { clientX: 40, pointerId: 1 });
    fireEvent.pointerUp(row, { clientX: 40, pointerId: 1 });
    expect(screen.queryByText("捨てる")).not.toBeInTheDocument();
    expect(screen.getByText("メモはまだありません")).toBeInTheDocument();
  });

  it("空白だけのタイトルは保存されない", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "   ");
    await user.type(screen.getByLabelText("本文"), "本文だけ");
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByText("タイトルを入力してください")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "新規メモ" })).toBeInTheDocument();
  });

  it("本文が空でも保存できる", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "題だけ");
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByRole("button", { name: "題だけ" })).toBeInTheDocument();
    expect(screen.queryByLabelText("タイトル")).not.toBeInTheDocument();
    expect(screen.queryByText("タイトルを入力してください")).not.toBeInTheDocument();
  });

  it("一覧へ戻ると入力中の内容は保存されない", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "下書き");
    await user.type(screen.getByLabelText("本文"), "捨てる");
    await user.click(screen.getByRole("button", { name: "一覧へ戻る" }));
    expect(screen.getByText("メモはまだありません")).toBeInTheDocument();
    expect(screen.queryByText("下書き")).not.toBeInTheDocument();
  });

  it("存在しない id では見つからないと出て、一覧へ戻れる", async () => {
    const user = userEvent.setup();
    renderApp();
    act(() => {
      go("/edit/missing");
    });
    expect(screen.getByText("メモが見つかりません")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "一覧へ戻る" }));
    expect(screen.getByRole("heading", { name: "メモ" })).toBeInTheDocument();
    expect(screen.getByText("メモはまだありません")).toBeInTheDocument();
  });

  it("再読み込み後はプレビューが閉じ、メモは残る", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "残る");
    await user.type(screen.getByLabelText("本文"), "本文");
    await user.click(screen.getByRole("button", { name: "保存" }));
    await user.click(screen.getByRole("button", { name: /残る/ }));
    expect(screen.getByRole("region", { name: "プレビュー" })).toBeInTheDocument();
    view.unmount();
    renderApp();
    expect(screen.queryByRole("region", { name: "プレビュー" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /残る/ })).toBeInTheDocument();
  });

  it("8px 未満では行が動かず、8px ではついてきてメモは残る", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "残す");
    await user.type(screen.getByLabelText("本文"), "まだ要る");
    await user.click(screen.getByRole("button", { name: "保存" }));
    const row = screen.getByTestId("memo-row");
    row.setPointerCapture = () => {};
    fireEvent.pointerDown(row, { clientX: 280, pointerId: 1 });
    fireEvent.pointerMove(row, { clientX: 273, pointerId: 1 });
    expect(row).not.toHaveStyle({ transform: "translateX(-7px)" });
    fireEvent.pointerMove(row, { clientX: 272, pointerId: 1 });
    expect(row).toHaveStyle({ transform: "translateX(-8px)" });
    fireEvent.pointerUp(row, { clientX: 272, pointerId: 1 });
    expect(screen.getByText("残す")).toBeInTheDocument();
    expect(screen.queryByText("メモはまだありません")).not.toBeInTheDocument();
  });

  it("80px ちょうど左へ離すと削除できる", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.type(screen.getByLabelText("タイトル"), "境界");
    await user.type(screen.getByLabelText("本文"), "ちょうど");
    await user.click(screen.getByRole("button", { name: "保存" }));
    const row = screen.getByTestId("memo-row");
    row.setPointerCapture = () => {};
    fireEvent.pointerDown(row, { clientX: 280, pointerId: 1 });
    fireEvent.pointerMove(row, { clientX: 200, pointerId: 1 });
    expect(row).toHaveStyle({ transform: "translateX(-80px)" });
    fireEvent.pointerUp(row, { clientX: 200, pointerId: 1 });
    expect(screen.queryByText("境界")).not.toBeInTheDocument();
    expect(screen.getByText("メモはまだありません")).toBeInTheDocument();
  });
});
