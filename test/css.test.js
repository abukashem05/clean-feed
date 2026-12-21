const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const EXT = path.join(__dirname, "..", "extension");
const css = fs.readdirSync(EXT)
  .filter((f) => f.endsWith(".css") && f !== "popup.css")
  .map((f) => fs.readFileSync(path.join(EXT, f), "utf8"))
  .join("\n");

test("braces are balanced", () => {
  assert.equal((css.match(/{/g) || []).length, (css.match(/}/g) || []).length);
});

test("every hiding selector is scoped to an on/off switch", () => {
  const selectors = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("}")
    .map((b) => b.split("{")[0])
    .flatMap((s) => s.split(","))
    .map((s) => s.trim())
    .filter(Boolean);
  assert.ok(selectors.length > 20);
  for (const s of selectors) assert.match(s, /^html:not\(\.ytc-off-(shorts|ads|instagram|facebook)\) /, s);
});

test("never hides the video player itself", () => {
  assert.doesNotMatch(css, /(^|[\s,])(#movie_player|video|ytd-player|#player)\s*[,{]/m);
});
