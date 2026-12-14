# DM Private Mesh — foundation 0.1

Separate, opt-in monitor for a private authorized Tailscale network. Does not modify the original extension, forward public web traffic, share credentials, configure exit nodes or bypass third-party access restrictions.

## Architecture
- Installed Tailscale client is the actual OS VPN data plane. Devices enroll manually in an authorized private network.
- Go native messaging host reads only the local client's status using a fixed command. No arbitrary arguments, shell, privilege elevation, or raw peer identities/IPs sent to the extension.
- Separate Chrome extension has no website permissions.
- Online does not guarantee reachability. Active direct counts are based on reported peer status; other paths remain unknown. No relay, latency or throughput claims.

## Development setup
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

## Acceptance
- [ ] Build and run tests on Windows and Linux.
- [ ] Verify two authorized physical devices using official diagnostics.
- [ ] Reconcile reported direct peer status with official diagnostics.
- [ ] Verify disconnected, unavailable service and missing native host states.
- [ ] Verify no public forwarding or credential access.
- [ ] Measure CPU, RAM, latency and throughput on actual hardware.

Not a standalone VPN implementation. No deployment or live peer test claimed.

References: https://tailscale.com/docs/reference/connection-types ; https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging
