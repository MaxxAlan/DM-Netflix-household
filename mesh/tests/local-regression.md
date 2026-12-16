# Local regression evidence — 2026-12-14

Source baseline: commit 11617198a733e348ceae83ab420153f2a185cc24. Ten tested source and test files were individually compared with their Git blob SHA on this branch. The new combined runner was executed before commit; its blob SHA is e4b044f5a238e19ed1c265e787cb675369be993d.

Environment: Linux amd64, Go 1.23.2, Node.js 22.16.0, Python 3.13.5. Executed as an unprivileged account.

| Group | Observed |
|---|---|
| Go unit tests | 11/11 PASS |
| Go vet | PASS |
| Node contract tests | 7/7 PASS |
| Python contract tests | 6/6 PASS |
| Linux installer smoke | 7/7 PASS |
| Total counted checks | 31/31 PASS |

First attempt in the preceding work encountered an unwritable Go cache; the rerun used a writable user-owned cache. The installer native host reported backend state unknown. The aggregate command exited zero. No Windows execution, browser acceptance or working VPN tunnel was established. The smoke installer internally reruns Go tests; these are not counted twice.
