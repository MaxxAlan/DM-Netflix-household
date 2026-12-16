# Full local regression — 2026-12-14

Tested baseline: 096055a1ae2e9931b314c3c72ea540bdf2023898. All 22 local source and test inputs were compared against Git blob SHA values from that branch, including the current popup and status tests. Executed as an unprivileged Linux user with a writable Go cache.

Toolchain: Go 1.23.2 linux/amd64, Node 22.16.0, Python 3.13.5.

| Check | Observed |
|---|---|
| Go native unit tests | 15/15 PASS |
| JavaScript | 13/13 PASS |
| Python | 30/30 PASS |
| Linux installer smoke | 7/7 PASS |
| Go vet | PASS |
| Counted checks | 65/65 PASS |

Combined runner exited zero. The installed native host reported backend state unknown. Python peer diagnostics tests are mocks, not a live tunnel test. No fresh Windows runtime, browser, live VPN, throughput, or signed-distribution acceptance is claimed. These remain release blockers. The monitor remains separate and read-only, with no public traffic forwarding or streaming-service access-control changes.
