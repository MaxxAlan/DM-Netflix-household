# Private mesh monitor acceptance

Scope: authorized private device connectivity; no public exit nodes, browser credential access, or changes to streaming-service verification.

- [x] Separate native messaging monitor and least-privilege extension.
- [x] Fixed local status command; bounded request framing.
- [x] Add per-user Windows/Linux installer and uninstaller scripts.
- [x] Harden status output limit, validate reported IP/endpoint and reject malformed responses.
- [x] Run 11 native unit tests and go vet on Linux (Go 1.23.2); build Linux amd64 and cross-build Windows amd64.
- [ ] Run native unit tests and executable on physical Windows device; clean checkout verification remains pending.
- [x] Linux installer smoke: 7/7 checks passed as unprivileged user in isolated temporary directories (Go 1.23.2). Native backend state was unknown, not connected.
- [x] Author Windows smoke test and case-sensitive extension ID validation.
- [ ] Execute Windows smoke test in disposable Windows profile (PowerShell unavailable in Linux environment).
- [x] Re-run 25 Linux/JavaScript regression checks against SHA-matched source; all passed, backend unknown.
- [x] Validate UI responses and add 8-second timeout; 7/7 Node.js unit tests pass with mocked native messaging.
- [x] Author isolated Chromium negative-path smoke test; Python syntax and CLI help verified.
- [x] Add strict native response assertions to Chromium smoke and verify 6/6 Python contract tests locally (mocked results, not a real browser).
- [ ] Execute browser smoke: container Chromium 144 did not load the unpacked extension (ERR_BLOCKED_BY_CLIENT); earlier launch attempts timed out. No browser integration PASS.
- [ ] Confirm stopped/login states with real Chrome and native backend.
- [x] Add opt-in private peer diagnostic CLI; 7/7 new Python unit tests passed locally against mocks and missing-client CLI returned BLOCKED (exit 2).
- [ ] Execute the diagnostic on two explicitly authorized physical devices; verify encrypted tunnel/application connectivity separately.
- [ ] Measure direct vs relayed private traffic, latency and throughput; report measured values only.
- [x] Add combined Linux regression runner; 31/31 checks and go vet passed with SHA-matched source, unprivileged account and writable Go cache.
- [x] Document private two-device acceptance procedure and evidence requirements (not executed).
- [x] Review initial native host request/response trust boundary; reject duplicate keys and trailing JSON, verify no peer metadata in aggregate response. 33/33 local regression checks and go vet passed.
- [x] Build unsigned Linux/Windows amd64 preview archives and verify SHA-256 and archive payload integrity. Linux native host ran; Windows cross-build only.
- [x] Add independent preview archive verifier and run 8/8 synthetic archive unit tests locally. No extraction or execution. Trusted digest required; no signature implied.
- [x] Integrate archive verifier into staging before publication and all Python unit tests into Linux regression; 41/41 local checks and Go vet passed. Both rebuilt Linux/Windows preview archives passed verification.
- [x] Distinguish reported peer health states, count offline peers, and conservatively exclude non-global-unicast addresses from reported direct path estimates. Local regression 45/45, go vet passed; backend unknown.
- [x] Expire popup status snapshots after 30 seconds, prevent overlapping reads, and discard responses after page closure. 13/13 JavaScript tests passed locally (4 new); no real browser test or live reconnect verified.
- [x] Add manual commit-bound release evidence gate and template; six synthetic Python unit tests executed successfully in Linux. No additional live acceptance claimed.
- [x] Reject duplicate JSON keys and oversized evidence reports (128 KiB cap); 9/9 release gate tests passed locally. Evidence authenticity still requires human review.
- [x] Re-run combined local regression against 22 SHA-matched inputs at 096055a; 65/65 checks and Go vet passed. See tests/regression-096055a.md. Backend unknown.
- [x] Add conservative Linux installer/uninstaller path preflight and exercise symlinked directories, symlinked binaries and shared-writable directories; full local regression 68/68, Go vet passed.
- [x] Author Windows path/registration preflight and add three negative smoke scenarios (relative path, non-directory target, conflicting registration). Static review only.
- [x] Harden preview verifier against ambiguous JSON and oversized metadata; 12/12 verifier unit tests passed on Linux. Full regression and rebuilt package verification not repeated in this change.
- [x] Re-run full Linux regression and rebuild both unsigned previews at cc7dc4e; 72/72 checks, Go vet and 2/2 archive verification passed. See tests/regression-cc7dc4e.md.
- [x] Add executable-header architecture sanity checks (ELF64/PE32+ x86-64); 15/15 verifier tests and verification of 2 existing preview archives passed locally. No runtime acceptance or full regression repeated.
- [x] Author combined Windows regression runner and runtime handoff checklist; static review only, execution pending.
- [x] Repeat combined Linux regression at 019cc8f (23 SHA-matched inputs); 75/75 checks and Go vet passed. Identify managed Chromium extension blocklist; browser gate remains BLOCKED. See tests/regression-019cc8f.md.
- [x] Verify same-environment preview reproducibility across two source paths at 26dabd8; both ZIP pairs byte-identical and all four checksums passed. See tests/reproducible-preview-26dabd8.md.
- [x] Exercise proposed detached Ed25519 manifest signing with synthetic payload and temporary keys (4/4 checks passed); document owner-controlled signing handoff. Official signing remains pending.
- [x] Exercise detached signing and independent verification on both existing actual unsigned preview archives using a disposable key; valid signature, both archives, and negative tampering checks passed. Official signing remains pending.
- [x] Add detached-signature verifier with independently pinned Ed25519 public-key fingerprint and exact two-archive manifest. 7/7 new tests passed on Linux; both existing archives verified with a disposable key and altered archive rejected. No official signing or full regression repeated.
- [x] Write external checksum manifest as canonical ASCII/LF bytes to avoid platform newline translation; full Linux regression 82/82, Go vet, both rebuilt archives and disposable-key signature verification passed. Windows runtime not exercised.
- [x] Require OpenSSL in both combined regression runners to prevent missing-tool signature test skips. Linux missing-OpenSSL negative check returned BLOCKED (exit 2); full Linux run passed all 82 counted checks without skips and Go vet. Windows prerequisite change not executed.
- [x] Route both combined regression runners through a strict Python test launcher. Six synthetic subprocess scenarios passed (empty, pass, skip, expected failure, failure, unexpected success). Full regression and Windows execution not repeated for this change.
- [x] Run full strict-launcher Linux regression at ca67068 against 26 SHA-matched inputs: 82/82 counted checks, no skips, Go vet passed. See tests/regression-ca67068.md.
- [ ] Execute updated Windows smoke and review reparse-point/ACL behavior on Windows; add signed release distribution; finish browser and live tunnel acceptance.

Current backend: separately installed Tailscale client, manually enrolled. Not a standalone VPN implementation.
