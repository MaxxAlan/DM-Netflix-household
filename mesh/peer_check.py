"""Measure an explicitly authorized private peer using the installed Tailscale CLI."""
import argparse
import ipaddress
import json
import os
from pathlib import Path
import re
import statistics
import subprocess
import sys

V4 = ipaddress.ip_network('100.64.0.0/10')
V6 = ipaddress.ip_network('fd7a:115c:a1e0::/48')
PONG = re.compile(r'^pong from .+? via (.+?) in ([0-9]+(?:\.[0-9]+)?)\s*(ms|s|µs|us)$')


def peer_ip(value):
    addr = ipaddress.ip_address(value)
    if addr not in V4 and addr not in V6:
        raise ValueError('Expected a private Tailscale peer address')
    return str(addr)


def require_peer(status, target):
    if status.get('BackendState') != 'Running':
        raise ValueError('VPN backend is not running')
    if target in status.get('TailscaleIPs', []):
        raise ValueError('Target is the local device')
    peers = status.get('Peer') or {}
    if not any(isinstance(p, dict) and target in (p.get('TailscaleIPs') or []) for p in peers.values()):
        raise ValueError('Target is not a known private peer')


def summarize(output):
    samples = []
    paths = dict(direct=0, derp=0, unknown=0)
    for line in output.splitlines():
        match = PONG.fullmatch(line.strip())
        if not match:
            continue
        path, value, unit = match.groups()
        latency = float(value) * {'ms': 1, 's': 1000, 'µs': .001, 'us': .001}[unit]
        if not 0 <= latency <= 60000:
            continue
        kind = 'unknown'
        if path.startswith('DERP(') and path.endswith(')'):
            kind = 'derp'
        else:
            try:
                host, port = path.rsplit(':', 1)
                ipaddress.ip_address(host.strip('[]'))
                if 0 < int(port) <= 65535:
                    kind = 'direct'
            except ValueError:
                pass
        paths[kind] += 1
        samples.append(latency)
    return {'samples': len(samples), 'paths': paths,
            'median_ms': round(statistics.median(samples), 3) if samples else None,
            'max_ms': round(max(samples), 3) if samples else None}


def installed_cli():
    if sys.platform == 'win32':
        root = os.environ.get('ProgramFiles')
        paths = [Path(root) / 'Tailscale/tailscale.exe'] if root else []
    elif sys.platform.startswith('linux'):
        paths = [Path('/usr/bin/tailscale'), Path('/usr/local/bin/tailscale')]
    else:
        paths = []
    for path in paths:
        if path.is_absolute() and path.is_file():
            return str(path)
    raise ValueError('Supported Tailscale CLI not installed')


def probe(target, cli, run=subprocess.run):
    target = peer_ip(target)
    status = run([cli, 'status', '--json'], capture_output=True, text=True, timeout=8, check=True)
    require_peer(json.loads(status.stdout), target)
    result = run([cli, 'ping', '--c=5', '--timeout=3s', '--until-direct=false', target],
                 capture_output=True, text=True, timeout=25, check=False)
    report = summarize(result.stdout)
    report['probe_exit_code'] = result.returncode
    report['reachable'] = report['samples'] > 0
    report['scope'] = 'Tailscale diagnostic only; not application or throughput acceptance'
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--peer', required=True)
    parser.add_argument('--authorized', action='store_true', help='Confirm permission to test this device')
    args = parser.parse_args()
    if not args.authorized:
        parser.error('Explicit authorization is required')
    try:
        report = probe(args.peer, installed_cli())
    except (ValueError, TypeError, AttributeError, OSError, subprocess.SubprocessError):
        print(json.dumps({'reachable': None, 'state': 'BLOCKED'}))
        return 2
    print(json.dumps(report, indent=2))
    return 0 if report['reachable'] and report['probe_exit_code'] == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
