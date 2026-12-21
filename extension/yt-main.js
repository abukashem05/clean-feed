// Clean Feed — runs inside YouTube's own page (MAIN world) at document_start.
//
// YouTube puts its video ads inside the same data that describes the video
// (ytInitialPlayerResponse and the /youtubei/v1/player and /next responses).
// Hiding elements can't stop those ads, so this script removes the ad fields
// from that data before YouTube's player reads it.
//
// The isolated content script (youtube.js) sets <html data-ytc-ads="off">
// when the user turns ad blocking off.
(function (root) {
  "use strict";

  // Keys that only ever hold ads.
  const AD_KEYS = ["adPlacements", "adSlots", "playerAds", "adBreakHeartbeatParams", "adParams"];

  // Renderers in feed / search / sidebar data that are only ads.
  const AD_RENDERERS = [
    "adSlotRenderer",
    "promotedSparklesWebRenderer",
    "promotedVideoRenderer",
    "searchPyvRenderer",
    "inFeedAdLayoutRenderer",
    "displayAdRenderer",
    "statementBannerRenderer",
  ];

  /** Removes ads from a YouTube data object, in place. Returns true if anything was removed. */
  function pruneAds(obj, depth = 0) {
    if (!obj || typeof obj !== "object" || depth > 40) return false;
    let changed = false;

    if (Array.isArray(obj)) {
      for (let i = obj.length - 1; i >= 0; i--) {
        const item = obj[i];
        if (isAdItem(item)) {
          obj.splice(i, 1);
          changed = true;
        } else if (pruneAds(item, depth + 1)) {
          changed = true;
        }
      }
      return changed;
    }

    for (const k of AD_KEYS) {
      if (k in obj) {
        delete obj[k];
        changed = true;
      }
    }
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (v && typeof v === "object" && pruneAds(v, depth + 1)) changed = true;
    }
    return changed;
  }

  function isAdItem(item) {
    if (!item || typeof item !== "object") return false;
    for (const r of AD_RENDERERS) if (r in item) return true;
    // { richItemRenderer: { content: { adSlotRenderer: … } } }
    const content = item.richItemRenderer && item.richItemRenderer.content;
    if (content) for (const r of AD_RENDERERS) if (r in content) return true;
    return false;
  }

  function looksLikeYouTubeData(o) {
    return (
      o &&
      typeof o === "object" &&
      ("playerResponse" in o ||
        "streamingData" in o ||
        "videoDetails" in o ||
        "adPlacements" in o ||
        "playerAds" in o ||
        "contents" in o ||
        "onResponseReceivedActions" in o ||
        "onResponseReceivedCommands" in o)
    );
  }

  // Node (tests): export and stop.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { pruneAds, isAdItem, AD_KEYS, AD_RENDERERS };
    return;
  }

  const doc = root.document;
  if (!doc || doc.documentElement.dataset.ytcMain) return; // already running
  doc.documentElement.dataset.ytcMain = "1";

  const enabled = () => doc.documentElement.dataset.ytcAds !== "off";

  // 1) Data YouTube embeds in the first page load.
  for (const name of ["ytInitialPlayerResponse", "ytInitialData"]) {
    let value = root[name];
    if (value && enabled()) pruneAds(value);
    try {
      Object.defineProperty(root, name, {
        configurable: true,
        get: () => value,
        set: (v) => {
          if (v && enabled()) pruneAds(v);
          value = v;
        },
      });
    } catch {
      /* already locked by the page */
    }
  }

  // 2) JSON.parse — YouTube parses most of its responses with it.
  const nativeParse = JSON.parse;
  JSON.parse = function (text, reviver) {
    const out = nativeParse.call(this, text, reviver);
    try {
      if (enabled() && looksLikeYouTubeData(out)) pruneAds(out);
    } catch {
      /* never break the page */
    }
    return out;
  };

  // 3) fetch — player / next / browse / search requests while browsing.
  const AD_PATHS = /\/youtubei\/v1\/(player|next|browse|search|reel)/;
  const nativeFetch = root.fetch;
  if (nativeFetch) {
    root.fetch = async function (input, init) {
      const res = await nativeFetch.call(this, input, init);
      try {
        const url = typeof input === "string" ? input : input && input.url;
        if (!enabled() || !url || !AD_PATHS.test(url) || !res.ok) return res;
        const data = await res.clone().json();
        if (!pruneAds(data)) return res;
        return new Response(JSON.stringify(data), {
          status: res.status,
          statusText: res.statusText,
          headers: res.headers,
        });
      } catch {
        return res;
      }
    };
  }

  // 4) Response.prototype.json — some builds read fetch results this way.
  const nativeJson = root.Response && root.Response.prototype.json;
  if (nativeJson) {
    root.Response.prototype.json = async function () {
      const data = await nativeJson.call(this);
      try {
        if (enabled() && AD_PATHS.test(this.url || "")) pruneAds(data);
      } catch {
        /* ignore */
      }
      return data;
    };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
