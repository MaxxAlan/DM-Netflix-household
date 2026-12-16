import unittest
from native_contract import validate_native_result


class NativeContractTests(unittest.TestCase):
    def setUp(self):
        self.response = {'kind': 'response', 'value': {
            'ok': False, 'state': 'unknown', 'peers': 0, 'online': 0,
            'activeDirect': 0, 'unknownPath': 0,
            'error': 'Tailscale client not installed'}}

    def test_installed_host(self):
        validate_native_result(self.response, True)

    def test_missing_host(self):
        validate_native_result({'kind': 'error', 'message': 'Specified native messaging host not found.'}, False)

    def test_timeout_never_passes(self):
        for available in (True, False):
            with self.assertRaises(ValueError):
                validate_native_result({'kind': 'timeout'}, available)

    def test_permission_error_never_passes(self):
        with self.assertRaises(ValueError):
            validate_native_result({'kind': 'error', 'message': 'Access to the specified native messaging host is forbidden.'}, False)

    def test_malformed_response(self):
        for value in (None, [], {}, {'kind': 'response', 'value': {}}):
            with self.assertRaises(ValueError):
                validate_native_result(value, True)

    def test_boolean_count_and_numeric_ok_rejected(self):
        for key, value in (('peers', False), ('ok', 0), ('online', 0.0)):
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_native_result({'kind': 'response', 'value': {**self.response['value'], key: value}}, True)


if __name__ == '__main__':
    unittest.main()
