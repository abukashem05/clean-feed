const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const EXT = path.join(__dirname, "..", "extension");
const read = (f) => fs.readFileSync(path.join(EXT, f), "utf8");
const manifest = JSON.parse(read("manifest.json"));

test("manifest is MV3 with a semver version", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.ok(manifest.description.length <= 132, "Chrome Web Store limit");
});

test("every file the manifest points to exists", () => {
  const files = [
    ...Object.values(manifest.icons),
    manifest.action.default_popup,
    ...manifest.declarative_net_request.rule_resources.map((r) => r.path),
    ...manifest.content_scripts.flatMap((c) => [...(c.js || []), ...(c.css || [])]),
  ];
  for (const f of files) assert.ok(fs.existsSync(path.join(EXT, f)), `missing ${f}`);
});

test("lib.js loads first in every content script", () => {
  for (const cs of manifest.content_scripts.filter((c) => c.world !== "MAIN")) assert.equal(cs.js[0], "lib.js");
});

test("the YouTube ad stripper runs in the page, before everything else", () => {
  const first = manifest.content_scripts[0];
  assert.equal(first.world, "MAIN");
  assert.deepEqual(first.js, ["yt-main.js"]);
  assert.equal(first.run_at, "document_start");
  assert.ok(manifest.web_accessible_resources[0].resources.includes("yt-main.js"), "fallback injection needs it");
});

test("every switch has a popup checkbox and a ruleset that exists", () => {
  const YTC = require("../extension/lib.js");
  const html = read("popup.html");
  const ids = manifest.declarative_net_request.rule_resources.map((r) => r.id);
  for (const key of Object.keys(YTC.DEFAULTS)) {
    assert.match(html, new RegExp(`id="${key}"`), key);
    const isSite = YTC.SITES.some((s) => s.key === key);
    assert.ok(isSite || ids.includes(YTC.RULESETS[key]), `ruleset for ${key}`);
  }
});

test("only the permissions we need", () => {
  assert.deepEqual([...manifest.permissions].sort(), ["declarativeNetRequest", "storage"]);
});

test("popup scripts exist and are referenced", () => {
  const html = read("popup.html");
  for (const src of [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(fs.existsSync(path.join(EXT, src)), `missing ${src}`);
  }
});

test("icons are real PNGs of the declared size", () => {
  for (const [size, file] of Object.entries(manifest.icons)) {
    const buf = fs.readFileSync(path.join(EXT, file));
    assert.equal(buf.subarray(1, 4).toString(), "PNG");
    assert.equal(buf.readUInt32BE(16), Number(size));
    assert.equal(buf.readUInt32BE(20), Number(size));
  }
});

test("every blockable site has the blocker running on it", () => {
  const YTC = require("../extension/lib.js");
  const withBlocker = manifest.content_scripts.filter((c) => c.js.includes("blocker.js")).flatMap((c) => c.matches);
  for (const p of YTC.siteMatchPatterns()) assert.ok(withBlocker.includes(p), `blocker missing on ${p}`);
  for (const p of YTC.siteMatchPatterns()) assert.ok(manifest.host_permissions.includes(p), `permission missing for ${p}`);
});
