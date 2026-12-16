#!/usr/bin/env bash
# Install only the read-only Native Messaging monitor; never changes VPN routes.
set -euo pipefail
umask 077
if [[ $(id -u) == 0 ]]; then echo "Run as your regular desktop user, not root." >&2; exit 1; fi
if [[ $# != 1 || ! $1 =~ ^[a-p]{32}$ ]]; then
  echo "Usage: bash install-linux.sh CHROME_EXTENSION_ID" >&2; exit 2
fi
command -v go >/dev/null
command -v python3 >/dev/null
src="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
data="${XDG_DATA_HOME:-$HOME/.local/share}/dm-private-mesh"
config="${XDG_CONFIG_HOME:-$HOME/.config}/google-chrome/NativeMessagingHosts"
if [[ $data != /* || $config != /* ]]; then echo "Absolute paths required." >&2; exit 2; fi
python3 "$src/check_install_paths.py" "$data" "$config"
mkdir -p -- "$data" "$config"
python3 "$src/check_install_paths.py" "$data" "$config"
work="$(mktemp -d "$data/.install.XXXXXXXX")"
trap 'rm -rf -- "$work"' EXIT
(
  cd -- "$src/host"
  GOTOOLCHAIN=local go test ./...
  GOTOOLCHAIN=local go build -trimpath -o "$work/dm-private-mesh-host" .
)
python3 "$src/check_install_paths.py" "$data" "$config"
chmod 700 "$work/dm-private-mesh-host"
mv -f -- "$work/dm-private-mesh-host" "$data/dm-private-mesh-host"
python3 - "$1" "$data/dm-private-mesh-host" "$config/com.dm.private_mesh.json" <<'PY'
import json, os, sys, tempfile
ext, executable, destination = sys.argv[1:]
fd, tmp = tempfile.mkstemp(prefix=".dm-private-mesh-", dir=os.path.dirname(destination))
try:
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump({"name": "com.dm.private_mesh", "description": "Read-only private mesh monitor",
                   "path": executable, "type": "stdio",
                   "allowed_origins": ["chrome-extension://" + ext + "/"]}, f, indent=2)
        f.write("\n")
    os.replace(tmp, destination)
finally:
    if os.path.exists(tmp):
        os.unlink(tmp)
PY
printf 'Monitor installed. No VPN settings were changed.\n'
