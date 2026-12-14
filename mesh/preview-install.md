# Unsigned private mesh monitor preview

This package contains a prebuilt native host and the separate read-only monitor extension, not a VPN engine or automatic VPN installer. Use only on authorized devices. Do not distribute it as a signed release.

Check the archive SHA-256 against a trusted independently supplied SHA-256 value before extracting. The internal SHA256SUMS file checks payload integrity but is not a signature. Extract to a trusted user-owned directory. Install and enroll the official Tailscale client separately. Do not enable public forwarding or exit nodes.

In Chrome, load the extracted extension directory as an unpacked extension and copy its ID. Create the native messaging manifest with name com.dm.private_mesh, type stdio, the absolute path to the extracted bin executable, and allowed_origins containing exactly chrome-extension://YOUR_EXTENSION_ID/. On Linux ensure the host executable has owner execute permission and store the manifest under ~/.config/google-chrome/NativeMessagingHosts/com.dm.private_mesh.json. On Windows register the manifest path as the default value of HKCU\Software\Google\Chrome\NativeMessagingHosts\com.dm.private_mesh. JSON-escape paths correctly. No elevation is required for monitor registration. Remove the manifest and registration to uninstall, then delete the extracted directory and remove the extension.

Browser and Windows runtime acceptance and two-device tunnel verification remain pending. Running backend status is not proof of an active tunnel. No streaming service integration or account verification changes are included.
