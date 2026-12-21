<p align="center">
  <img src="extension/icons/icon128.png" width="96" alt="Clean Feed icon">
</p>

<h1 align="center">Clean Feed</h1>

<p align="center">
  A free, open-source Mac app and Safari extension that blocks <b>YouTube Shorts</b>, <b>YouTube ads</b>,
  <b>Instagram Reels</b>, <b>Facebook Reels</b> and whole <b>social media sites</b>, and filters <b>adult content</b> on YouTube.<br>
  The same extension also works in <b>Chrome</b>, <b>Edge</b>, <b>Brave</b> and <b>Firefox</b>.
</p>

<p align="center">
  <a href="https://github.com/abukashem05/clean-feed/releases/latest/download/Clean-Feed-mac.zip">
    <img src="https://img.shields.io/badge/Download_for_Mac-Free-e6211b?style=for-the-badge&logo=apple&logoColor=white" alt="Download Clean Feed for Mac" height="44">
  </a>
  <br>
  <sub>macOS 13 or newer · Safari · <a href="#install-on-a-mac-safari">How to install</a> · <a href="https://github.com/abukashem05/clean-feed/releases">All versions</a></sub>
</p>

---

## What it blocks

| | |
|---|---|
| ▶️ **YouTube Shorts** | Hidden from home, search, subscriptions, the sidebar and channel tabs. Shorts links open as normal videos. |
| 🛑 **YouTube ads** | Ad servers blocked, banner and in-feed ads hidden, video ads skipped or fast-forwarded. |
| 🔞 **Adult content** | Turns on YouTube **Restricted Mode**, which hides mature videos. |
| 📸 **Instagram Reels** | Reels tab and Reels in the feed hidden. Reels links open as normal posts. |
| 👥 **Facebook Reels** | Reels sections hidden. Reels links open as normal videos. |
| ⛔️ **Whole sites** | Block Instagram, Facebook, TikTok, X (Twitter), Reddit, Snapchat, Threads, Pinterest or LinkedIn completely. A calm "blocked" screen appears instead. |

Each one has its own switch in the toolbar icon.

## Private by design

**Nothing ever leaves your Mac.** No server, no account, no analytics, no tracking. Your switches are stored only in Safari on your Mac. The code contains no way to send data, the Mac app has no network permission, and automatic tests enforce both on every change. See the [Privacy Policy](PRIVACY.md).

## Install on a Mac (Safari)

1. **[Download Clean Feed for Mac](https://github.com/abukashem05/clean-feed/releases/latest/download/Clean-Feed-mac.zip)**. It unzips itself in your Downloads folder.
2. Drag **Clean Feed** into your **Applications** folder, then open it.
   *If macOS says it can't verify the app, open **System Settings → Privacy & Security**, scroll down, and click **Open Anyway** next to Clean Feed. This is needed only once.*
3. In Safari, open **Settings → Advanced** and tick **Show features for web developers**. Then open the new **Developer** tab and tick **Allow unsigned extensions**.
4. In the Clean Feed app, click **Open Safari Settings…**, tick **Clean Feed**, and choose **Always Allow on Every Website**.

That's it. Click the red Clean Feed icon in Safari's toolbar to choose what to block.

> Until Clean Feed is signed with an Apple Developer ID, Safari turns off "Allow unsigned extensions" each time it quits, so you'll repeat step 3 after restarting Safari.

## Install in Chrome, Edge, Brave or Firefox

**[Download Clean-Feed-Chrome-Firefox.zip](https://github.com/abukashem05/clean-feed/releases/latest/download/Clean-Feed-Chrome-Firefox.zip)** and unzip it.

* **Chrome / Edge / Brave:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, pick the folder.
* **Firefox 140+:** open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick the zip.

## Build it yourself

Needs a Mac with the free **Xcode Command Line Tools** (`xcode-select --install`). Full Xcode is not required.

```bash
git clone https://github.com/abukashem05/clean-feed.git
cd clean-feed
npm install
npm run check        # lint + tests
npm run build:mac    # → build/Clean Feed.app and dist/Clean-Feed-mac.zip
npm run package      # → dist/Clean-Feed-Chrome-Firefox.zip
```

To sign it for sharing, set `SIGN_ID` to your Developer ID certificate name, then notarize the zip with `xcrun notarytool`.

On every push, GitHub Actions lints, tests and builds. Pushing a `vX.Y.Z` tag publishes a release. See [CONTRIBUTING.md](CONTRIBUTING.md).

## How it's made

```
extension/            The browser extension (Manifest V3, shared by every browser)
├── manifest.json
├── youtube-ads.json, youtube-shorts.json, restrict.json, instagram.json, facebook.json
│                     Network rules, one set per switch
├── youtube.css/js    YouTube: hide Shorts and ads, skip video ads, Restricted Mode
├── instagram.css, facebook.css, social.js
│                     Instagram and Facebook Reels
├── blocker.js        Whole-site blocking and the "blocked" screen
├── yt-main.js        Removes ads from YouTube's video data (runs in the page)
├── lib.js            Small tested helpers
└── popup.*           The switches
macos/                The Mac app (SwiftUI) and the Safari extension's native part
scripts/              Build and packaging
test/                 Unit tests (node --test)
```

## Limits

* YouTube, Instagram and Facebook change their pages often, so something may slip through until the rules are updated. Please [open an issue](../../issues).
* Restricted Mode relies on YouTube's own labels. It hides most mature content, but no filter is perfect. For a child's Mac, also use **Screen Time → Content & Privacy**.
* The Reels switches hide Reels only, and normal photo and video posts stay. To block a whole site, use its "Block …" switch.
* Whole-site blocking works in the browser only. It doesn't block the sites' Mac or phone apps.

## License

Made by **Mir Abu Kashem Farig**.

[MIT](LICENSE). Free to use, change and share. Not affiliated with YouTube, Google, Instagram, Facebook or Meta.
