const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pruneAds } = require("../extension/yt-main.js");

test("removes ads from a player response and keeps the video", () => {
  const pr = {
    videoDetails: { videoId: "abc" },
    streamingData: { formats: [1, 2] },
    adPlacements: [{ adPlacementRenderer: {} }],
    playerAds: [{ playerLegacyDesktopWatchAdsRenderer: {} }],
    adSlots: [{}],
    adBreakHeartbeatParams: "x",
  };
  assert.equal(pruneAds(pr), true);
  assert.deepEqual(pr, { videoDetails: { videoId: "abc" }, streamingData: { formats: [1, 2] } });
});

test("removes ads nested in a /next response's playerResponse", () => {
  const r = { playerResponse: { adPlacements: [1], videoDetails: {} }, response: { contents: {} } };
  pruneAds(r);
  assert.deepEqual(r.playerResponse, { videoDetails: {} });
});

test("drops ad items from feeds and search results, keeps real videos", () => {
  const feed = {
    contents: [
      { richItemRenderer: { content: { videoRenderer: { videoId: "1" } } } },
      { richItemRenderer: { content: { adSlotRenderer: {} } } },
      { adSlotRenderer: {} },
      { searchPyvRenderer: {} },
      { videoRenderer: { videoId: "2" } },
    ],
  };
  assert.equal(pruneAds(feed), true);
  assert.deepEqual(feed.contents.map((c) => (c.videoRenderer || c.richItemRenderer.content.videoRenderer).videoId), ["1", "2"]);
});

test("returns false and changes nothing when there are no ads", () => {
  const clean = { videoDetails: { title: "adPlacements in a title is fine" }, list: [{ videoRenderer: {} }] };
  const copy = structuredClone(clean);
  assert.equal(pruneAds(clean), false);
  assert.deepEqual(clean, copy);
});

test("handles junk and very deep data without throwing", () => {
  for (const x of [null, undefined, 1, "s", [], {}]) assert.equal(pruneAds(x), false);
  let deep = {};
  const top = deep;
  for (let i = 0; i < 200; i++) deep = deep.next = {};
  deep.adPlacements = [1];
  assert.doesNotThrow(() => pruneAds(top));
});
