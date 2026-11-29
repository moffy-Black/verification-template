import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { chromium } from "playwright";

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 24) {
  console.error(
    `Node ${process.versions.node} では検証しない。Node 24 以降で npm run verify を実行する。`,
  );
  process.exit(1);
}

const port = 4179;
const origin = `http://127.0.0.1:${port}`;
const evidenceDir = join(process.cwd(), "verify", "evidence");

const features = [
  {
    id: "list",
    reach: "#/ を開く",
    proof: "見出し「メモ」と「新規作成」と、空の案内が見える",
  },
  {
    id: "create",
    reach: "新規作成にタイトルと本文を入れて保存する",
    proof: "一覧にタイトルと本文の両方が出る。削除ボタンはない",
  },
  {
    id: "preview",
    reach: "一覧のメモを選ぶ",
    proof: "プレビューに全文が出る。編集画面のタイトル欄はまだ出ない",
  },
  {
    id: "dismiss",
    reach: "プレビュー中に画面の余白をクリックする",
    proof: "プレビューが閉じ、一覧のメモは残る",
  },
  {
    id: "edit",
    reach: "プレビューの編集からタイトルを変えて保存する",
    proof: "一覧のタイトルが新しいものに変わり、古いタイトルは消える",
  },
  {
    id: "delete",
    reach: "行を左へ 80px 以上スワイプする",
    proof: "そのメモが消え、空の案内に戻る",
  },
];

function killGroup(child, signal) {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      // すでに終了している
    }
  }
}

function stopApp(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      resolve();
    };
    const killTimer = setTimeout(() => {
      killGroup(child, "SIGKILL");
      setTimeout(finish, 1000);
    }, 2000);
    child.once("exit", finish);
    killGroup(child, "SIGTERM");
  });
}

function startApp() {
  const child = spawn(
    "npx",
    ["vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"], detached: true },
  );
  let logs = "";
  child.stdout.on("data", (chunk) => {
    logs += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    logs += chunk.toString();
  });
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`アプリが起動しない\n${logs}`));
    }, 20000);
    const tick = () => {
      if (stripVTControlCharacters(logs).includes("Local:")) {
        clearTimeout(timer);
        resolve();
        return;
      }
      setTimeout(tick, 100);
    };
    tick();
  });
  return { child, ready };
}

async function shot(page, id) {
  await page.screenshot({ path: join(evidenceDir, `${id}.png`), fullPage: true });
}

async function swipeLeft(page) {
  const row = page.getByTestId("memo-row");
  const box = await row.boundingBox();
  if (!box) throw new Error("スワイプする行が見つからない");
  const y = box.y + box.height / 2;
  const start = box.x + Math.min(box.width - 8, 280);
  const end = start - 160;
  await page.mouse.move(start, y);
  await page.mouse.down();
  await page.mouse.move(end, y, { steps: 12 });
  await page.mouse.up();
}

await mkdir(evidenceDir, { recursive: true });
const { child, ready } = startApp();
const results = [];
let browser;

try {
  await ready;
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  await page.goto(`${origin}/#/`);

  await page.getByRole("heading", { name: "メモ" }).waitFor();
  await page.getByRole("button", { name: "新規作成" }).waitFor();
  await page.getByText("メモはまだありません").waitFor();
  await shot(page, "list");
  results.push({ ...features[0], ok: true, evidence: "list.png" });

  await page.getByRole("button", { name: "新規作成" }).click();
  await page.getByLabel("タイトル").fill("買い物");
  await page.getByLabel("本文").fill("牛乳と卵");
  await page.getByRole("button", { name: "保存" }).click();
  await page.getByRole("button", { name: /買い物/ }).waitFor();
  await page.getByText("牛乳と卵").waitFor();
  if ((await page.getByRole("button", { name: "削除" }).count()) !== 0) {
    throw new Error("削除ボタンが残っている");
  }
  await shot(page, "create");
  results.push({ ...features[1], ok: true, evidence: "create.png" });

  await page.getByRole("button", { name: /買い物/ }).click();
  const preview = page.getByRole("region", { name: "プレビュー" });
  await preview.getByText("牛乳と卵").waitFor();
  if ((await page.getByLabel("タイトル").count()) !== 0) {
    throw new Error("選択しただけで編集画面に入った");
  }
  await shot(page, "preview");
  results.push({ ...features[2], ok: true, evidence: "preview.png" });

  await page.mouse.click(12, 400);
  if ((await page.getByRole("region", { name: "プレビュー" }).count()) !== 0) {
    throw new Error("余白をクリックしてもプレビューが残っている");
  }
  await page.getByRole("button", { name: /買い物/ }).waitFor();
  await shot(page, "dismiss");
  results.push({ ...features[3], ok: true, evidence: "dismiss.png" });

  await page.getByRole("button", { name: /買い物/ }).click();
  await page.getByRole("region", { name: "プレビュー" }).waitFor();
  await page.getByRole("button", { name: "編集" }).click();
  await page.getByLabel("タイトル").fill("清書");
  await page.getByRole("button", { name: "保存" }).click();
  await page.getByRole("button", { name: /清書/ }).waitFor();
  if ((await page.getByRole("button", { name: /買い物/ }).count()) !== 0) {
    throw new Error("古いタイトルが一覧に残っている");
  }
  await shot(page, "edit");
  results.push({ ...features[4], ok: true, evidence: "edit.png" });

  await swipeLeft(page);
  await page.getByText("メモはまだありません").waitFor();
  if ((await page.getByText("清書").count()) !== 0) {
    throw new Error("スワイプ後もメモが残っている");
  }
  await shot(page, "delete");
  results.push({ ...features[5], ok: true, evidence: "delete.png" });
} catch (error) {
  const failed = features[results.length];
  if (failed) {
    results.push({
      ...failed,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  } else {
    console.error(error);
  }
} finally {
  await browser?.close().catch(() => {});
  await stopApp(child);
  child.unref();
  await writeFile(join(evidenceDir, "report.json"), JSON.stringify(results, null, 2));
}

const failed = results.filter((item) => !item.ok);
for (const item of results) {
  const mark = item.ok ? "ok" : "ng";
  console.log(`${mark}  ${item.id}  ${item.proof}`);
  if (item.evidence) console.log(`    証拠 ${item.evidence}`);
  if (item.error) console.log(`    ${item.error}`);
}

const exitCode = results.length !== features.length || failed.length > 0 ? 1 : 0;
if (exitCode === 0) console.log("verify ok");
process.exit(exitCode);
