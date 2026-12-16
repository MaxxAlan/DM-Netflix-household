import json
import subprocess
import unittest
from peer_check import peer_ip, require_peer, summarize, probe


class PeerCheckTests(unittest.TestCase):
    def test_addresses(self):
        for value in ('8.8.8.8', '127.0.0.1', 'example.com', '--help'):
            with self.assertRaises(ValueError):
                peer_ip(value)
        self.assertEqual(peer_ip('100.64.0.2'), '100.64.0.2')
        self.assertEqual(peer_ip('fd7a:115c:a1e0::2'), 'fd7a:115c:a1e0::2')

    def test_unknown_and_self(self):
        status = {'BackendState': 'Running', 'TailscaleIPs': ['100.64.0.1'], 'Peer': {}}
        for target in ('100.64.0.1', '100.64.0.2'):
            with self.assertRaises(ValueError):
                require_peer(status, target)

    def test_backend_stopped(self):
        with self.assertRaises(ValueError):
            require_peer({'BackendState': 'Stopped'}, '100.64.0.2')

    def test_path_and_latency(self):
        report = summarize('pong from private (100.64.0.2) via DERP(sea) in 20ms\n'
                           'pong from private via 192.0.2.1:1234 in 4ms\n'
                           'pong from private via peer-relay in 6ms')
        self.assertEqual(report['paths'], {'direct': 1, 'derp': 1, 'unknown': 1})
        self.assertEqual(report['median_ms'], 6)
        self.assertNotIn('private', json.dumps(report))
        self.assertNotIn('192.0.2.1', json.dumps(report))

    def test_no_pong(self):
        self.assertIsNone(summarize('timeout')['median_ms'])

    def test_known_peer_fixed_commands(self):
        calls = []
        def run(cmd, **kwargs):
            calls.append(cmd)
            if cmd[1] == 'status':
                return subprocess.CompletedProcess(cmd, 0, json.dumps({'BackendState': 'Running', 'Peer': {'x': {'TailscaleIPs': ['100.64.0.2']}}}), '')
            return subprocess.CompletedProcess(cmd, 0, 'pong from device via 192.0.2.1:1234 in 4ms', '')
        self.assertTrue(probe('100.64.0.2', '/usr/bin/tailscale', run)['reachable'])
        self.assertEqual(calls[1], ['/usr/bin/tailscale', 'ping', '--c=5', '--timeout=3s', '--until-direct=false', '100.64.0.2'])

    def test_unknown_peer_never_pinged(self):
        calls = []
        def run(cmd, **kwargs):
            calls.append(cmd)
            return subprocess.CompletedProcess(cmd, 0, '{"BackendState":"Running","Peer":{}}', '')
        with self.assertRaises(ValueError):
            probe('100.64.0.2', '/usr/bin/tailscale', run)
        self.assertEqual(len(calls), 1)


if __name__ == '__main__':
    unittest.main()
