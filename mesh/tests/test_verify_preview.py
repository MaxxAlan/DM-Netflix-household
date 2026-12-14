import hashlib
import json
from pathlib import Path
import stat
import tempfile
import unittest
import warnings
import zipfile
from verify_preview import MAX_JSON, verify


def elf_header():
    data = bytearray(64)
    data[:7] = b'\x7fELF\x02\x01\x01'
    data[16:20] = b'\x02\x00\x3e\x00'
    return bytes(data)


def pe_header():
    data = bytearray(128)
    data[:2] = b'MZ'
    data[60:64] = (64).to_bytes(4, 'little')
    data[64:70] = b'PE\x00\x00\x64\x86'
    data[88:90] = b'\x0b\x02'
    return bytes(data)


class VerifyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / 'preview.zip'
        self.files = {name: b'sample' for name in ('extension/popup.html', 'extension/popup.js', 'extension/status.mjs', 'INSTALL.md', 'bin/dm-private-mesh-host')}
        self.files['bin/dm-private-mesh-host'] = elf_header()
        self.files['extension/manifest.json'] = json.dumps({'manifest_version': 3, 'name': 'DM Private Mesh Monitor', 'version': '0.1.0', 'description': 'preview', 'permissions': ['nativeMessaging'], 'action': {'default_popup': 'popup.html'}}).encode()
        self.files['preview.json'] = json.dumps({'kind': 'unsigned preview', 'target': 'linux', 'architecture': 'amd64', 'backend': 'separately installed Tailscale', 'vpn_tunnel_verified': False}).encode()

    def archive(self, wrong_sum=False, duplicate=False, symlink=False):
        sums = ''.join(f'{hashlib.sha256(v).hexdigest()}  {k}\n' for k, v in sorted(self.files.items())).encode()
        with zipfile.ZipFile(self.path, 'w') as z:
            for name, data in [*self.files.items(), ('SHA256SUMS', b'wrong' if wrong_sum else sums)]:
                info = zipfile.ZipInfo(name)
                info.create_system = 3
                info.external_attr = ((stat.S_IFLNK if symlink and name == 'INSTALL.md' else stat.S_IFREG) | 0o644) << 16
                z.writestr(info, data)
            if duplicate:
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore', UserWarning)
                    z.writestr('INSTALL.md', b'duplicate')
        return hashlib.sha256(self.path.read_bytes()).hexdigest()

    def test_valid(self):
        verify(self.path, self.archive(), 'linux')

    def test_wrong_external_digest(self):
        self.archive()
        with self.assertRaises(ValueError):
            verify(self.path, '0' * 64, 'linux')

    def test_wrong_internal_digest(self):
        with self.assertRaises(ValueError):
            verify(self.path, self.archive(wrong_sum=True), 'linux')

    def test_duplicate(self):
        with self.assertRaises(ValueError):
            verify(self.path, self.archive(duplicate=True), 'linux')

    def test_traversal(self):
        self.files['../escape'] = b'bad'
        with self.assertRaises(ValueError):
            verify(self.path, self.archive(), 'linux')

    def test_symlink(self):
        with self.assertRaises(ValueError):
            verify(self.path, self.archive(symlink=True), 'linux')

    def test_permissions(self):
        m = json.loads(self.files['extension/manifest.json'])
        m['permissions'].append('cookies')
        self.files['extension/manifest.json'] = json.dumps(m).encode()
        with self.assertRaises(ValueError):
            verify(self.path, self.archive(), 'linux')

    def test_target_mismatch(self):
        with self.assertRaises(ValueError):
            verify(self.path, self.archive(), 'windows')

    def test_duplicate_manifest_key(self):
        name = 'extension/manifest.json'
        self.files[name] = b'{"permissions":["cookies"],' + self.files[name][1:]
        with self.assertRaisesRegex(ValueError, 'Duplicate JSON key'):
            verify(self.path, self.archive(), 'linux')

    def test_duplicate_metadata_key(self):
        name = 'preview.json'
        self.files[name] = b'{"vpn_tunnel_verified":true,' + self.files[name][1:]
        with self.assertRaisesRegex(ValueError, 'Duplicate JSON key'):
            verify(self.path, self.archive(), 'linux')

    def test_oversized_json(self):
        self.files['preview.json'] += b' ' * MAX_JSON
        with self.assertRaisesRegex(ValueError, 'size limit'):
            verify(self.path, self.archive(), 'linux')

    def test_nonobject_and_float_manifest_version(self):
        for data in (b'[]', self.files['extension/manifest.json'].replace(b'"manifest_version": 3', b'"manifest_version": 3.0')):
            self.files['extension/manifest.json'] = data
            with self.assertRaises(ValueError):
                verify(self.path, self.archive(), 'linux')

    def test_linux_wrong_architecture(self):
        self.files['bin/dm-private-mesh-host'] = elf_header()[:18] + b'\xb7\x00' + elf_header()[20:]
        with self.assertRaisesRegex(ValueError, 'ELF64'):
            verify(self.path, self.archive(), 'linux')

    def test_linux_nonbinary(self):
        self.files['bin/dm-private-mesh-host'] = b'not an executable'
        with self.assertRaisesRegex(ValueError, 'ELF64'):
            verify(self.path, self.archive(), 'linux')

    def test_windows_header_and_wrong_architecture(self):
        del self.files['bin/dm-private-mesh-host']
        metadata = json.loads(self.files['preview.json'])
        metadata['target'] = 'windows'
        self.files['preview.json'] = json.dumps(metadata).encode()
        name = 'bin/dm-private-mesh-host.exe'
        self.files[name] = pe_header()
        verify(self.path, self.archive(), 'windows')
        for data in (pe_header()[:68] + b'\x64\xaa' + pe_header()[70:], elf_header(), b'MZ'):
            self.files[name] = data
            with self.assertRaisesRegex(ValueError, 'PE32'):
                verify(self.path, self.archive(), 'windows')


if __name__ == '__main__':
    unittest.main()
