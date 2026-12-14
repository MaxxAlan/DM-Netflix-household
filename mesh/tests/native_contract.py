"""Strict native messaging checks for the isolated browser acceptance test."""


def validate_native_result(result, available):
    if not isinstance(result, dict):
        raise ValueError('Malformed native messaging result')
    if available:
        expected = {'ok': False, 'state': 'unknown', 'peers': 0, 'online': 0,
                    'activeDirect': 0, 'unknownPath': 0,
                    'error': 'Tailscale client not installed'}
        value = result.get('value')
        if (result.get('kind') != 'response' or not isinstance(value, dict)
                or value != expected or value.get('ok') is not False
                or any(type(value[k]) is not int for k in ('peers', 'online', 'activeDirect', 'unknownPath'))):
            raise ValueError('Expected explicit response from installed native host')
    else:
        message = result.get('message')
        if (result.get('kind') != 'error' or not isinstance(message, str)
                or 'native messaging host' not in message.lower()
                or 'not found' not in message.lower()):
            raise ValueError('Expected explicit native messaging host not found error')
