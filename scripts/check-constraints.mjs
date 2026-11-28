import { readFile, readdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const useEffectMessage =
  "製品コードでは useEffect を書かない。画面遷移と保存は src/framework の go と memoStore を使う。";
const timerMessage =
  "setTimeout などでタイミングを隠さない。状態は src/framework の memoStore に置く。";
const commentMessage =
  "src にコメントを書かない。繰り返しの禁止は scripts/check-constraints.mjs の文言に追加する。";
const pointerMessage =
  "テスト用の PointerEvent 補完を製品コードに置かない。tests/setup.ts に置く。";
const styleMessage =
  "要素の style を直接代入しない。スワイプの移動量は src/framework/swipe.ts の swipeOffset を状態として描画する。";
const assembleMessage =
  "eval と new Function で禁止した呼び出しを組み立てない。画面遷移と保存は src/framework の go と memoStore を使う。";

const callMessages = new Map([
  ["useEffect", useEffectMessage],
  ["setTimeout", timerMessage],
  ["requestAnimationFrame", timerMessage],
  ["requestIdleCallback", timerMessage],
  ["eval", assembleMessage],
  ["Function", assembleMessage],
]);

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 24) {
  console.error(
    `Node ${process.versions.node} では検査しない。Node 24 以降を使う。メモアプリの実行場所はブラウザで、Node 22 をランタイムに固定しない。`,
  );
  process.exit(1);
}

function unwrap(expression) {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function propertyName(expression) {
  const current = unwrap(expression);
  if (ts.isIdentifier(current)) return current.text;
  if (ts.isPropertyAccessExpression(current)) return current.name.text;
  if (
    ts.isElementAccessExpression(current) &&
    current.argumentExpression &&
    ts.isStringLiteralLike(current.argumentExpression)
  ) {
    return current.argumentExpression.text;
  }
  return "";
}

function isStyleAccess(expression) {
  const current = unwrap(expression);
  if (ts.isPropertyAccessExpression(current)) {
    return (
      current.name.text === "style" ||
      current.name.text === "cssText" ||
      isStyleAccess(current.expression)
    );
  }
  if (
    ts.isElementAccessExpression(current) &&
    current.argumentExpression &&
    ts.isStringLiteralLike(current.argumentExpression)
  ) {
    const name = current.argumentExpression.text;
    return name === "style" || name === "cssText" || isStyleAccess(current.expression);
  }
  return false;
}

function isWindowPointerEvent(expression) {
  const current = unwrap(expression);
  if (ts.isPropertyAccessExpression(current)) {
    return (
      current.name.text === "PointerEvent" &&
      ts.isIdentifier(unwrap(current.expression)) &&
      (unwrap(current.expression).text === "window" ||
        unwrap(current.expression).text === "globalThis")
    );
  }
  if (
    ts.isElementAccessExpression(current) &&
    current.argumentExpression &&
    ts.isStringLiteralLike(current.argumentExpression) &&
    current.argumentExpression.text === "PointerEvent"
  ) {
    const object = unwrap(current.expression);
    return ts.isIdentifier(object) && (object.text === "window" || object.text === "globalThis");
  }
  return false;
}

function isAssignment(node) {
  return (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  );
}

function commentRanges(text, node) {
  const ranges = [
    ...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
    ...(ts.getTrailingCommentRanges(text, node.pos) ?? []),
    ...(ts.getTrailingCommentRanges(text, node.end) ?? []),
  ];
  if (ts.isJsxExpression(node)) {
    ranges.push(...(ts.getTrailingCommentRanges(text, node.pos + 1) ?? []));
  }
  return ranges;
}

export function syntaxMessages(fileName, text) {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    false,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const messages = new Set();

  function visit(node) {
    if (commentRanges(text, node).length > 0) messages.add(commentMessage);
    if (
      ts.isCallExpression(node) ||
      ts.isNewExpression(node) ||
      ts.isTaggedTemplateExpression(node)
    ) {
      const message = callMessages.get(propertyName(node.expression ?? node.tag));
      if (message) messages.add(message);
    }
    if (ts.isCallExpression(node) && propertyName(node.expression) === "setAttribute") {
      const [first] = node.arguments;
      if (first && ts.isStringLiteralLike(first) && first.text === "style")
        messages.add(styleMessage);
    }
    if (ts.isCallExpression(node)) {
      const called = unwrap(node.expression);
      if (
        (ts.isPropertyAccessExpression(called) || ts.isElementAccessExpression(called)) &&
        (propertyName(called) === "setProperty" || propertyName(called) === "removeProperty") &&
        isStyleAccess(called.expression)
      ) {
        messages.add(styleMessage);
      }
    }
    if (isAssignment(node) && isStyleAccess(node.left)) messages.add(styleMessage);
    if (ts.isIdentifier(node) && node.text === "PointerEventPolyfill") messages.add(pointerMessage);
    if (isWindowPointerEvent(node)) messages.add(pointerMessage);
    ts.forEachChild(node, visit);
  }

  visit(source);
  return [...messages];
}

async function filesIn(dir) {
  const found = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await filesIn(path)));
    else if (extname(entry.name) === ".ts" || extname(entry.name) === ".tsx") found.push(path);
  }
  return found;
}

async function main() {
  const violations = [];
  const productRoot = join(process.cwd(), "src");
  for (const file of await filesIn(productRoot)) {
    const text = await readFile(file, "utf8");
    for (const message of syntaxMessages(file, text)) violations.push(`${file}\n  ${message}`);
    if (/from\s+["']node:|require\(\s*["'](?:fs|child_process|http|net)["']/.test(text)) {
      violations.push(
        `${file}\n  製品コードから Node の組み込みモジュールを使わない。保存はブラウザの localStorage に留める。`,
      );
    }
    if (file.endsWith(".test.ts") || file.endsWith(".test.tsx") || file.endsWith("test-setup.ts")) {
      violations.push(`${file}\n  テストは tests/ に置く。製品の src には置かない。`);
    }
  }

  const pinFiles = ["mise.toml", "package.json", ".nvmrc", ".node-version"];
  for (const name of pinFiles) {
    let text = "";
    try {
      text = await readFile(join(process.cwd(), name), "utf8");
    } catch {
      continue;
    }
    if (/node\s*=\s*"22"|node@22|"node"\s*:\s*"22|node\s+22/.test(text)) {
      violations.push(
        `${name}\n  Node 22 を固定しない。ツールチェインは Node 24 以降。アプリはブラウザだけで動かす。`,
      );
    }
  }

  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }

  console.log("constraints ok");
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  await main();
}
