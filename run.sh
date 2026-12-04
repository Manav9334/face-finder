#!/bin/sh
# Linux / macOS / Raspberry Pi. The first run needs internet once to install two packages.
set -e
cd "$(dirname "$0")"
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -c "import cv2, numpy" 2>/dev/null || .venv/bin/python -m pip install -r requirements.txt
exec .venv/bin/python app.py "$@"
