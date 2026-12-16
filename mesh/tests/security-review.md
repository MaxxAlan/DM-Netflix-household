# Native host boundary review — 2026-12-14

Baseline: 1a233956bfb2f175701ed08402965a4d9916ff28.

The monitor accepts only the single status operation. The previous JSON map decoder collapsed duplicate keys; it now validates the exact token sequence and requires EOF. The new tests exercise duplicate keys, extra fields, trailing values, invalid types, case mismatches and malformed JSON. A separate test checks the exact response field set and absence of sample peer metadata.

Observed local Linux regression: Go 13/13, JavaScript 7/7, Python 6/6, installer 7/7; total 33/33. Go vet passed. Backend state unknown. Tested source blob hashes: main.go efc3297f32da17d80bb831f3a53461df1acde3e5; main_test.go 147eb4f7c198bdbf064b1d55aa3c07d071323c68.

Residual risks: the browser enforces the native host allowlist; the host itself is a local program, not an authentication service. A compromised OS account or client is outside this boundary. Aggregate counts are backend reports, not proof of reachability. Installer paths and executable trust, distribution signing and runtime platform acceptance remain pending. No standalone VPN, public forwarding or credential sharing is implemented.
