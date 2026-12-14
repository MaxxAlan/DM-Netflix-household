# Local regression and preview rebuild

Baseline: cc7dc4ed410fa456c20dfd558ed922348ceebf55. The 23 local source/test inputs were compared with Git blob hashes on the branch. Linux execution used an unprivileged user and a writable Go cache.

Toolchain: Go 1.23.2 linux/amd64, Node 22.16.0, Python 3.13.5.

| Check | Observed |
|---|---|
| Go native unit tests | 15/15 PASS |
| JavaScript | 13/13 PASS |
| Python | 34/34 PASS |
| Linux installer smoke | 10/10 PASS |
| Go vet | PASS |
| Counted checks | 72/72 PASS |
| Linux and Windows amd64 preview builds | PASS |
| ZIP verification | 2/2 PASS |

The combined regression runner exited zero. The installed native host reported backend state unknown. Both rebuilt archives passed the updated verifier and sha256sum -c.

| Local unsigned archive | SHA-256 |
|---|---|
| dm-private-mesh-linux-amd64.zip | 96586ad8828eab0b15db7df597f2b5085893bbff7c50f1aa417f8b6a1c5813e4 |
| dm-private-mesh-windows-amd64.zip | 75e4c8dfc8bb9ba5c76f671b1e59527e4b289a6e6451d28356d5b4713164ec34 |

These hashes establish consistency of the local build, not publisher identity. Windows scripts were not executed. Browser integration, signed distribution, and actual private tunnel acceptance remain incomplete. The monitor does not implement a standalone VPN or public traffic forwarding. No archives were published.
