import json
from pathlib import Path
import tempfile
import unittest
from release_gate import MAX_REPORT_BYTES, REQUIRED, evaluate, load_report

COMMIT = 'a' * 40


class GateTests(unittest.TestCase):
    def setUp(self):
        self.report = {'commit': COMMIT, 'checks': {
            name: {'state': 'PASS', 'evidence': 'synthetic evidence'} for name in REQUIRED}}

    def test_complete(self):
        self.assertEqual(evaluate(self.report, COMMIT), [])

    def test_nonpass(self):
        for state in ('FAIL', 'BLOCKED', 'NOT_RUN'):
            self.report['checks']['windows_runtime']['state'] = state
            self.assertEqual(evaluate(self.report, COMMIT), [('windows_runtime', state)])

    def test_wrong_commit(self):
        with self.assertRaises(ValueError):
            evaluate(self.report, 'b' * 40)

    def test_missing_check(self):
        del self.report['checks']['browser_integration']
        with self.assertRaises(ValueError):
            evaluate(self.report, COMMIT)

    def test_pass_without_evidence(self):
        self.report['checks']['access_controls']['evidence'] = '  '
        with self.assertRaises(ValueError):
            evaluate(self.report, COMMIT)

    def test_invalid_state(self):
        self.report['checks']['signed_distribution']['state'] = True
        with self.assertRaises(ValueError):
            evaluate(self.report, COMMIT)

    def test_load_valid_report(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'evidence.json'
            path.write_text(json.dumps(self.report), encoding='utf-8')
            self.assertEqual(evaluate(load_report(path), COMMIT), [])

    def test_duplicate_key_rejected_at_any_level(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'evidence.json'
            for data in ('{"commit":"a","commit":"b"}',
                         '{"checks":{"one":{"state":"FAIL","state":"PASS"}}}'):
                path.write_text(data, encoding='utf-8')
                with self.assertRaisesRegex(ValueError, 'Duplicate'):
                    load_report(path)

    def test_oversize_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'evidence.json'
            path.write_bytes(b' ' * (MAX_REPORT_BYTES + 1))
            with self.assertRaisesRegex(ValueError, 'size limit'):
                load_report(path)


if __name__ == '__main__':
    unittest.main()
