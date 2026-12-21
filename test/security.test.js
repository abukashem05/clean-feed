// Privacy & security guarantees. If one of these fails, the change would let
// data leave the user's Mac or open a security hole — don't merge it.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const EXT = path.join(ROOT, "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8"));
const jsFiles = fs.readdirSync(EXT).filter((f) => f.endsWith(".js"));
const src = (f) => fs.readFileSync(path.join(EXT, f), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");

test("no code sends data anywhere", () => {
  const banned = [
    /\bXMLHttpRequest\b/, /\bWebSocket\b/, /\bEventSource\b/, /sendBeacon/, /\bimportScripts\b/,
    /runtime\.connectNative|runtime\.sendNativeMessage/, /\bRTCPeerConnection\b/,
  ];
  for (const f of jsFiles) {
    for (const re of banned) assert.doesNotMatch(src(f), re, `${f} uses ${re}`);
  }
});

test("fetch is only used by the YouTube ad stripper, and only on YouTube's own requests", () => {
  for (const f of jsFiles) {
    const calls = src(f).match(/\bfetch\s*\(/g) || [];
    if (f === "yt-main.js") continue; // wraps the page's own fetch; never starts a request itself
    assert.equal(calls.length, 0, `${f} calls fetch`);
  }
  // The wrapper passes YouTube's original request straight through.
  assert.match(src("yt-main.js"), /nativeFetch\.call\(this, input, init\)/);
});

test("no remote code or dynamic code", () => {
  for (const f of jsFiles) {
    const s = src(f);
    assert.doesNotMatch(s, /\beval\s*\(|new Function\s*\(|setTimeout\s*\(\s*["'`]/, `${f} runs strings as code`);
    assert.doesNotMatch(s, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, `${f} builds HTML from strings`);
    assert.doesNotMatch(s, /\.src\s*=\s*["'`]https?:/, `${f} loads a remote script`);
  }
  for (const f of fs.readdirSync(EXT).filter((x) => x.endsWith(".html"))) {
    const h = fs.readFileSync(path.join(EXT, f), "utf8");
    assert.doesNotMatch(h, /<script(?![^>]*src="[^":]+")/i, `${f} has inline or remote <script>`);
    assert.doesNotMatch(h, /(src|href)="https?:/i, `${f} loads something from the internet`);
    assert.doesNotMatch(h, /\son[a-z]+=/i, `${f} has inline event handlers`);
  }
});

test("settings stay on this Mac (no cloud sync storage)", () => {
  for (const f of jsFiles) {
    assert.doesNotMatch(src(f), /storage\.(sync|session|managed)/, `${f} uses non-local storage`);
  }
});

test("extension pages have a strict security policy", () => {
  const csp = manifest.content_security_policy.extension_pages;
  for (const d of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "connect-src 'none'", "base-uri 'none'"]) {
    assert.ok(csp.includes(d), `CSP missing ${d}`);
  }
  assert.doesNotMatch(csp, /unsafe-|https?:|\*/);
});

test("only the minimum permissions", () => {
  assert.deepEqual([...manifest.permissions].sort(), ["declarativeNetRequest", "storage"]);
  assert.ok(!manifest.optional_permissions, "no optional permissions");
  for (const p of manifest.host_permissions) {
    assert.doesNotMatch(p, /^<all_urls>$|^\*:\/\/\*\/\*$/, "never all sites");
  }
  assert.ok(!manifest.externally_connectable, "no other app or site may talk to the extension");
  assert.ok(!manifest.background, "no background page");
});

test("web-accessible files are only the two that must be", () => {
  const files = manifest.web_accessible_resources.flatMap((r) => r.resources).sort();
  assert.deepEqual(files, ["icons/icon128.png", "yt-main.js"]);
});

test("the Mac app has no network access", () => {
  const ent = fs.readFileSync(path.join(ROOT, "macos", "sandbox.entitlements"), "utf8");
  assert.match(ent, /com\.apple\.security\.app-sandbox<\/key><true\/>/);
  assert.doesNotMatch(ent, /network\.(client|server)/);
  for (const dir of ["App", "Extension"]) {
    for (const f of fs.readdirSync(path.join(ROOT, "macos", dir)).filter((x) => x.endsWith(".swift"))) {
      const s = fs.readFileSync(path.join(ROOT, "macos", dir, f), "utf8");
      assert.doesNotMatch(s, /URLSession|NWConnection|URLRequest|CFSocket/, `${f} uses the network`);
    }
  }
});
