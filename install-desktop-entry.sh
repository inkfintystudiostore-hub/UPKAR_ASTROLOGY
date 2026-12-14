#!/usr/bin/env bash
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
DESKTOP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$DESKTOP_DIR"

TAURI_BIN="$APP_DIR/src-tauri/target/release/upkar-jyotish-tauri"
if [ -x "$TAURI_BIN" ]; then
  EXEC_CMD="\"$TAURI_BIN\""
  ICON_PATH="$APP_DIR/src-tauri/icons/128x128.png"
else
  EXEC_CMD="/usr/bin/env bash -c 'cd \"$APP_DIR\" && (sleep 1.5 && xdg-open http://localhost:1420 >/dev/null 2>&1 &) && ./run-linux.sh'"
  ICON_PATH="$APP_DIR/public/icon.svg"
fi

cat > "$DESKTOP_DIR/upkar-jyotish.desktop" <<EOF
[Desktop Entry]
Name=Upkar Jyotish
Comment=Vedic Astrology Suite for Linux (Jagannatha Hora inspired)
Exec=$EXEC_CMD
Icon=$ICON_PATH
Terminal=false
Type=Application
Categories=Education;Science;Utility;
Keywords=astrology;jyotish;vedic;kundli;horoscope;jhora;
EOF

chmod +x "$DESKTOP_DIR/upkar-jyotish.desktop"
echo "Installed Linux desktop launcher: $DESKTOP_DIR/upkar-jyotish.desktop"
