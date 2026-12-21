// Clean Feed — toolbar popup.
(function () {
  "use strict";

  const YTC = globalThis.YTC;
  const api = globalThis.browser ?? globalThis.chrome;
  const SITE_TABS = ["*://*.youtube.com/*", ...YTC.siteMatchPatterns()];

  async function setRuleset(key, on) {
    const id = YTC.RULESETS[key];
    if (!id) return;
    try {
      await api.declarativeNetRequest.updateEnabledRulesets(
        on ? { enableRulesetIds: [id] } : { disableRulesetIds: [id] }
      );
    } catch (err) {
      console.debug("[Clean Feed]", err);
    }
  }

  async function reloadSiteTabs() {
    try {
      const tabs = await api.tabs.query({ url: SITE_TABS });
      for (const t of tabs) api.tabs.reload(t.id);
    } catch {
      // No tabs access: the note in the popup asks the user to reload.
    }
  }

  function updateSummary(settings) {
    const sites = YTC.SITES.filter((s) => settings[s.key]).length;
    const feeds = ["blockShorts", "instagramReels", "facebookReels"].filter((k) => settings[k]).length;
    const parts = [];
    if (feeds) parts.push(`${feeds} short-video feed${feeds > 1 ? "s" : ""} hidden`);
    if (sites) parts.push(`${sites} site${sites > 1 ? "s" : ""} blocked`);
    if (settings.blockAds) parts.push("ads off");
    document.getElementById("summary").textContent = parts.length ? parts.join(" · ") : "Everything is allowed";
  }

  async function init() {
    const settings = YTC.mergeSettings(await YTC.storageGet(api, YTC.DEFAULTS));
    for (const key of Object.keys(YTC.DEFAULTS)) {
      const box = document.getElementById(key);
      box.checked = settings[key];
      // Keep network rules in step with the saved switch (e.g. after an update).
      setRuleset(key, settings[key]);
      box.addEventListener("change", async () => {
        settings[key] = box.checked;
        updateSummary(settings);
        await YTC.storageSet(api, { [key]: box.checked });
        await setRuleset(key, box.checked);
        await reloadSiteTabs();
      });
    }
    updateSummary(settings);
    document.getElementById("version").textContent = "v" + api.runtime.getManifest().version;
  }

  init();
})();
