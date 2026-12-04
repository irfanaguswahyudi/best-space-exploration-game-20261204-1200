#!/bin/bash
# Take the 4 staged screenshots with headless Chrome, convert to JPEG.
# Usage: ./take-shots.sh [port]  (server must already run on that port, or
# set SERVE=1 to start one here)
set -u
PKG="$(cd "$(dirname "$0")" && pwd)"
PORT="${1:-8080}"
CHROME="$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT="$PKG/screenshots"
mkdir -p "$OUT"
python3 - "$PKG" "$PORT" <<'PY'
import json, subprocess, sys, os
from PIL import Image
pkg, port = sys.argv[1], sys.argv[2]
shots = json.load(open(os.path.join(pkg, 'shots.json')))
chrome = os.path.expanduser('~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome')
for s in shots:
    png = f"/tmp/shot-{s['name']}.png"
    url = f"http://localhost:{port}/game/index.html{s['query']}"
    r = subprocess.run([chrome, '--headless=new', '--disable-gpu', '--no-sandbox',
        '--hide-scrollbars', '--window-size=1280,800', '--force-device-scale-factor=1',
        f'--screenshot={png}', '--virtual-time-budget=8000',
        '--enable-logging=stderr', '--v=0', url],
        capture_output=True, text=True, timeout=120)
    console = [l for l in (r.stderr or '').splitlines() if 'CONSOLE' in l]
    if console:
        print(f"CONSOLE {s['name']}:")
        for l in console[:10]:
            print('  ', l[:300])
    if not os.path.exists(png):
        print(f"FAIL no png for {s['name']}")
        print(r.stderr[-2000:])
        sys.exit(1)
    im = Image.open(png).convert('RGB')
    print(f"{s['name']}: captured {im.size}")
    jpg = os.path.join(pkg, 'screenshots', s['name'])
    im.save(jpg, 'JPEG', quality=88, optimize=True)
    print(f"  -> {jpg} {os.path.getsize(jpg)} bytes")
print('done')
PY
