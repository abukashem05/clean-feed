# Contributing

Thanks for helping! YouTube changes its pages often, so the most useful help is **updating selectors** when an ad or Short slips through.

## Setup

```bash
npm install
npm run check      # lint + tests
```

Load the `extension` folder in a browser to try your change:

* **Safari:** Develop → Developer Settings… → Add Temporary Extension…
* **Chrome:** `chrome://extensions` → Developer mode → Load unpacked
* **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → pick `manifest.json`

## Where things live

| To fix… | Edit |
|---|---|
| Something visible that should be hidden | `extension/youtube.css`, `instagram.css`, `facebook.css` (keep the `html:not(.ytc-off-…)` prefix so the on/off switch works) |
| Ads, Shorts or Reels that load late | `extension/youtube.js`, `extension/social.js` |
| Network rules | `extension/*.json` |
| Cookie or URL logic | `extension/lib.js`, with a test in `test/lib.test.js` |

## Releasing (maintainers)

1. Bump `version` in **both** `extension/manifest.json` and `package.json`.
2. Add an entry to `CHANGELOG.md`.
3. Commit, then `git tag vX.Y.Z && git push origin main vX.Y.Z`.

GitHub Actions checks that the tag matches both versions, builds the Mac app and the Chrome/Firefox zip, and attaches them to a GitHub Release.
