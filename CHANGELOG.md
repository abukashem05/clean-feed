# Changelog

All notable changes to this project are listed here. Versions follow [Semantic Versioning](https://semver.org).

## [1.2.0] - 2026-12-21

### Added
- Renamed to **Clean Feed**, made by Mir Abu Kashem Farig.
- Whole-site blocking, each with its own switch: Instagram, Facebook, TikTok, X (Twitter), Reddit, Snapchat, Threads, Pinterest and LinkedIn. Blocked sites show a calm "blocked" screen instead.
- Instagram and Facebook now have separate switches for Reels and for the whole site.
- Redesigned toolbar panel with on/off switches grouped by site, and a summary of what's blocked.
- The Mac app shows the version and who made it.

### Security
- Strict security policy on the extension's own pages: they can't load or connect to anything outside the extension.
- Automatic tests that fail the build if any code could send data off the Mac, run code from a string or the internet, or ask for more permissions.

## [1.1.0] - 2026-12-21

### Fixed
- YouTube video ads now stop: the ads are removed from YouTube's video data before the player sees them, instead of only being hidden or skipped.

## [1.0.0] - 2026-12-21

### Added
- Hides YouTube Shorts everywhere: home, search, subscriptions, sidebar, channel tabs, and shelves.
- Opens `/shorts/` links as normal videos.
- Blocks ad servers, hides banner and in-feed ads, skips or fast-forwards video ads.
- Restricted Mode, using both the `YouTube-Restrict: Strict` header and YouTube's own setting.
- Toolbar popup with an on/off switch for each feature, which reloads open YouTube tabs.
- Instagram Reels and Facebook Reels blocking, each with its own switch.
- A Mac app that installs the Safari extension and shows whether it's on.
- Builds for Safari (macOS), Chrome, Edge, Brave and Firefox.
