// Clean Feed — small helpers shared by the content scripts, the popup and the tests.
// Loaded first in every content script; exposes itself as globalThis.YTC (and module.exports under Node).
(function (root) {
  "use strict";

  const DEFAULTS = Object.freeze({
    blockShorts: true,
    blockAds: true,
    restrictedMode: true,
    instagramReels: true,
    facebookReels: true,
    // Whole-site blocks start off: the user picks which sites to block.
    blockInstagram: false,
    blockFacebook: false,
    blockTiktok: false,
    blockX: false,
    blockReddit: false,
    blockSnapchat: false,
    blockThreads: false,
    blockPinterest: false,
    blockLinkedin: false,
  });

  // Sites that can be blocked completely. `domains` match the host and every subdomain.
  const SITES = Object.freeze([
    { key: "blockInstagram", name: "Instagram", domains: ["instagram.com"] },
    { key: "blockFacebook", name: "Facebook", domains: ["facebook.com", "fb.com", "fb.watch"] },
    { key: "blockTiktok", name: "TikTok", domains: ["tiktok.com"] },
    { key: "blockX", name: "X (Twitter)", domains: ["x.com", "twitter.com"] },
    { key: "blockReddit", name: "Reddit", domains: ["reddit.com", "redd.it"] },
    { key: "blockSnapchat", name: "Snapchat", domains: ["snapchat.com"] },
    { key: "blockThreads", name: "Threads", domains: ["threads.net", "threads.com"] },
    { key: "blockPinterest", name: "Pinterest", domains: ["pinterest.com"] },
    { key: "blockLinkedin", name: "LinkedIn", domains: ["linkedin.com"] },
  ]);

  /** The blockable site a host belongs to, or null. "m.facebook.com" → Facebook. */
  function siteForHost(host) {
    const h = (host || "").toLowerCase().replace(/\.$/, "");
    for (const site of SITES) {
      for (const d of site.domains) {
        if (h === d || h.endsWith("." + d)) return site;
      }
    }
    return null;
  }

  /** The site to block on this host given the settings, or null. */
  function blockedSite(host, settings) {
    const site = siteForHost(host);
    return site && settings && settings[site.key] === true ? site : null;
  }

  /** Every "*://*.domain/*" pattern for the blockable sites (used by the manifest test). */
  function siteMatchPatterns() {
    return SITES.flatMap((s) => s.domains.flatMap((d) => [`*://${d}/*`, `*://*.${d}/*`]));
  }

  // Which network ruleset (manifest.json) belongs to which switch.
  const RULESETS = Object.freeze({
    blockShorts: "youtube-shorts",
    blockAds: "youtube-ads",
    restrictedMode: "restrict",
    instagramReels: "instagram",
    facebookReels: "facebook",
  });

  // CSS class put on <html> when a switch is OFF, so the stylesheets stand down.
  const OFF_CLASS = Object.freeze({
    blockShorts: "ytc-off-shorts",
    blockAds: "ytc-off-ads",
    instagramReels: "ytc-off-instagram",
    facebookReels: "ytc-off-facebook",
  });

  /**
   * Where to send a Reels page instead, or null to stay.
   * Instagram: /reel/ID or /reels/ID → the normal post page; the /reels/ feed → home.
   * Facebook:  /reel/ID → the normal video page; the /reels/ feed → home.
   */
  function reelsRedirect(host, pathname) {
    const h = (host || "").toLowerCase();
    const p = pathname || "";
    if (/(^|\.)instagram\.com$/.test(h)) {
      const m = /^\/reels?\/([A-Za-z0-9_-]{5,})/.exec(p);
      if (m) return `https://www.instagram.com/p/${m[1]}/`;
      if (/^\/reels\/?$/.test(p)) return "https://www.instagram.com/";
    }
    if (/(^|\.)facebook\.com$/.test(h)) {
      const m = /^\/reels?\/(\d{5,})/.exec(p);
      if (m) return `https://www.facebook.com/watch/?v=${m[1]}`;
      if (/^\/reels?\/?$/.test(p)) return "https://www.facebook.com/";
    }
    return null;
  }

  // YouTube keeps Restricted Mode in the PREF cookie as f2=8000000.
  const RESTRICT_KEY = "f2";
  const RESTRICT_VALUE = "8000000";

  /** Parse "a=1&f2=8000000" into an ordered Map. */
  function parsePref(value) {
    const parts = new Map();
    if (!value) return parts;
    for (const kv of value.split("&")) {
      if (!kv) continue;
      const i = kv.indexOf("=");
      const k = i === -1 ? kv : kv.slice(0, i);
      const v = i === -1 ? "" : kv.slice(i + 1);
      if (k) parts.set(k, v);
    }
    return parts;
  }

  function serializePref(parts) {
    return [...parts].map(([k, v]) => `${k}=${v}`).join("&");
  }

  /** Read the raw PREF value out of a document.cookie string. */
  function readPrefCookie(cookieString) {
    const m = /(?:^|;\s*)PREF=([^;]*)/.exec(cookieString || "");
    if (!m) return "";
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return m[1];
    }
  }

  function isRestricted(prefValue) {
    return parsePref(prefValue).get(RESTRICT_KEY) === RESTRICT_VALUE;
  }

  /** Returns the new PREF value with Restricted Mode on or off. */
  function setRestricted(prefValue, on) {
    const parts = parsePref(prefValue);
    if (on) parts.set(RESTRICT_KEY, RESTRICT_VALUE);
    else parts.delete(RESTRICT_KEY);
    return serializePref(parts);
  }

  /** "/shorts/abc123XYZ_-" → "abc123XYZ_-", otherwise null. */
  function shortsVideoId(pathname) {
    const m = /^\/shorts\/([A-Za-z0-9_-]{6,})/.exec(pathname || "");
    return m ? m[1] : null;
  }

  function watchUrlForShorts(host, pathname, search) {
    const id = shortsVideoId(pathname);
    if (!id) return null;
    const params = new URLSearchParams(search || "");
    params.delete("feature");
    params.set("v", id);
    return `https://${host}/watch?${params.toString()}`;
  }

  function mergeSettings(stored) {
    const out = { ...DEFAULTS };
    if (stored && typeof stored === "object") {
      for (const k of Object.keys(DEFAULTS)) {
        if (typeof stored[k] === "boolean") out[k] = stored[k];
      }
    }
    return out;
  }

  // Works with Safari/Firefox (`browser`, promises) and Chrome (`chrome`, callbacks or promises).
  function storageGet(api, defaults) {
    return new Promise((resolve) => {
      try {
        if (typeof globalThis.browser !== "undefined" && api === globalThis.browser) {
          api.storage.local.get(defaults).then(resolve, () => resolve(defaults));
        } else {
          api.storage.local.get(defaults, (r) => resolve(r || defaults));
        }
      } catch {
        resolve(defaults);
      }
    });
  }

  function storageSet(api, values) {
    return new Promise((resolve) => {
      try {
        if (typeof globalThis.browser !== "undefined" && api === globalThis.browser) {
          api.storage.local.set(values).then(resolve, resolve);
        } else {
          api.storage.local.set(values, resolve);
        }
      } catch {
        resolve();
      }
    });
  }

  const YTC = {
    DEFAULTS,
    SITES,
    siteForHost,
    blockedSite,
    siteMatchPatterns,
    RULESETS,
    OFF_CLASS,
    reelsRedirect,
    RESTRICT_KEY,
    RESTRICT_VALUE,
    parsePref,
    serializePref,
    readPrefCookie,
    isRestricted,
    setRestricted,
    shortsVideoId,
    watchUrlForShorts,
    mergeSettings,
    storageGet,
    storageSet,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = YTC;
  else root.YTC = YTC;
})(typeof globalThis !== "undefined" ? globalThis : this);
