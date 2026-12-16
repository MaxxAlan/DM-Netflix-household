# Full strict-runner regression

Baseline: ca67068870d9352a652c48dc9b4f68778937ddf2. Compared 26 local source and test inputs with Git blob hashes. Ran tests/regression-linux.sh as an unprivileged Linux user using a writable Go cache.

Toolchain: Go 1.23.2 linux/amd64, Node 22.16.0, Python 3.13.5, OpenSSL 3.5.5.

| Group | Observed |
|---|---|
| Native Go tests | 15/15 PASS |
| JavaScript | 13/13 PASS |
| Python strict runner | 44/44 PASS |
| Linux installer smoke | 10/10 PASS |
| Go vet | PASS |
| Total counted regression checks | 82/82 PASS |

Combined runner exit code: 0. No Python skips or expected failures were reported; the strict launcher completed successfully. Node reported zero skips. Native backend remained unknown. No new build, Windows runtime, browser integration, official signing, or live tunnel acceptance is claimed. The monitor remains read-only and isolated from the original extension.
