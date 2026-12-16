import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from verify_signed_preview import parse_sums, verify_signed

SUMS = (b'a' * 64 + b'  dm-private-mesh-linux-amd64.zip\n' +
        b'b' * 64 + b'  dm-private-mesh-windows-amd64.zip\n')


class ManifestTests(unittest.TestCase):
    def test_exact_manifest(self):
        self.assertEqual(parse_sums(SUMS), {'linux': 'a' * 64, 'windows': 'b' * 64})

    def test_unsafe_manifest(self):
        for data in (SUMS + SUMS, SUMS.replace(b'dm-private', b'../dm-private'), SUMS[:-1], b''):
            with self.assertRaises(ValueError):
                parse_sums(data)


@unittest.skipUnless(shutil.which('openssl'), 'OpenSSL unavailable')
class SignatureTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.key = self.root / 'private.pem'
        self.pub = self.root / 'public.pem'
        self.sums = self.root / 'SHA256SUMS'
        self.sig = self.root / 'SHA256SUMS.sig'
        self.run_ssl('genpkey', '-algorithm', 'ED25519', '-out', self.key)
        self.run_ssl('pkey', '-in', self.key, '-pubout', '-out', self.pub)
        self.fingerprint = hashlib.sha256(self.run_ssl('pkey', '-pubin', '-in', self.pub, '-outform', 'DER')).hexdigest()
        self.sums.write_bytes(SUMS)
        self.sign()

    def run_ssl(self, *args):
        return subprocess.run(['openssl', *map(str, args)], capture_output=True, check=True, timeout=10).stdout

    def sign(self):
        self.run_ssl('pkeyutl', '-sign', '-rawin', '-inkey', self.key, '-in', self.sums, '-out', self.sig)

    @patch('verify_signed_preview.verify')
    def test_valid_signature(self, archive_verify):
        verify_signed(self.root, self.pub, self.fingerprint)
        self.assertEqual(archive_verify.call_count, 2)

    @patch('verify_signed_preview.verify')
    def test_wrong_fingerprint(self, archive_verify):
        with self.assertRaisesRegex(ValueError, 'fingerprint'):
            verify_signed(self.root, self.pub, '0' * 64)
        archive_verify.assert_not_called()

    @patch('verify_signed_preview.verify')
    def test_tampered_manifest(self, archive_verify):
        self.sums.write_bytes(SUMS.replace(b'a' * 64, b'c' * 64))
        with self.assertRaises(ValueError):
            verify_signed(self.root, self.pub, self.fingerprint)
        archive_verify.assert_not_called()

    @patch('verify_signed_preview.verify')
    def test_signed_unsafe_manifest(self, archive_verify):
        self.sums.write_bytes(SUMS + SUMS)
        self.sign()
        with self.assertRaises(ValueError):
            verify_signed(self.root, self.pub, self.fingerprint)
        archive_verify.assert_not_called()

    @patch('verify_signed_preview.verify')
    def test_invalid_signature_size(self, archive_verify):
        self.sig.write_bytes(b'bad')
        with self.assertRaises(ValueError):
            verify_signed(self.root, self.pub, self.fingerprint)
        archive_verify.assert_not_called()


if __name__ == '__main__':
    unittest.main()
