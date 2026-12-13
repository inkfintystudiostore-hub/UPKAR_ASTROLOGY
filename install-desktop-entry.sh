#!/usr/bin/env bash
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
DESKTOP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$DESKTOP_DIR"

cat > "$DESKTOP_DIR/upkar-jyotish.desktop" <<EOF
[Desktop Entry]
Name=Upkar Jyotish
Comment=Vedic Astrology Suite for Linux (Jagannatha Hora inspired)
Exec=/usr/bin/env bash -c 'cd "$APP_DIR" && (sleep 1.5 && xdg-open http://localhost:1420 >/dev/null 2>&1 &) && ./run-linux.sh'
Icon=$APP_DIR/public/icon.svg
Terminal=false
Type=Application
Categories=Education;Science;Utility;
Keywords=astrology;jyotish;vedic;kundli;horoscope;jhora;
EOF

chmod +x "$DESKTOP_DIR/upkar-jyotish.desktop"
echo "Installed Linux desktop launcher: $DESKTOP_DIR/upkar-jyotish.desktop"
