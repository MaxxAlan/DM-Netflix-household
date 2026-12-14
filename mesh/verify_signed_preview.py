"""Verify detached signatures of the isolated monitor's preview checksums."""
import argparse
import hashlib
import re
import subprocess
import tempfile
from pathlib import Path
import zipfile

from verify_preview import verify

TARGETS = ('linux', 'windows')
ED25519_PREFIX = bytes.fromhex('302a300506032b6570032100')


def bounded_read(path, limit):
    with Path(path).open('rb') as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Input exceeds size limit')
    return data


def parse_sums(data):
    # Exactly the two packager-produced lines; no paths, duplicates or extra files.
    pattern = b''.join(rb'([0-9a-f]{64})  dm-private-mesh-' + target.encode() + rb'-amd64\.zip\n'
                       for target in TARGETS)
    match = re.fullmatch(pattern, data)
    if match is None:
        raise ValueError('Unexpected signed checksum manifest')
    return dict(zip(TARGETS, (value.decode('ascii') for value in match.groups())))


def openssl(*args):
    result = subprocess.run(['openssl', *map(str, args)], capture_output=True, timeout=10)
    if result.returncode:
        raise ValueError('OpenSSL rejected signature or public key')
    return result.stdout


def verify_signed(directory, public_key, fingerprint):
    if not re.fullmatch(r'[0-9a-fA-F]{64}', fingerprint):
        raise ValueError('Expected independently trusted public-key SHA-256')
    directory = Path(directory)
    sums = bounded_read(directory / 'SHA256SUMS', 8192)
    signature = bounded_read(directory / 'SHA256SUMS.sig', 64)
    if len(signature) != 64:
        raise ValueError('Expected Ed25519 signature')
    pem = bounded_read(public_key, 8192)
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        key = root / 'key.pem'
        key.write_bytes(pem)
        der = openssl('pkey', '-pubin', '-in', key, '-outform', 'DER')
        if len(der) != 44 or not der.startswith(ED25519_PREFIX):
            raise ValueError('Expected Ed25519 public key')
        if hashlib.sha256(der).hexdigest() != fingerprint.lower():
            raise ValueError('Publisher fingerprint mismatch')
        key.write_bytes(der)
        manifest = root / 'sums'
        manifest.write_bytes(sums)
        sig = root / 'signature'
        sig.write_bytes(signature)
        openssl('pkeyutl', '-verify', '-rawin', '-pubin', '-keyform', 'DER',
                '-inkey', key, '-in', manifest, '-sigfile', sig)
    for target, digest in parse_sums(sums).items():
        verify(directory / f'dm-private-mesh-{target}-amd64.zip', digest, target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--public-key', required=True, type=Path)
    parser.add_argument('--fingerprint', required=True, help='Independently trusted DER public-key SHA-256')
    args = parser.parse_args()
    try:
        verify_signed(args.directory, args.public_key, args.fingerprint)
    except (OSError, ValueError, RuntimeError, TypeError, RecursionError,
            subprocess.SubprocessError, zipfile.BadZipFile) as exc:
        parser.exit(1, f'FAIL: {exc}\n')
    print('PASS: pinned signature and both preview archives. Not runtime acceptance or Authenticode.')


if __name__ == '__main__':
    main()
