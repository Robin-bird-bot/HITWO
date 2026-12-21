#!/bin/bash
# Runs one scenario in WebKitGTK at iPhone size (852 x 393, 3x) and prints the web process's memory.
# Usage: ./go.sh scenario.json        (KEEP=1 keeps the saved data from the run before; TRACE=1 logs memory each second)
cd "$(dirname "$0")" && { [ -n "$KEEP" ] || rm -rf data cache; }
GDK_SCALE=3 LIBGL_ALWAYS_SOFTWARE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 timeout ${T:-500} \
  xvfb-run -a -s "-screen 0 2700x1300x24" /usr/bin/python3.12 run.py "$@" 2>&1 | grep -E "^\[ *[0-9]"
