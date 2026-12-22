#!/bin/sh
# One command makes the case study's screens again:  sh tools/media/shots.sh
# The shared media kit (apcanario/toolkit media/, pinned below) reads media.toml and writes to
# portfolio/proposed/shots/ and media.lock. Needs what the tools need (npm ci, pip install -r requirements.txt,
# python3 tools/fetch_fonts.py --from npm once). TOOLKIT=<clone> uses a clone you have; else it is cloned into .media/.
set -eu
cd "$(dirname "$0")/../.."
PIN=cbdeb722b25adeb4714a1ddca8e0eab874ef2c88
if [ -z "${TOOLKIT:-}" ]; then
  TOOLKIT=.media/toolkit
  [ -d "$TOOLKIT" ] || git clone -q https://github.com/apcanario/toolkit "$TOOLKIT"
  git -C "$TOOLKIT" checkout -q "$PIN"
fi
npm run build
rm -rf .media/app && mkdir -p .media/app && cp -r dist/. .media/app/
cp tools/media/harness.js tools/media/coffee.png .media/app/
sed -i 's|</body>|<script type="module" src="./harness.js"></script></body>|' .media/app/index.html
grep -q harness.js .media/app/index.html
python3 "$TOOLKIT/media/shots.py" --config media.toml
python3 "$TOOLKIT/media/hashes.py" write --config media.toml
