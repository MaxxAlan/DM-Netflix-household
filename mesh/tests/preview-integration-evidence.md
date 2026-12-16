# Preview integration evidence — 2026-12-14

Baseline 77dd3e217914ae271f2d733b31b25de4cfdc0bb3. The local source inputs were checked against Git blob hashes. Updated package-preview.py blob: e11210fca0d2172b13b694d6fd3bb1faecaada27. Updated regression-linux.sh blob: 7dd1120ed0804dfa4c0af9208d3fb7df911c3d81.

Observed Linux regression as an unprivileged user: Go 13/13, JavaScript 7/7, Python 14/14, installer 7/7; total 41/41. Go vet passed. Backend state unknown. Both archives were rebuilt locally, checked against SHA256SUMS and verified with the independent verifier.

| Archive | SHA-256 |
|---|---|
| dm-private-mesh-linux-amd64.zip | 3b313ce138f71e91c130fc97e2ff227e7eada41e42d4ff5ab367f25f75c727e6 |
| dm-private-mesh-windows-amd64.zip | 0c4fdd8d46d37142ea982edcf292bb9f737f5deda8e3d8db431abf0f76d76430 |

These hashes document the local build outputs; they are not signatures and the archives have not been published. Windows runtime, actual browser integration and a live VPN tunnel are not verified. The backend is separately installed and the monitor remains read-only.
