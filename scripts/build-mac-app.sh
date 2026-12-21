#!/usr/bin/env bash
# Builds "Clean Feed.app" (Mac app + Safari extension) using only the
# Xcode Command Line Tools — full Xcode is not needed.
#
#   ./scripts/build-mac-app.sh            → build/Clean Feed.app (ad-hoc signed)
#   SIGN_ID="Developer ID Application: Name (TEAMID)" ./scripts/build-mac-app.sh
#                                         → signed for sharing (then notarize)
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="$(node -p "require('./extension/manifest.json').version" 2>/dev/null || python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")"
BUILD_NUMBER="${BUILD_NUMBER:-$(date +%Y%m%d%H%M)}"
SIGN_ID="${SIGN_ID:--}"
AUTHOR="${AUTHOR:-$(cat AUTHOR 2>/dev/null || echo "Clean Feed contributors")}"
MIN_OS="13.0"
ARCHS="${ARCHS:-arm64 x86_64}"

APP="build/Clean Feed.app"
APPEX="$APP/Contents/PlugIns/Clean Feed Extension.appex"
OBJ="build/obj"

rm -rf build && mkdir -p "$OBJ" "$APP/Contents/MacOS" "$APP/Contents/Resources" \
  "$APPEX/Contents/MacOS" "$APPEX/Contents/Resources"

compile() { # name module sources... -- extra flags...
  local name="$1" module="$2"; shift 2
  local srcs=() extra=()
  while [ "$1" != "--" ]; do srcs+=("$1"); shift; done; shift
  extra=("$@")
  local outs=()
  for arch in $ARCHS; do
    swiftc -O -module-name "$module" -target "$arch-apple-macos$MIN_OS" \
      "${srcs[@]}" "${extra[@]}" -o "$OBJ/$name-$arch"
    outs+=("$OBJ/$name-$arch")
  done
  lipo -create "${outs[@]}" -output "$OBJ/$name"
}

echo "▸ Compiling app"
compile CleanFeed CleanFeed macos/App/CleanFeedApp.swift -- \
  -parse-as-library -framework SwiftUI -framework SafariServices

echo "▸ Compiling Safari extension"
compile CleanFeedExtension CleanFeedExtension macos/Extension/SafariWebExtensionHandler.swift -- \
  -parse-as-library -application-extension -framework SafariServices \
  -Xlinker -e -Xlinker _NSExtensionMain

echo "▸ Assembling bundle"
cp "$OBJ/CleanFeed" "$APP/Contents/MacOS/CleanFeed"
cp "$OBJ/CleanFeedExtension" "$APPEX/Contents/MacOS/CleanFeedExtension"
sed -e "s/__VERSION__/$VERSION/" -e "s/__BUILD__/$BUILD_NUMBER/" -e "s/__AUTHOR__/$AUTHOR/g" macos/App/Info.plist > "$APP/Contents/Info.plist"
sed -e "s/__VERSION__/$VERSION/" -e "s/__BUILD__/$BUILD_NUMBER/" -e "s/__AUTHOR__/$AUTHOR/g" macos/Extension/Info.plist > "$APPEX/Contents/Info.plist"
printf 'APPL????' > "$APP/Contents/PkgInfo"
rsync -a --exclude '.*' extension/ "$APPEX/Contents/Resources/"

python3 scripts/make-icons.py --iconset "$OBJ/AppIcon.iconset"
iconutil -c icns "$OBJ/AppIcon.iconset" -o "$APP/Contents/Resources/AppIcon.icns"

plutil -lint "$APP/Contents/Info.plist" "$APPEX/Contents/Info.plist" >/dev/null

echo "▸ Signing ($([ "$SIGN_ID" = "-" ] && echo "ad-hoc, for this Mac" || echo "$SIGN_ID"))"
OPTS=(--force --sign "$SIGN_ID" --entitlements macos/sandbox.entitlements)
[ "$SIGN_ID" != "-" ] && OPTS+=(--options runtime --timestamp)
codesign "${OPTS[@]}" "$APPEX"
codesign "${OPTS[@]}" "$APP"
codesign --verify --deep --strict "$APP"

mkdir -p dist
ditto -c -k --keepParent "$APP" "dist/Clean-Feed-$VERSION-mac.zip"
echo "✓ Built $APP (v$VERSION) → dist/Clean-Feed-$VERSION-mac.zip"
