// Clean Feed — whole-site blocker (content script, document_start).
// If the user has blocked this site, stop the page and show a calm "blocked" screen.
(function () {
  "use strict";

  const YTC = globalThis.YTC;
  const api = globalThis.browser ?? globalThis.chrome;

  const site = YTC.siteForHost(location.hostname);
  if (!site) return;

  const NUDGES = [
    "Your time is worth more than an endless feed.",
    "Take a breath. What did you come here to do?",
    "Nothing in the feed will matter tomorrow. Your plans will.",
    "Small breaks from scrolling add up to big wins.",
    "Stay focused. You've got this.",
    "Go do the thing you've been putting off.",
  ];

  let shown = false;
  let guard = null;

  function el(tag, attrs, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "text") e.textContent = v;
      else e.setAttribute(k, v);
    }
    for (const c of children) e.append(c);
    return e;
  }

  const CSS = `
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    html, body { margin: 0; height: 100%; }
    body {
      font: 16px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
      display: grid; place-items: center;
      background: radial-gradient(1200px 600px at 50% -10%, #ffe9e7 0%, #f6f6f8 60%);
      color: #1d1d1f;
    }
    @media (prefers-color-scheme: dark) {
      body { background: radial-gradient(1200px 600px at 50% -10%, #3a1614 0%, #121214 60%); color: #f5f5f7; }
      .card { background: rgba(40,40,44,.7) !important; border-color: rgba(255,255,255,.08) !important; }
      .hint { color: #a1a1a6 !important; }
    }
    .card {
      width: min(460px, calc(100vw - 32px)); padding: 40px 36px 32px; text-align: center;
      background: rgba(255,255,255,.75); border: 1px solid rgba(0,0,0,.06); border-radius: 24px;
      backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
      box-shadow: 0 20px 60px rgba(0,0,0,.12);
    }
    .icon { width: 72px; height: 72px; border-radius: 18px; display: block; margin: 0 auto 20px; }
    h1 { font-size: 26px; font-weight: 700; margin: 0 0 8px; letter-spacing: -.01em; }
    .nudge { font-size: 17px; margin: 0 0 26px; }
    .actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    button {
      font: inherit; font-weight: 600; font-size: 15px; border: 0; border-radius: 12px;
      padding: 11px 20px; cursor: pointer; background: #e6211b; color: #fff;
    }
    button:hover { filter: brightness(1.08); }
    .hint { margin: 22px 0 0; font-size: 13px; color: #6e6e73; }
    .brand { margin-top: 8px; font-size: 12px; opacity: .55; }
  `;

  function render() {
    if (shown) return;
    shown = true;
    try {
      window.stop();
    } catch {
      /* ignore */
    }

    const html = el("html", { lang: "en" });
    const head = el(
      "head",
      {},
      el("meta", { charset: "utf-8" }),
      el("meta", { name: "viewport", content: "width=device-width, initial-scale=1" }),
      el("title", { text: `${site.name} is blocked — Clean Feed` }),
      el("style", { text: CSS })
    );

    const back = el("button", { type: "button", text: "Go back" });
    back.addEventListener("click", () => {
      if (history.length > 1) history.back();
      else location.replace("about:blank");
    });

    const nudge = NUDGES[Math.floor(Math.random() * NUDGES.length)];
    const body = el(
      "body",
      {},
      el(
        "main",
        { class: "card", role: "main" },
        el("img", { class: "icon", src: api.runtime.getURL("icons/icon128.png"), alt: "" }),
        el("h1", { text: `${site.name} is blocked` }),
        el("p", { class: "nudge", text: nudge }),
        el("div", { class: "actions" }, back),
        el("p", { class: "hint", text: "To unblock it, click Clean Feed in Safari's toolbar." }),
        el("p", { class: "brand", text: "Clean Feed" })
      )
    );
    html.append(head, body);

    const old = document.documentElement;
    if (old) document.replaceChild(html, old);
    else document.append(html);

    // Keep the site's leftover scripts from drawing over us or playing sound.
    guard = new MutationObserver(() => {
      if (document.documentElement !== html) {
        try {
          document.replaceChild(html, document.documentElement);
        } catch {
          /* ignore */
        }
      }
      for (const n of [...body.children]) if (n.tagName !== "MAIN") n.remove();
      for (const n of [...head.children]) if (!["META", "TITLE", "STYLE"].includes(n.tagName)) n.remove();
    });
    guard.observe(document, { childList: true, subtree: true });
    setInterval(() => {
      for (const m of document.querySelectorAll("video, audio")) m.pause();
    }, 1000);
  }

  YTC.storageGet(api, YTC.DEFAULTS).then((stored) => {
    const settings = YTC.mergeSettings(stored);
    if (YTC.blockedSite(location.hostname, settings)) render();
  });

  // Unblocked from the toolbar → show the real site again.
  api?.storage?.onChanged?.addListener((changes, area) => {
    if (area && area !== "local") return;
    const c = changes[site.key];
    if (!c) return;
    if (c.newValue === true && !shown) render();
    if (c.newValue === false && shown) location.reload();
  });
})();
