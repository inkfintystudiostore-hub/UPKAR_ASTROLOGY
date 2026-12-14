#!/usr/bin/env bash
set -euo pipefail

IMAGE="${ARYABHATT_IMAGE:-localhost/aryabhatt-installed:latest}"
DATA_DIR="${HOME}/.local/share/aryabhatt6-mdb"
APP_DIR="/wineprefix/drive_c/Program Files/Bhavishya Darshan/Aryabhatt6Demo"

if ! podman image exists "$IMAGE"; then
  echo "Error: Container image '$IMAGE' not found." >&2
  exit 1
fi

mkdir -p "$DATA_DIR"

# Seed persistent Mdb directory from the image on first run
if [ ! -f "$DATA_DIR/Birthdata.mdb" ]; then
  podman run --rm --entrypoint /bin/bash -v "${DATA_DIR}:/host_mdb:Z" "$IMAGE" \
    -c "cp -rn '${APP_DIR}/Mdb/'* /host_mdb/"
fi

# Allow local X11 connections for container user if xhost is installed
if command -v xhost >/dev/null 2>&1; then
  xhost +local: >/dev/null 2>&1 || true
fi

DISPLAY_VAL="${DISPLAY:-:0}"

exec podman run --rm \
  --name aryabhatt-gui \
  -e DISPLAY="$DISPLAY_VAL" \
  -e WINEPREFIX=/wineprefix \
  -e WINEARCH=win32 \
  -e WINEDEBUG=-all \
  -v /tmp/.X11-unix:/tmp/.X11-unix:ro \
  -v "${DATA_DIR}:${APP_DIR}/Mdb:Z" \
  -w "${APP_DIR}/Horoscope" \
  "$IMAGE" \
  wine Horoscope.exe
