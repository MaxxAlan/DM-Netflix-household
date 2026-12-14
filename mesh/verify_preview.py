"""Verify an unsigned private mesh monitor ZIP without extracting or executing it."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import stat
import zipfile

MAX_ARCHIVE = 32 * 1024 * 1024
MAX_TOTAL = 64 * 1024 * 1024
COMMON = {'extension/manifest.json', 'extension/popup.html', 'extension/popup.js',
          'extension/status.mjs', 'INSTALL.md', 'preview.json'}


def verify(path, expected, target):
    if target not in ('linux', 'windows') or not re.fullmatch(r'[0-9a-fA-F]{64}', expected):
        raise ValueError('Invalid target or trusted SHA-256')
    with Path(path).open('rb') as source:
        raw = source.read(MAX_ARCHIVE + 1)
    if len(raw) > MAX_ARCHIVE or hashlib.sha256(raw).hexdigest() != expected.lower():
        raise ValueError('Archive size or trusted SHA-256 mismatch')
    binary = 'bin/dm-private-mesh-host' + ('.exe' if target == 'windows' else '')
    payload = COMMON | {binary}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = z.infolist()
        if len(entries) != len(payload) + 1 or {e.filename for e in entries} != payload | {'SHA256SUMS'}:
            raise ValueError('Unexpected or duplicate archive members')
        if sum(e.file_size for e in entries) > MAX_TOTAL:
            raise ValueError('Uncompressed size exceeds limit')
        for e in entries:
            if e.is_dir() or stat.S_IFMT(e.external_attr >> 16) != stat.S_IFREG or e.flag_bits & 1:
                raise ValueError('Non-regular or encrypted archive member')
        checksums = ''.join(f'{hashlib.sha256(z.read(name)).hexdigest()}  {name}\n' for name in sorted(payload))
        if z.read('SHA256SUMS') != checksums.encode('ascii'):
            raise ValueError('Internal checksum mismatch')
        manifest = json.loads(z.read('extension/manifest.json'))
        if (set(manifest) != {'manifest_version', 'name', 'version', 'description', 'permissions', 'action'}
                or manifest.get('name') != 'DM Private Mesh Monitor'
                or manifest.get('manifest_version') != 3
                or manifest.get('permissions') != ['nativeMessaging']
                or manifest.get('action') != {'default_popup': 'popup.html'}):
            raise ValueError('Unexpected extension permissions or manifest')
        metadata = json.loads(z.read('preview.json'))
        if metadata != {'kind': 'unsigned preview', 'target': target, 'architecture': 'amd64',
                        'backend': 'separately installed Tailscale', 'vpn_tunnel_verified': False} or metadata.get('vpn_tunnel_verified') is not False:
            raise ValueError('Unexpected preview metadata')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--sha256', required=True, help='Trusted digest obtained independently')
    parser.add_argument('--target', choices=['linux', 'windows'], required=True)
    args = parser.parse_args()
    try:
        verify(args.archive, args.sha256, args.target)
    except (ValueError, OSError, zipfile.BadZipFile, RuntimeError, TypeError) as exc:
        parser.exit(1, f'FAIL: {exc}\n')
    print('PASS: archive integrity and expected layout. Not a signature or runtime acceptance.')


if __name__ == '__main__':
    main()
