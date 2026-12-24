#!/bin/bash
# Builds the site and packs it into the app. Run it before each new app build.
set -euo pipefail
cd "$(dirname "$0")/.."

npm ci
npm run build

rm -rf ios/www
cp -R out ios/www
echo "Packed $(find ios/www -name index.html | wc -l | tr -d ' ') pages into ios/www."
