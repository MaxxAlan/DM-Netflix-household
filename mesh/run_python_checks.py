"""Run the monitor's Python suite without treating skipped checks as a pass."""
import sys
import unittest


def main():
    suite = unittest.defaultTestLoader.discover('tests', pattern='test_*.py')
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if not result.wasSuccessful():
        return 1
    if not result.testsRun or result.skipped or result.expectedFailures or result.unexpectedSuccesses:
        print('BLOCKED: Python regression incomplete (empty suite, skip or expected failure).', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
