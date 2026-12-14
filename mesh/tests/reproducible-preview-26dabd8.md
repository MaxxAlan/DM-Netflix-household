# Local preview reproducibility check

Baseline: 26dabd82c46affa7d7e5820110d8d9d6f69f1a92. Compared ten packaging inputs (packager, verifier, installation guide, three Go source/module/test files, four extension files) against the Git tree blob hashes. Two copies of the same source were built from separate directories as an unprivileged Linux user, with GOAMD64=v1 and the same local Go cache and toolchain.

Both invocations of package-preview.py completed successfully, including Go tests, Go vet, Linux and Windows amd64 cross-build and internal archive verification. Recursive diff of the two output directories returned zero. sha256sum -c passed for all four archives.

| Archive | SHA-256 (identical across both builds) |
|---|---|
| dm-private-mesh-linux-amd64.zip | 96586ad8828eab0b15db7df597f2b5085893bbff7c50f1aa417f8b6a1c5813e4 |
| dm-private-mesh-windows-amd64.zip | 75e4c8dfc8bb9ba5c76f671b1e59527e4b289a6e6451d28356d5b4713164ec34 |

This demonstrates same-environment reproducibility across source paths. It does not establish reproducibility across different toolchains, independently controlled builders, publisher authenticity, Windows runtime, browser integration, or live VPN acceptance. No archive was published or signed. No network routing was changed.
