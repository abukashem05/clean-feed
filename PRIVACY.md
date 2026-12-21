# Privacy Policy

_Last updated: 21 December 2026_

**Clean Feed collects no data. Nothing you do ever leaves your Mac.**

There is no server, no account, no analytics, no tracking, no crash reporting and no advertising. The developer cannot see anything about you, and neither can anyone else.

## What stays on your Mac

* **Your switches** (which feeds and sites to block) are saved in Safari's own extension storage on your Mac. They are not synced to iCloud or sent anywhere.

## What the extension changes, inside your browser only

* **YouTube Restricted Mode:** sets YouTube's own Restricted Mode setting (the `PREF` cookie value `f2=8000000`) and adds the `YouTube-Restrict: Strict` header to requests that already go to YouTube. If you turn the switch off, the extension undoes the cookie change, but only if the extension made it.
* **YouTube ads:** blocks requests to ad servers (doubleclick.net, googlesyndication.com, googleadservices.com and YouTube's ad addresses), and removes the ad sections from YouTube's video data inside the page.
* **Shorts and Reels:** hides them on the page, and opens Shorts and Reels links as normal videos or posts on the same site.
* **Blocked sites:** stops the page from loading and shows a "blocked" screen built from files inside the extension.

## How this is enforced

* The extension's code contains no way to send data: no `fetch` requests of its own, no `XMLHttpRequest`, WebSocket or beacon. Automatic tests check this on every change.
* The extension's own pages have a strict security policy (`connect-src 'none'`, `default-src 'self'`). Even if someone added code later, those pages couldn't contact the internet.
* No code is downloaded or run from the internet, and no code is built from text.
* The Mac app runs in Apple's App Sandbox **without network permission**, so macOS itself stops it from going online.

## Permissions and why

| Permission | Why |
|---|---|
| `declarativeNetRequest` | Block ad servers, open Shorts and Reels links as normal pages, add the Restricted Mode header |
| `storage` | Remember your switches on your Mac |
| Access to `youtube.com` | Hide Shorts and ads, skip video ads, Restricted Mode |
| Access to `instagram.com`, `facebook.com` | Hide Reels, or block the site if you switch that on |
| Access to `tiktok.com`, `x.com`, `twitter.com`, `reddit.com`, `snapchat.com`, `threads.net`, `pinterest.com`, `linkedin.com` and their short links | Block the site, only if you switch that on |
| Access to the ad domains | So ad requests can be blocked |

Safari also asks you before the extension can run on each site, and you can change that at any time in Safari Settings → Extensions.

## Contact

Questions or concerns: open an issue at https://github.com/abukashem05/clean-feed/issues
