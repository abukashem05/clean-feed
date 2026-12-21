// Clean Feed — Instagram and Facebook Reels (content script).
// The same file runs on both sites; SITE picks the switch and the selectors.
(function () {
  "use strict";

  const YTC = globalThis.YTC;
  const api = globalThis.browser ?? globalThis.chrome;

  const SITES = {
    instagram: {
      key: "instagramReels",
      // A post in the home feed that is a Reel.
      cards: [['a[href^="/reel/"]', "article"]],
      links: 'a[href="/reels/"], a[href^="/reels/?"]',
    },
    facebook: {
      key: "facebookReels",
      cards: [
        ['a[href*="/reel/"]', '[role="article"]'],
        ['[aria-label="Reels"]', '[role="region"], [data-pagelet]'],
      ],
      links: 'a[href$="/reel/"], a[href*="/reel/?"], a[href="/watch/"]',
    },
  };

  const SITE = /(^|\.)instagram\.com$/.test(location.hostname) ? SITES.instagram : SITES.facebook;
  let on = YTC.DEFAULTS[SITE.key];

  function hide(el) {
    if (el && el.style.display !== "none") el.style.setProperty("display", "none", "important");
  }

  function tick() {
    if (!on) return;
    try {
      const url = YTC.reelsRedirect(location.hostname, location.pathname);
      if (url && url !== location.href) {
        location.replace(url);
        return;
      }
      for (const [inner, outer] of SITE.cards) {
        for (const el of document.querySelectorAll(inner)) hide(el.closest(outer));
      }
      for (const a of document.querySelectorAll(SITE.links)) hide(a);
    } catch (err) {
      console.debug("[Clean Feed]", err);
    }
  }

  function applyClass() {
    document.documentElement.classList.toggle(YTC.OFF_CLASS[SITE.key], !on);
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

  async function start() {
    on = YTC.mergeSettings(await YTC.storageGet(api, YTC.DEFAULTS))[SITE.key];
    applyClass();
    tick();
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    // Both sites change pages without reloading; catch those moves too.
    setInterval(tick, 700);
  }

  api?.storage?.onChanged?.addListener((changes, area) => {
    if (area && area !== "local") return;
    if (changes[SITE.key]) {
      on = changes[SITE.key].newValue;
      applyClass();
    }
  });

  start();
})();
