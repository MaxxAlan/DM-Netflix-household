#!/usr/bin/env bash
# Local regression only; does not start a VPN, change routes, or run browser acceptance.
set -euo pipefail
if [[ $(id -u) == 0 ]]; then echo 'Run as a regular user.' >&2; exit 1; fi
for cmd in go node python3 openssl; do
  if ! command -v "$cmd" >/dev/null; then echo "BLOCKED: required tool missing: $cmd" >&2; exit 2; fi
done
src="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
export GOTOOLCHAIN=local
export PYTHONDONTWRITEBYTECODE=1
printf 'Toolchain:\n'; go version; node --version; python3 --version; openssl version
printf '\n== Native unit tests and vet ==\n'
(cd "$src/host"; go test -count=1 -v ./...; go vet ./...)
printf '\n== JavaScript contracts ==\n'
node --test "$src/tests/status.test.mjs"
printf '\n== Python contracts ==\n'
(cd "$src"; python3 -m unittest discover -s tests -p 'test_*.py' -v)
printf '\n== Linux installer smoke ==\n'
bash "$src/tests/install-linux-smoke.sh"
printf '\nPASS local regression. Windows runtime, real browser and live VPN tunnel NOT TESTED.\n'
