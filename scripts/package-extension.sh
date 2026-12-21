#!/usr/bin/env bash
# Zips the plain extension for Chrome, Edge, Brave and Firefox.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/Clean-Feed-Chrome-Firefox.zip
(cd extension && zip -r -X ../dist/Clean-Feed-Chrome-Firefox.zip . -x '.*')
echo "Done: dist/Clean-Feed-Chrome-Firefox.zip"
