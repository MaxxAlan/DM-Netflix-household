# Private mesh monitor acceptance

Scope: authorized private device connectivity; no public exit nodes, browser credential access, or changes to streaming-service verification.

- [x] Separate native messaging monitor and least-privilege extension.
- [x] Fixed local status command; bounded request framing.
- [x] Add per-user Windows/Linux installer and uninstaller scripts.
- [ ] Run native unit tests from clean checkout (Windows/Linux).
- [ ] Exercise installer, repeat install, uninstall, malformed extension ID on both OSes.
- [ ] Confirm absent backend/native host and stopped/login states.
- [ ] Validate two explicitly authorized physical devices with official client diagnostics.
- [ ] Measure direct vs relayed private traffic, latency and throughput; report measured values only.
- [ ] Review native host trust boundary and release packaging.

Current backend: separately installed Tailscale client, manually enrolled. Not a standalone VPN implementation.
