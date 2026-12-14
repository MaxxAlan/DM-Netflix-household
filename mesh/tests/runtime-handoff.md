# Runtime acceptance handoff

The monitor is read-only. This checklist does not implement a standalone VPN or modify any streaming-service access controls.

| Gate | Available evidence | Remaining action |
|---|---|---|
| Linux regression | 75 checks passed together at 019cc8f | Repeat full regression on the exact candidate |
| Windows runtime | Cross-build only; installer and combined runner authored | Execute the Windows runner in a disposable, non-admin Windows profile |
| Chrome integration | Container managed ExtensionInstallBlocklist wildcard and prior extension-loading failures | Test with a supported desktop Chrome in an approved environment allowing the isolated monitor |
| Installer trust | Linux path tests; Windows preflight authored | Review Windows ownership/ACLs and reparse points on actual Windows |
| Private peer reachability | Mocked diagnostics | Two consenting, authorized private devices using the separately installed official client |
| Performance and reconnect | No observed live values | Record actual measurements and recovery, without public forwarding |
| Distribution signing | SHA-256 integrity only | Owner-approved signing identity and independent verification |

## Windows local regression

Use a disposable Windows profile without an existing monitor registration. Install Go 1.22+, Node.js 18+, Python 3 and trusted OpenSSL 3.x on PATH. The combined runner requires OpenSSL so signature tests cannot silently skip because the executable is absent. Run from the repository root:

    powershell -NoProfile -File mesh/tests/windows-regression.ps1

Keep local execution policy intact. The runner invokes native unit tests, vet, JavaScript and Python tests, and the existing Windows installer smoke. It does not change VPN routes or perform browser/tunnel acceptance. It has not been executed in the Linux development environment.

Record the exact candidate commit, the command exit status, and redacted logs. Do not record PASS based solely on the runner being authored.

## Final review

Use the existing private-peer-acceptance.md and release-evidence.example.json. Do not publish a signed-release claim until a signing identity and independently verified signature exist. Do not merge or release on the basis of mock results alone. Human review is required for all recorded evidence.
