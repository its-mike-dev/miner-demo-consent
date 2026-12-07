#!/usr/bin/env bash
set -euo pipefail
url="${1:-}"
if [[ ! "$url" =~ ^https://[a-zA-Z0-9.-]+(/[a-zA-Z0-9._~/?#=&%-]*)?$ ]]; then
  echo 'Usage: bash scripts/install-desktop.sh https://your-project.pages.dev' >&2
  exit 1
fi
project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$HOME/.local/share/applications" "$HOME/.local/share/icons"
rsvg-convert -w 256 -h 256 "$project_dir/public/icon.svg" -o "$HOME/.local/share/icons/miner-demo.png"
desktop_file="$HOME/.local/share/applications/miner-demo.desktop"
cat > "$desktop_file" <<EOF
[Desktop Entry]
Type=Application
Name=Miner Demo
Exec=xdg-open $url
Icon=$HOME/.local/share/icons/miner-demo.png
Terminal=false
Categories=Network;
EOF
desktop_dir="$(xdg-user-dir DESKTOP 2>/dev/null || true)"
desktop_dir="${desktop_dir:-$HOME/Desktop}"
mkdir -p "$desktop_dir"
cp "$desktop_file" "$desktop_dir/miner-demo.desktop"
chmod +x "$desktop_file" "$desktop_dir/miner-demo.desktop"
gio set "$desktop_dir/miner-demo.desktop" metadata::trusted true || true
echo "Created $desktop_dir/miner-demo.desktop"
