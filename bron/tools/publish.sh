#!/bin/bash
# bouwt en publiceert naar kmhkasper-boop/tienen (GitHub Pages, main/root)
set -e
cd /workspace/tienen
node tools/build.js
find pages -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r public/. pages/
mkdir -p pages/bron
cp -r site tools tests README.md package.json pages/bron/
rm -rf pages/bron/site/vendor
cp README.md pages/README.md
cd pages && git add -A && git commit -qm "${1:-Tienen update}" && git push -q origin main
