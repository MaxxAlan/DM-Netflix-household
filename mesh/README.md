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

## UI contract tests
From mesh, run `node --test tests/status.test.mjs` using Node.js 18+. Tests mock the native messaging transport, validate fail-closed status formatting and timeout. A Running backend is not proof of a working tunnel. Real Chrome acceptance is still required.

## Acceptance
- [ ] Build and run tests on Windows and Linux.
- [ ] Verify two authorized physical devices using official diagnostics.
- [ ] Reconcile reported direct peer status with official diagnostics.
- [ ] Verify disconnected, unavailable service and missing native host states.
- [ ] Verify no public forwarding or credential access.
- [ ] Measure CPU, RAM, latency and throughput on actual hardware.

Not a standalone VPN implementation. No deployment or live peer test claimed.

References: https://tailscale.com/docs/reference/connection-types ; https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging
