const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const EXT = path.join(__dirname, "..", "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8"));
const sets = manifest.declarative_net_request.rule_resources.map((r) => ({
  id: r.id,
  rules: JSON.parse(fs.readFileSync(path.join(EXT, r.path), "utf8")),
}));
const all = sets.flatMap((s) => s.rules);

const RESOURCE_TYPES = new Set([
  "main_frame", "sub_frame", "stylesheet", "script", "image", "font", "object",
  "xmlhttprequest", "ping", "csp_report", "media", "websocket", "webtransport", "webbundle", "other",
]);

test("rule ids are unique positive integers within each ruleset", () => {
  for (const s of sets) {
    const ids = s.rules.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length, `duplicate id in ${s.id}`);
    for (const id of ids) assert.ok(Number.isInteger(id) && id > 0);
  }
});

test("every rule is well formed", () => {
  for (const r of all) {
    assert.ok(["block", "redirect", "modifyHeaders", "allow", "upgradeScheme"].includes(r.action.type), r.id);
    const c = r.condition;
    assert.ok(!(c.urlFilter && c.regexFilter), `rule ${r.id} has both urlFilter and regexFilter`);
    for (const t of c.resourceTypes || []) assert.ok(RESOURCE_TYPES.has(t), `bad type ${t}`);
    if (c.regexFilter) new RegExp(c.regexFilter); // throws if invalid
  }
});

// Simulates the browser: highest-priority matching redirect rule wins.
function applyRedirect(url, setId = "youtube-shorts") {
  const rules = sets.find((s) => s.id === setId).rules
    .filter((r) => r.action.type === "redirect")
    .sort((a, b) => b.priority - a.priority);
  for (const r of rules) {
    const m = new RegExp(r.condition.regexFilter).exec(url);
    if (!m) continue;
    const red = r.action.redirect;
    return red.url ?? red.regexSubstitution.replace(/\\(\d)/g, (_, n) => m[Number(n)]);
  }
  return null;
}

test("Shorts redirect rule sends /shorts/ID to /watch?v=ID", () => {
  assert.equal(applyRedirect("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(applyRedirect("https://m.youtube.com/shorts/dQw4w9WgXcQ?feature=share"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(applyRedirect("https://youtube.com/shorts/abc_-12"), "https://www.youtube.com/watch?v=abc_-12");
  assert.equal(applyRedirect("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(applyRedirect("https://evil.com/?u=https://youtube.com/shorts/dQw4w9WgXcQ"), null);
});

test("Restricted Mode header rule sets YouTube-Restrict: Strict", () => {
  const restrict = sets.find((s) => s.id === "restrict").rules;
  const h = restrict[0].action.requestHeaders[0];
  assert.deepEqual(h, { header: "YouTube-Restrict", operation: "set", value: "Strict" });
});

test("ad rules never block YouTube video playback", () => {
  for (const r of all.filter((x) => x.action.type === "block")) {
    const f = r.condition.urlFilter || "";
    assert.ok(!/googlevideo\.com|\/videoplayback|youtubei\/v1\/player/.test(f), `rule ${r.id} could break playback`);
  }
});

test("Instagram Reels rules", () => {
  const go = (u) => applyRedirect(u, "instagram");
  assert.equal(go("https://www.instagram.com/reel/C1a2B3c4D5e/"), "https://www.instagram.com/p/C1a2B3c4D5e/");
  assert.equal(go("https://instagram.com/reels/C1a2B3c4D5e/"), "https://www.instagram.com/p/C1a2B3c4D5e/");
  assert.equal(go("https://www.instagram.com/reels/"), "https://www.instagram.com/");
  assert.equal(go("https://www.instagram.com/p/C1a2B3c4D5e/"), null);
  assert.equal(go("https://www.instagram.com/someuser/reels/"), null);
});

test("Facebook Reels rules", () => {
  const go = (u) => applyRedirect(u, "facebook");
  assert.equal(go("https://www.facebook.com/reel/1234567890"), "https://www.facebook.com/watch/?v=1234567890");
  assert.equal(go("https://m.facebook.com/reel/1234567890/?s=x"), "https://www.facebook.com/watch/?v=1234567890");
  assert.equal(go("https://www.facebook.com/reels/"), "https://www.facebook.com/");
  assert.equal(go("https://www.facebook.com/somepage/videos/123"), null);
});
