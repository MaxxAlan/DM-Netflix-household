#!/usr/bin/env bash
# Run as a regular user; isolates all installation paths in a temp directory.
set -euo pipefail
if [[ $(id -u) == 0 ]]; then echo 'Run as a regular user.' >&2; exit 1; fi
src="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
export XDG_DATA_HOME="$tmp/data with spaces"
export XDG_CONFIG_HOME="$tmp/config with spaces"
id1=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
id2=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
manifest="$XDG_CONFIG_HOME/google-chrome/NativeMessagingHosts/com.dm.private_mesh.json"
exe="$XDG_DATA_HOME/dm-private-mesh/dm-private-mesh-host"
if bash "$src/install-linux.sh" invalid; then echo 'Invalid ID accepted' >&2; exit 1; fi
[[ ! -e "$manifest" && ! -e "$exe" ]]
echo 'PASS invalid ID rejected'
if XDG_DATA_HOME=relative bash "$src/install-linux.sh" "$id1"; then echo 'Relative path accepted' >&2; exit 1; fi
echo 'PASS relative path rejected'
bash "$src/install-linux.sh" "$id1"
check_manifest() {
  python3 - "$manifest" "$exe" "$1" <<'PY'
import json, os, stat, sys
manifest, exe, ext = sys.argv[1:]
with open(manifest, encoding='utf-8') as f:
    m = json.load(f)
assert m['name'] == 'com.dm.private_mesh'
assert m['type'] == 'stdio'
assert m['path'] == exe and os.path.isabs(exe)
assert m['allowed_origins'] == ['chrome-extension://' + ext + '/']
assert stat.S_IMODE(os.stat(exe).st_mode) == 0o700
assert stat.S_IMODE(os.stat(manifest).st_mode) == 0o600
PY
}
check_manifest "$id1"
echo 'PASS first install and manifest permissions'
bash "$src/install-linux.sh" "$id2"
check_manifest "$id2"
echo 'PASS reinstall replaces authorized origin'
python3 - "$exe" <<'PY'
import json, struct, subprocess, sys
payload = b'{"op":"status"}'
result = subprocess.run([sys.argv[1]], input=struct.pack('=I', len(payload))+payload, capture_output=True, check=True, timeout=12)
assert len(result.stdout) >= 4
size, = struct.unpack('=I', result.stdout[:4])
assert size == len(result.stdout)-4
response = json.loads(result.stdout[4:])
assert isinstance(response['ok'], bool) and isinstance(response['state'], str)
if not response['ok']:
    assert response['state'] == 'unknown' and response['error']
print('PASS installed native host protocol; backend state:', response['state'])
PY
mkdir -p "$XDG_DATA_HOME/dm-private-mesh"
touch "$XDG_DATA_HOME/dm-private-mesh/keep-me"
bash "$src/uninstall-linux.sh"
[[ ! -e "$manifest" && ! -e "$exe" && -f "$XDG_DATA_HOME/dm-private-mesh/keep-me" ]]
echo 'PASS uninstall preserves unrelated file'
bash "$src/uninstall-linux.sh"
echo 'PASS repeated uninstall'
