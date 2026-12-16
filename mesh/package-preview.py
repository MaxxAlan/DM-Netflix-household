"""Build unsigned, isolated private mesh monitor preview archives (not a VPN installer)."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import subprocess
import tempfile
import zipfile

from verify_preview import verify

ROOT = Path(__file__).resolve().parent
EXT_FILES = ('manifest.json', 'popup.html', 'popup.js', 'status.mjs')
TARGETS = ('linux', 'windows')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def extension_files():
    files = {f'extension/{name}': (ROOT / 'extension' / name).read_bytes() for name in EXT_FILES}
    manifest = json.loads(files['extension/manifest.json'])
    if (manifest.get('name') != 'DM Private Mesh Monitor' or
            manifest.get('permissions') != ['nativeMessaging'] or
            set(manifest) != {'manifest_version', 'name', 'version', 'description', 'permissions', 'action'} or
            manifest.get('action') != {'default_popup': 'popup.html'} or manifest.get('manifest_version') != 3):
        raise ValueError('Unexpected extension manifest; refusing to package')
    return files


def archive(output, files):
    checksums = ''.join(f'{digest(data)}  {name}\n' for name, data in sorted(files.items())).encode()
    with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for name, data in sorted({**files, 'SHA256SUMS': checksums}.items()):
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            mode = 0o755 if name.startswith('bin/') else 0o644
            info.external_attr = (stat.S_IFREG | mode) << 16
            z.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(output) as z:
        if z.testzip() is not None or set(z.namelist()) != set(files) | {'SHA256SUMS'}:
            raise ValueError('Archive integrity failure')
        for name, data in files.items():
            if digest(z.read(name)) != digest(data):
                raise ValueError(f'Archive data mismatch: {name}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path, help='New output directory (must not exist)')
    args = parser.parse_args()
    output = args.out.resolve()
    files = extension_files()
    env = dict(os.environ, GOTOOLCHAIN='local', CGO_ENABLED='0', GOFLAGS='')
    subprocess.run(['go', 'test', './...'], cwd=ROOT / 'host', env=env, check=True)
    subprocess.run(['go', 'vet', './...'], cwd=ROOT / 'host', env=env, check=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        raise SystemExit('Output already exists; choose a new directory')
    with tempfile.TemporaryDirectory(prefix='.dm-preview-', dir=output.parent) as temp:
        stage = Path(temp) / 'release'
        stage.mkdir()
        for target in TARGETS:
            exe = 'dm-private-mesh-host.exe' if target == 'windows' else 'dm-private-mesh-host'
            binary = Path(temp) / exe
            subprocess.run(['go', 'build', '-trimpath', '-buildvcs=false', '-o', str(binary), '.'],
                           cwd=ROOT / 'host', env=dict(env, GOOS=target, GOARCH='amd64'), check=True)
            metadata = {'kind': 'unsigned preview', 'target': target, 'architecture': 'amd64',
                        'backend': 'separately installed Tailscale', 'vpn_tunnel_verified': False}
            package = {**files, f'bin/{exe}': binary.read_bytes(),
                       'preview.json': (json.dumps(metadata, indent=2) + '\n').encode(),
                       'INSTALL.md': (ROOT / 'preview-install.md').read_bytes()}
            candidate = stage / f'dm-private-mesh-{target}-amd64.zip'
            archive(candidate, package)
            verify(candidate, digest(candidate.read_bytes()), target)
        sums = ''.join(f'{digest(p.read_bytes())}  {p.name}\n' for p in sorted(stage.glob('*.zip')))
        # Canonical LF bytes on every build platform, including Windows.
        (stage / 'SHA256SUMS').write_bytes(sums.encode('ascii'))
        # Refuse an existing destination; no replacement of published builds.
        stage.rename(output)
    print(sums, end='')
    print('Unsigned monitor preview only; Windows runtime, browser and VPN tunnel not verified.')


if __name__ == '__main__':
    main()
