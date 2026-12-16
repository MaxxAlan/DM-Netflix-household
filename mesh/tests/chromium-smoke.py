"""Linux Chromium integration smoke; temporary profile, no live VPN required.
Requires Python playwright and Chromium, plus a compiled native host.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile
from playwright.sync_api import sync_playwright, expect
from native_contract import validate_native_result


def require_native_result(page, available):
    result = page.evaluate("""() => new Promise(resolve => {
        const timer = setTimeout(() => resolve({kind: 'timeout'}), 10000);
        chrome.runtime.sendNativeMessage('com.dm.private_mesh', {op: 'status'}, value => {
            clearTimeout(timer);
            const error = chrome.runtime.lastError;
            resolve(error ? {kind: 'error', message: error.message} : {kind: 'response', value});
        });
    })""")
    validate_native_result(result, available)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--extension', required=True, type=Path)
    parser.add_argument('--host', required=True, type=Path)
    parser.add_argument('--chromium', help='Chromium executable; omit for Playwright bundled Chromium')
    parser.add_argument('--headless', action='store_true', help='Use Chromium headless mode')
    args = parser.parse_args()
    if os.geteuid() == 0:
        raise SystemExit('Run as a regular user in a disposable Linux environment.')
    extension = args.extension.resolve(strict=True)
    host = args.host.resolve(strict=True)
    # This negative-path test requires an absent Tailscale client.
    if any(Path(p).is_file() for p in ('/usr/bin/tailscale', '/usr/local/bin/tailscale')):
        raise SystemExit('Use a disposable Linux test environment without Tailscale installed.')
    for directory in ('/etc/chromium/native-messaging-hosts', '/etc/opt/chrome/native-messaging-hosts', '/etc/opt/chrome_for_testing/native-messaging-hosts'):
        if (Path(directory) / 'com.dm.private_mesh.json').exists():
            raise SystemExit('Existing system-wide native host; use a disposable test environment.')
    if ',' in str(extension):
        raise SystemExit('Extension path must not contain commas.')
    ext_id = ''.join(chr(ord('a') + int(c, 16)) for c in hashlib.sha256(os.fsencode(extension)).hexdigest()[:32])
    with tempfile.TemporaryDirectory(prefix='dm-chromium-') as temp, sync_playwright() as pw:
        root = Path(temp)
        config = root / 'config'
        manifest = config / 'chromium' / 'NativeMessagingHosts' / 'com.dm.private_mesh.json'
        manifest.parent.mkdir(parents=True)
        env = dict(os.environ, HOME=temp, XDG_CONFIG_HOME=str(config), XDG_DATA_HOME=str(root / 'data'))
        options = {'executable_path': args.chromium} if args.chromium else {'channel': 'chromium'}
        context = pw.chromium.launch_persistent_context(
            str(root / 'profile'), **options, headless=args.headless, timeout=15000,
            args=[f'--disable-extensions-except={extension}', f'--load-extension={extension}', '--lang=en-US'],
            ignore_default_args=['--disable-extensions'], env=env,
            chromium_sandbox=True,
        )
        try:
            page = context.new_page()
            page.set_default_timeout(12000)
            page.goto('chrome://extensions/')
            try:
                expect(page.locator(f'extensions-item[id="{ext_id}"]')).to_be_attached(timeout=10000)
            except AssertionError as exc:
                raise RuntimeError('Extension did not appear in Chromium profile; check browser build and extension-loading policy.') from exc
            page.goto(f'chrome-extension://{ext_id}/popup.html', timeout=12000)
            if page.evaluate('() => chrome.runtime?.id') != ext_id:
                raise RuntimeError('Expected extension runtime ID not available.')
            print('PASS extension loaded', flush=True)
            button, status = page.locator('#refresh'), page.locator('#status')
            expect(status).to_have_text('Chưa kiểm tra.')
            require_native_result(page, False)
            button.click()
            expect(status).to_have_text('Không kết nối được native host hoặc đã hết thời gian chờ.', timeout=12000)
            expect(button).to_be_enabled()
            print('PASS missing native host', flush=True)
            manifest.write_text(json.dumps({'name':'com.dm.private_mesh','description':'Temporary integration test', 'path':str(host),'type':'stdio','allowed_origins':[f'chrome-extension://{ext_id}/']}), encoding='utf-8')
            require_native_result(page, True)
            button.click()
            expect(status).to_have_text('Không xác nhận được VPN.', timeout=12000)
            expect(button).to_be_enabled()
            print('PASS real native host with absent VPN backend', flush=True)
            manifest.unlink()
            require_native_result(page, False)
            button.click()
            expect(status).to_have_text('Không kết nối được native host hoặc đã hết thời gian chờ.', timeout=12000)
            expect(button).to_be_enabled()
            print('PASS native host removal', flush=True)
        finally:
            context.close()

if __name__ == '__main__':
    main()
