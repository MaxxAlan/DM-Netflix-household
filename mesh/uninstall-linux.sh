#!/usr/bin/env bash
set -euo pipefail
if [[ $(id -u) == 0 ]]; then echo "Run as your regular desktop user." >&2; exit 1; fi
src="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
data="${XDG_DATA_HOME:-$HOME/.local/share}/dm-private-mesh"
config="${XDG_CONFIG_HOME:-$HOME/.config}/google-chrome/NativeMessagingHosts"
if [[ $data != /* || $config != /* ]]; then exit 2; fi
python3 "$src/check_install_paths.py" "$data" "$config"
rm -f -- "$config/com.dm.private_mesh.json" "$data/dm-private-mesh-host"
rmdir -- "$data" 2>/dev/null || true
printf 'Monitor removed. VPN client and settings unchanged.\n'
