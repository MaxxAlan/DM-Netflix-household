# Local regression and Chromium environment review

Baseline: 019cc8f42f6a609755073b4e1f1f3ebd8a3e027a. Compared all 23 local source/test inputs with the Git tree blob hashes. Ran the combined Linux regression as an unprivileged user using a writable Go cache.

- Native Go tests: 15/15 PASS.
- JavaScript tests: 13/13 PASS.
- Python tests: 37/37 PASS.
- Linux installer smoke: 10/10 PASS.
- Go vet: PASS.
- Combined runner: exit 0; 75 counted checks passed.

Native backend state was unknown. No Windows, browser, signed distribution or live private tunnel acceptance is claimed.

## Chromium blocker

Local Chromium reports version 144.0.7559.96. Inspection of the existing managed policy identified ExtensionInstallBlocklist set to ["*"], with no forced extension installation entries. Earlier extension load failures are consistent with this restriction. Browser integration remains BLOCKED; no policy was modified and no attempt was made to circumvent it. A supported desktop browser in an approved test environment is required.
