# Preview signing handoff

Status: development-only signing experiment passed; official signing remains BLOCKED pending an approved publisher key and independent trust distribution.

The monitor is read-only and separate from the original extension. This procedure authenticates distribution bytes only. It does not provide a VPN tunnel, change routing, or grant third-party service access.

## Proposed procedure for owner review

1. Build the two monitor previews from the exact reviewed commit. Retain the SHA-256 manifest and the build evidence.
2. Independently review the manifest: exactly the two expected archive names, one digest per name, no extra paths. Verify each archive with the existing preview verifier against its expected digest.
3. Use an owner-approved Ed25519 private key on a trusted signing machine. Never upload the private key to GitHub, the preview archive, a chat, or a test log. Obtain the corresponding public key through an independently trusted channel and confirm its SHA-256 fingerprint of the DER public-key encoding.
4. Sign the unchanged external manifest bytes, using OpenSSL 3.5.5 (the local test version):

```sh
openssl pkeyutl -sign -rawin -inkey /trusted/private-key.pem -in SHA256SUMS -out SHA256SUMS.sig
```

5. On the independent verification machine, first compare the public key fingerprint with the owner-approved fingerprint. Then verify the detached signature:

```sh
openssl pkey -pubin -in trusted-publisher.pub.pem -outform DER | openssl dgst -sha256
openssl pkeyutl -verify -rawin -pubin -inkey trusted-publisher.pub.pem -in SHA256SUMS -sigfile SHA256SUMS.sig
```

6. Stop if verification fails. After verification, check the two expected archive names and digests from the signed manifest. Use `verify_preview.py` with the matching target and trusted digest for each archive. Do not execute or extract unverified archives. A key supplied only alongside the download is not independent trust.
7. Record the exact candidate commit, key fingerprint, verification result, and archive hashes. The publisher must separately approve the distribution. A detached archive-manifest signature is not Windows Authenticode, extension store signing, or runtime acceptance.

## Local experiment, 2026-12-14

OpenSSL 3.5.5 on Linux. Executed as unprivileged user with two temporary Ed25519 keypairs and one synthetic payload named preview.zip (not an actual preview archive).

| Check | Observed |
|---|---|
| Correct key and unchanged signed manifest | PASS |
| Altered manifest rejected by signature verification | PASS |
| Wrong public key rejected | PASS |
| Modified payload rejected by checksum comparison | PASS |

Temporary private keys and the entire test directory were deleted. No release keys were created, no actual archive was signed, and no files were published. This experiment validates the proposed primitive and negative paths only; official signing, trust distribution, Windows runtime, browser integration and private tunnel acceptance remain pending.

## Local archive integration experiment

On 2026-12-14, copied both actual unsigned archives and the external SHA256SUMS from the recorded 26dabd8 reproducibility experiment into an isolated temporary directory. As an unprivileged Linux user using OpenSSL 3.5.5, generated a disposable Ed25519 key, signed the checksum manifest, verified its signature, verified both archive checksums, and ran the existing preview verifier against each archive. All succeeded. A modified manifest failed signature verification and an altered Linux archive failed digest verification as expected. The temporary directory, test key, signature and altered copies were removed automatically when the experiment ended. Original archives were unchanged. No official key, signed release, publication, Windows runtime, browser or tunnel acceptance is claimed.

## Automated verification

Use `python3 verify_signed_preview.py /path/to/preview --public-key /path/to/trusted-public.pem --fingerprint TRUSTED_DER_SHA256` from mesh. Requires trusted OpenSSL on PATH and an independently approved fingerprint. Checks the signature, exact two-archive manifest and both archive layouts without extracting or executing them. Exit nonzero on failure. Seven new local tests passed (OpenSSL real, archive verifier mocked in unit tests). Separate integration using both existing archives and a disposable key succeeded; a modified archive was rejected. Temporary keys removed. Not official signing, Authenticode or runtime acceptance.

## Cross-platform checksum serialization
The packager now writes the external SHA256SUMS manifest as ASCII bytes, preserving canonical LF line endings regardless of the build platform. The strict signed verifier intentionally does not normalize signed bytes. A full Linux regression (82 counted checks, Go vet) passed after the change. Both rebuilt previews passed the verifier and the detached-signature integration using a disposable key; the manifest contained exactly two LF terminators and no CR bytes. The archive hashes were unchanged from the reproducibility report. Windows execution remains untested and official signing remains pending.
