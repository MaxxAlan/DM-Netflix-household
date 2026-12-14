# Private device acceptance — pending execution

Scope: two explicitly authorized test devices in a private network. Do not enable public exit nodes, subnet forwarding, public proxies, or streaming-service-specific routing. Never collect cookies or account credentials. The project is a read-only monitor for the separately installed VPN client.

## Preconditions

- Devices A and B enrolled by their owners, using the official client, in the same test network.
- Least-privilege policy permits only intended private test communication.
- Record OS, client version, commit, test date and device aliases; do not publish account names, real endpoints or private addresses.
- Use a disposable test environment; do not change production network configuration.

## Acceptance matrix

| Check | Evidence required | Current |
|---|---|---|
| Enrollment | Both clients report their authorized test device online | NOT RUN |
| Private reachability | Official peer diagnostics on both devices report successful connectivity | NOT RUN |
| Connection type | Record direct/relay/unknown from official diagnostics, not inferred from online alone | NOT RUN |
| Monitor consistency | Compare aggregate counts with the official client; explain any discrepancy | NOT RUN |
| Reconnection | With consent, disconnect/reconnect one test device; record timestamps and observed recovery | NOT RUN |
| Access controls | Verify an unauthorized test identity is denied according to policy | NOT RUN |
| Performance | Record private test traffic measurements with a defined test interval and sample count; report observed values only | NOT RUN |
| UI states | Real browser displays unavailable, stopped and running-unverified correctly | NOT RUN |

The acceptance operator may use official client diagnostic tools for the enrolled test devices. Do not treat a running backend, an online peer, or a passing mocked contract as proof of a working tunnel. Record failures and unknowns separately. Do not publish identifiable diagnostic output.

## Release gate

All applicable checks require observed evidence. Windows runtime and browser smoke remain separate gates. A private connectivity monitor is not a standalone VPN engine.

Record each outcome against the exact candidate commit in a local copy of `release-evidence.example.json`. Use `../release_gate.py` from this directory to check completeness. The gate only validates reported evidence structure; a reviewer must inspect the measurements and logs before approving. The sample intentionally has no passing checks.

## Opt-in diagnostic collector
From `mesh`, run `python3 peer_check.py --peer PEER_TAILSCALE_IP --authorized` on each authorized device, supplying the other device's assigned address. Requires the installed official client and explicit permission. It refuses public addresses, the local device and unlisted peers, and sends at most five diagnostic pings with timeouts. It emits only sample counts, path categories and latency summaries, not peer identities or endpoints. Unknown path formats remain unknown; a successful diagnostic is not proof of application reachability, throughput, ACL enforcement or end-to-end tunnel acceptance. Run `python3 -m unittest discover -s tests -p test_peer_check.py -v` for seven mocked unit tests. Current live test is BLOCKED because the container has no installed Tailscale client. Official reference: https://tailscale.com/docs/reference/tailscale-cli#ping and https://tailscale.com/docs/reference/troubleshooting/network-configuration/tcp-connection-two-devices.
