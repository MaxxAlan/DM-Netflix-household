import unittest
from release_gate import REQUIRED, evaluate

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


if __name__ == '__main__':
    unittest.main()
