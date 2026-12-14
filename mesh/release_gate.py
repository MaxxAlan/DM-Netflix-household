"""Check explicitly recorded release evidence for the private mesh monitor."""
import argparse
import json
from pathlib import Path
import re

REQUIRED = ('linux_regression', 'windows_runtime', 'browser_integration',
            'private_peer_reachability', 'access_controls', 'reconnect',
            'performance_measurement', 'installer_review', 'signed_distribution')
STATES = {'PASS', 'FAIL', 'BLOCKED', 'NOT_RUN'}


def evaluate(report, expected_commit):
    if not re.fullmatch(r'[0-9a-f]{40}', expected_commit):
        raise ValueError('Expected a full lowercase Git commit SHA')
    if not isinstance(report, dict) or set(report) != {'commit', 'checks'}:
        raise ValueError('Invalid evidence report')
    if report['commit'] != expected_commit:
        raise ValueError('Evidence belongs to a different commit')
    checks = report['checks']
    if not isinstance(checks, dict) or set(checks) != set(REQUIRED):
        raise ValueError('Missing or unexpected release checks')
    pending = []
    for name in REQUIRED:
        item = checks[name]
        if not isinstance(item, dict) or set(item) != {'state', 'evidence'}:
            raise ValueError(f'{name}: invalid check')
        state, evidence = item['state'], item['evidence']
        if not isinstance(state, str) or state not in STATES or not isinstance(evidence, str):
            raise ValueError(f'{name}: invalid state or evidence')
        if state == 'PASS' and not evidence.strip():
            raise ValueError(f'{name}: PASS requires evidence')
        if state != 'PASS':
            pending.append((name, state))
    return pending


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('--commit', required=True)
    args = parser.parse_args()
    try:
        report = json.loads(args.report.read_text(encoding='utf-8'))
        pending = evaluate(report, args.commit)
    except (OSError, ValueError, TypeError) as exc:
        parser.exit(2, f'INVALID: {exc}\n')
    if pending:
        for name, state in pending:
            print(f'{name}: {state}')
        parser.exit(1, 'NOT READY: required evidence is incomplete.\n')
    print('All required checks are recorded as PASS. Human review of evidence is still required.')


if __name__ == '__main__':
    main()
