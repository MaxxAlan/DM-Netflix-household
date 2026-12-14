# DM Private Mesh — foundation 0.1

Separate, opt-in monitor for a private authorized Tailscale network. Does not modify the original extension, forward public web traffic, share credentials, configure exit nodes or bypass third-party access restrictions.

## Architecture
- Installed Tailscale client is the actual OS VPN data plane. Devices enroll manually in an authorized private network.
- Go native messaging host reads only the local client's status using a fixed command. No arbitrary arguments, shell, privilege elevation, or raw peer identities/IPs sent to the extension.
- Separate Chrome extension has no website permissions.
- Online does not guarantee reachability. Active direct counts are based on reported peer status; other paths remain unknown. No relay, latency or throughput claims.

## Per-user installer (Chrome)
Install Go 1.22+ and the official Tailscale client first. On Linux also install Python 3. Load the unpacked extension from mesh/extension, copy its ID from chrome://extensions, and close its popup before installing or updating the native host.

Windows PowerShell, from mesh: .\\install-windows.ps1 -ExtensionId YOUR_EXTENSION_ID
Linux, from mesh: bash install-linux.sh YOUR_EXTENSION_ID

Both scripts build and test the host before registration, with no elevation requested. They register only the supplied extension origin. Enrollment, VPN settings and access policies remain under the official client's control. To uninstall the monitor, run uninstall-windows.ps1 or bash uninstall-linux.sh; remove the separate extension manually. The VPN client is not removed. Windows execution policy may require running the script according to local policy.

## Manual development setup
1. Install the official Tailscale client and manually enroll your own authorized devices in a private network. Apply least-privilege access policies. Do not enable exit nodes or public forwarding.
2. With Go 1.22+ installed, in mesh/host run go test ./... and go build -o dm-private-mesh-host.exe . (Windows) or go build -o dm-private-mesh-host . (Linux). Keep the executable in a trusted directory.
3. Load mesh/extension as an unpacked extension and copy its extension ID.
4. Create a local native messaging manifest, with the exact ID and absolute executable path:

```json
{
  "name": "com.dm.private_mesh",
  "description": "DM private mesh status host",
  "path": "ABSOLUTE_EXECUTABLE_PATH",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://YOUR_EXTENSION_ID/"]
}
```

On Windows register the manifest path as the default value of HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.dm.private_mesh. On Linux save it under ~/.config/google-chrome/NativeMessagingHosts/com.dm.private_mesh.json. JSON-escape Windows paths. No wildcard origins.
5. Click refresh in the new extension. Disconnect with the official client and verify the display no longer reports Running.

## Linux installer smoke test
Run `bash tests/install-linux-smoke.sh` from mesh as a non-root user with Go and Python 3 available. It uses temporary XDG directories, checks manifest permissions, registration, framed native host response, reinstall and uninstall. It does not require a live VPN and does not verify a tunnel or Chrome itself.

## Windows installer smoke test
Run `./tests/install-windows-smoke.ps1` in PowerShell from mesh, in a disposable Windows user profile with Go installed. The script refuses an existing native host registration and uses temporary LOCALAPPDATA, but writes the actual current-user Chrome registry key during the test. Do not run alongside another installer. It checks malformed IDs, installation, registration, reinstall, native framing and uninstall. Windows execution remains unverified.

## Combined Windows regression (not yet executed)
In a disposable non-admin Windows profile with Go, Node.js, Python and trusted OpenSSL 3.x installed, run `powershell -NoProfile -File mesh/tests/windows-regression.ps1` from the repository root, respecting local execution policy. See `tests/runtime-handoff.md` for the remaining acceptance gates. This runner does not establish live VPN or browser acceptance.

## UI contract tests
From mesh, run `node --test tests/status.test.mjs` using Node.js 18+. Tests mock the native messaging transport, validate fail-closed status formatting and timeout. A Running backend is not proof of a working tunnel. Real Chrome acceptance is still required.

## Chromium integration smoke (Linux)
Use a disposable, non-root Linux environment without Tailscale installed, with Python Playwright and compatible Chromium. Build the host from mesh/host first (go build -o ../dm-private-mesh-host .). From mesh run:

```sh
timeout 120s python3 tests/chromium-smoke.py --extension extension --host dm-private-mesh-host --headless
```

The script uses a temporary Chromium profile and native messaging manifest; it checks that the unpacked extension loads, then verifies missing native host, absent VPN backend, and host removal. Browser sandbox remains enabled. If needed, use a compatible system Chromium with --chromium /path/to/chromium, or omit --headless on a desktop. Python syntax and CLI help verified; full browser test blocked in the container before extension load. This does not test a working VPN tunnel.

