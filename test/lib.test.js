const { test } = require("node:test");
const assert = require("node:assert/strict");
const YTC = require("../extension/lib.js");

test("parsePref / serializePref round-trip keeps order", () => {
  const v = "tz=Europe.London&f6=40000000&f2=8000000";
  assert.equal(YTC.serializePref(YTC.parsePref(v)), v);
});

test("parsePref ignores empty pieces and keeps '=' inside values", () => {
  const p = YTC.parsePref("&a=1&&b=x=y&");
  assert.deepEqual([...p], [["a", "1"], ["b", "x=y"]]);
});

test("readPrefCookie finds PREF among other cookies", () => {
  assert.equal(YTC.readPrefCookie("VISITOR=abc; PREF=f6%3D400%26f2%3D8000000; YSC=x"), "f6=400&f2=8000000");
  assert.equal(YTC.readPrefCookie("XPREF=nope; other=1"), "");
  assert.equal(YTC.readPrefCookie(""), "");
});

test("readPrefCookie survives malformed encoding", () => {
  assert.equal(YTC.readPrefCookie("PREF=%E0%A4%A"), "%E0%A4%A");
});

test("setRestricted adds and removes only f2", () => {
  assert.equal(YTC.setRestricted("", true), "f2=8000000");
  assert.equal(YTC.setRestricted("f6=400", true), "f6=400&f2=8000000");
  assert.equal(YTC.setRestricted("f6=400&f2=8000000", false), "f6=400");
  assert.ok(YTC.isRestricted(YTC.setRestricted("hl=en", true)));
  assert.ok(!YTC.isRestricted("f2=1"));
});

test("shortsVideoId", () => {
  assert.equal(YTC.shortsVideoId("/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(YTC.shortsVideoId("/shorts/abc_-12/extra"), "abc_-12");
  assert.equal(YTC.shortsVideoId("/watch"), null);
  assert.equal(YTC.shortsVideoId("/shorts/"), null);
  assert.equal(YTC.shortsVideoId("/@channel/shorts"), null);
});

test("watchUrlForShorts keeps useful params and drops feature", () => {
  assert.equal(
    YTC.watchUrlForShorts("www.youtube.com", "/shorts/dQw4w9WgXcQ", "?feature=share&t=10"),
    "https://www.youtube.com/watch?t=10&v=dQw4w9WgXcQ"
  );
  assert.equal(YTC.watchUrlForShorts("m.youtube.com", "/results", "?q=x"), null);
});

test("mergeSettings only accepts known boolean keys", () => {
  assert.deepEqual(YTC.mergeSettings(undefined), { ...YTC.DEFAULTS });
  assert.deepEqual(YTC.mergeSettings({ blockAds: false, blockShorts: "no", evil: true }), {
    ...YTC.DEFAULTS,
    blockAds: false,
  });
});

test("storageGet / storageSet work with callback-style chrome API", async () => {
  const store = {};
  const fake = {
    storage: {
      local: {
        get: (d, cb) => cb({ ...d, ...store }),
        set: (v, cb) => { Object.assign(store, v); cb(); },
      },
    },
  };
  await YTC.storageSet(fake, { blockAds: false });
  assert.deepEqual(await YTC.storageGet(fake, YTC.DEFAULTS), { ...YTC.DEFAULTS, blockAds: false });
});

test("storageGet falls back to defaults when the API throws", async () => {
  const broken = { storage: { local: { get() { throw new Error("x"); } } } };
  assert.deepEqual(await YTC.storageGet(broken, YTC.DEFAULTS), YTC.DEFAULTS);
});

test("reelsRedirect: Instagram", () => {
  assert.equal(YTC.reelsRedirect("www.instagram.com", "/reel/C1a2B3c4D5e/"), "https://www.instagram.com/p/C1a2B3c4D5e/");
  assert.equal(YTC.reelsRedirect("www.instagram.com", "/reels/"), "https://www.instagram.com/");
  assert.equal(YTC.reelsRedirect("www.instagram.com", "/p/C1a2B3c4D5e/"), null);
  assert.equal(YTC.reelsRedirect("www.instagram.com", "/"), null);
});

test("reelsRedirect: Facebook", () => {
  assert.equal(YTC.reelsRedirect("www.facebook.com", "/reel/1234567890"), "https://www.facebook.com/watch/?v=1234567890");
  assert.equal(YTC.reelsRedirect("web.facebook.com", "/reels/"), "https://www.facebook.com/");
  assert.equal(YTC.reelsRedirect("www.facebook.com", "/marketplace/"), null);
});

test("reelsRedirect ignores look-alike hosts", () => {
  assert.equal(YTC.reelsRedirect("evilinstagram.com", "/reels/"), null);
  assert.equal(YTC.reelsRedirect("facebook.com.evil.net", "/reels/"), null);
});

test("siteForHost matches sites and subdomains, not look-alikes", () => {
  assert.equal(YTC.siteForHost("www.facebook.com").name, "Facebook");
  assert.equal(YTC.siteForHost("m.facebook.com").name, "Facebook");
  assert.equal(YTC.siteForHost("twitter.com").name, "X (Twitter)");
  assert.equal(YTC.siteForHost("old.reddit.com.").name, "Reddit");
  assert.equal(YTC.siteForHost("notfacebook.com"), null);
  assert.equal(YTC.siteForHost("facebook.com.evil.net"), null);
  assert.equal(YTC.siteForHost("youtube.com"), null);
});

test("blockedSite only blocks when that site's switch is on", () => {
  const s = YTC.mergeSettings({});
  assert.equal(YTC.blockedSite("www.instagram.com", s), null, "whole-site blocks start off");
  assert.equal(YTC.blockedSite("www.instagram.com", { ...s, blockInstagram: true }).name, "Instagram");
  assert.equal(YTC.blockedSite("www.tiktok.com", { ...s, blockInstagram: true }), null);
});

test("every site has a switch that starts off", () => {
  for (const site of YTC.SITES) assert.equal(YTC.DEFAULTS[site.key], false, site.key);
});
