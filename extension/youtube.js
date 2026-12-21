// Clean Feed — YouTube content script.
(function () {
  "use strict";

  const YTC = globalThis.YTC;
  const api = globalThis.browser ?? globalThis.chrome;
  let settings = { ...YTC.DEFAULTS };

  // ---------- Ad stripper inside the page ----------
  // yt-main.js removes ads from YouTube's video data. The manifest runs it in the
  // page ("world": "MAIN"); browsers that ignore that key get it injected here.
  if (!document.documentElement.dataset.ytcMain) {
    const s = document.createElement("script");
    s.src = api.runtime.getURL("yt-main.js");
    s.onload = () => s.remove();
    (document.head || document.documentElement).prepend(s);
  }

  // ---------- Restricted Mode ----------
  const COOKIE_FLAG = "ytcSetRestrictCookie"; // remembers that *we* turned it on

  function writePrefCookie(value) {
    const expires = new Date(Date.now() + 365 * 864e5).toUTCString();
    document.cookie = `PREF=${value}; domain=.youtube.com; path=/; expires=${expires}; secure; samesite=lax`;
  }

  /** Returns true when the cookie changed and the page needs a reload. */
  async function syncRestrictedMode() {
    const pref = YTC.readPrefCookie(document.cookie);
    const on = YTC.isRestricted(pref);

    if (settings.restrictedMode && !on) {
      writePrefCookie(YTC.setRestricted(pref, true));
      await storageSet({ [COOKIE_FLAG]: true });
      return true;
    }
    if (!settings.restrictedMode && on) {
      // Only undo it if this extension switched it on; respect the user's own choice.
      const { [COOKIE_FLAG]: weSetIt } = await storageGet({ [COOKIE_FLAG]: false });
      if (weSetIt) {
        writePrefCookie(YTC.setRestricted(pref, false));
        await storageSet({ [COOKIE_FLAG]: false });
        return true;
      }
    }
    return false;
  }

  // ---------- Shorts ----------
  function redirectShorts() {
    const url = YTC.watchUrlForShorts(location.host, location.pathname, location.search);
    if (url) location.replace(url);
  }

  const SHORTS_CARD =
    "ytd-video-renderer, ytd-grid-video-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer," +
    " ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2";

  function hide(el) {
    if (el && el.style.display !== "none") el.style.setProperty("display", "none", "important");
  }

  // Backup for layouts the stylesheet's :has() selectors don't catch.
  function removeShorts() {
    for (const a of document.querySelectorAll('a[href^="/shorts/"]')) hide(a.closest(SHORTS_CARD));
    for (const el of document.querySelectorAll(
      "ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer, grid-shelf-view-model"
    )) {
      hide(el.closest("ytd-rich-section-renderer") || el);
    }
    for (const el of document.querySelectorAll("ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer")) {
      if (el.textContent.trim() === "Shorts") hide(el);
    }
  }

  // ---------- Ads ----------
  const SKIP_BUTTONS =
    ".ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, button[id^='skip-button']";

  function handleVideoAds() {
    for (const b of document.querySelectorAll(SKIP_BUTTONS)) b.click();
    for (const b of document.querySelectorAll(".ytp-ad-overlay-close-button")) b.click();

    const player = document.querySelector("#movie_player, .html5-video-player");
    if (!player) return;
    const adShowing = player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");
    const video = player.querySelector("video");
    if (!adShowing || !video) return;

    video.muted = true;
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.currentTime = Math.max(video.duration - 0.1, 0);
    }
    video.playbackRate = 16;
  }

  function removeAdCards() {
    for (const el of document.querySelectorAll(
      "ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-search-pyv-renderer"
    )) {
      hide(el.closest("ytd-rich-item-renderer") || el);
    }
  }

  // ---------- Loop ----------
  function applyToggleClasses() {
    const root = document.documentElement;
    root.classList.toggle(YTC.OFF_CLASS.blockShorts, !settings.blockShorts);
    root.classList.toggle(YTC.OFF_CLASS.blockAds, !settings.blockAds);
    root.dataset.ytcAds = settings.blockAds ? "on" : "off"; // read by yt-main.js
  }

  function tick() {
    try {
      if (settings.blockShorts) {
        redirectShorts();
        removeShorts();
      }
      if (settings.blockAds) {
        handleVideoAds();
        removeAdCards();
      }
    } catch (err) {
      console.debug("[Clean Feed]", err);
    }
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      tick();
    });
  }

  // ---------- Storage helpers ----------
  const storageGet = (defaults) => YTC.storageGet(api, defaults);
  const storageSet = (values) => YTC.storageSet(api, values);

  // ---------- Start ----------
  async function start() {
    settings = YTC.mergeSettings(await storageGet(YTC.DEFAULTS));
    applyToggleClasses();

    if (await syncRestrictedMode()) {
      // Reload once so YouTube serves the filtered page; the guard stops reload loops.
      if (!sessionStorage.getItem("ytc-reloaded")) {
        sessionStorage.setItem("ytc-reloaded", "1");
        location.reload();
        return;
      }
    } else {
      sessionStorage.removeItem("ytc-reloaded");
    }

    tick();
    new MutationObserver(schedule).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    setInterval(tick, 500); // video ads can start without a DOM change we see
    document.addEventListener("yt-navigate-start", () => settings.blockShorts && redirectShorts(), true);
    document.addEventListener("yt-navigate-finish", tick, true);
  }

  api?.storage?.onChanged?.addListener((changes, area) => {
    if (area && area !== "local") return;
    for (const k of Object.keys(YTC.DEFAULTS)) {
      if (changes[k]) settings[k] = changes[k].newValue;
    }
    applyToggleClasses();
  });

  start();
})();