## Native response contract tests
From mesh, run `python3 -m unittest discover -s tests -p test_native_contract.py -v`. The six tests exercise the strict browser acceptance response validator using synthetic data. The browser smoke additionally requires an explicit Chrome API response before checking UI text; a timeout or permission error cannot count as successful native host registration. The browser integration itself remains unverified.

## Combined local regression (Linux)
From mesh, run `bash tests/regression-linux.sh` as a non-root user with Go 1.22+, Node.js 18+, Python 3, trusted OpenSSL 3.x on PATH and a writable Go build cache. If the default cache has ownership issues, set GOCACHE to an absolute directory owned by the current user rather than using sudo. The runner includes all Python test_*.py modules and fails on the first failing group and does not claim Windows, browser, or tunnel acceptance. See `tests/local-regression.md` for the recorded run and `tests/private-peer-acceptance.md` for remaining live-device acceptance.

## Unsigned preview packages
From the repository root, run `python3 mesh/package-preview.py --out /absolute/path/to/new-preview-directory` with Go and Python installed. Produces separate Windows/Linux amd64 ZIP archives, prebuilt read-only native host, isolated extension and internal/external SHA256SUMS. Follow INSTALL.md for manual registration. No Go installation needed to run the prebuilt host. Each staged archive must pass the independent verifier before the output directory is published. Build-generated hashes establish local consistency, not publisher identity. Checksums are not signatures. This is a development preview, not a release, and no VPN backend is bundled.

## Independent preview verification
From mesh, run `python3 verify_preview.py /path/to/preview.zip --sha256 TRUSTED_SHA256 --target linux` (or `windows`). Obtain the expected SHA-256 independently from a trusted source. The verifier does not extract or execute the archive; it checks the external digest, allowed ZIP members, file types, internal checksums and expected monitor manifest/metadata. Limits: 32 MiB archive, 64 MiB declared uncompressed size. Run tests from mesh using `python3 -m unittest discover -s tests -p test_verify_preview.py -v`. The fifteen tests use synthetic archives. The verifier also checks basic executable header format and architecture (ELF64 or PE32+ x86-64); this does not authenticate or prove the executable runs. JSON objects reject duplicate keys and are capped at 64 KiB each; checksum list capped at 8 KiB. Only stored and deflated ZIP entries are accepted. This is not code signing or runtime acceptance.

## Release evidence gate
Copy `tests/release-evidence.example.json` to a separate local report, set its commit to the exact candidate SHA, and record redacted evidence references only after performing each check. Run `python3 release_gate.py /path/to/report.json --commit FULL_CANDIDATE_SHA` from mesh. Exit 0 means all required checks are recorded PASS, 1 means a check is incomplete or failed, and 2 means the report is invalid. Human review of the actual evidence is required; the gate neither performs runtime tests nor verifies signatures. Six synthetic unit tests passed locally. This is a manual gate, not a deployment or merge automation.

## Acceptance
- [ ] Build and run tests on Windows and Linux.
- [ ] Verify two authorized physical devices using official diagnostics.
- [ ] Reconcile reported direct peer status with official diagnostics.
- [ ] Verify disconnected, unavailable service and missing native host states.
- [ ] Verify no public forwarding or credential access.
- [ ] Measure CPU, RAM, latency and throughput on actual hardware.

Not a standalone VPN implementation. No deployment or live peer test claimed.

References: https://tailscale.com/docs/reference/connection-types ; https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging

### Linux installer path safety
The installer and uninstaller preflight managed paths using Python 3. They reject symlinks, untrusted directory ownership, shared-writable directory components (except root-owned sticky ancestors), and unsafe existing managed files. Use ordinary user-owned, non-symlinked XDG paths. This conservative policy may reject legitimate custom layouts. It is a preflight, not a race-proof sandbox or a defense against a compromised local account. Linux installer smoke now covers ten checks. Windows and live VPN acceptance remain pending.

### Windows installer path safety (pending runtime validation)
The shared PowerShell preflight rejects relative/non-local paths, existing directory reparse points, unsafe managed file types and conflicting Chrome native host registrations. Use a trusted local user-owned directory with appropriate ACLs. The installer checks again before moving files and does not reset an existing matching registry key. The smoke script adds relative path, non-directory target and unrelated registration checks. This is a conservative preflight, not an ACL audit, a race-proof defense, or a completed Windows acceptance test. The scripts have not yet been executed on Windows.

## Proposed signed distribution handoff
See `tests/signing-handoff.md` for an owner-reviewed detached signature procedure and four local synthetic checks. No official signing key or signed preview has been published. The current packages remain unsigned.

The optional `verify_signed_preview.py` verifies a detached manifest signature against an independently trusted Ed25519 public-key fingerprint and validates both archives. Requires Python 3 and a trusted OpenSSL installation on PATH. See `tests/signing-handoff.md`. Current previews remain unsigned for official distribution.
