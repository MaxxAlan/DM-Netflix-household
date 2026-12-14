const output = document.getElementById('status');
const button = document.getElementById('refresh');
async function refresh() {
  button.disabled = true;
  output.textContent = 'Đang kiểm tra…';
  try {
    const result = await chrome.runtime.sendNativeMessage('com.dm.private_mesh', {op:'status'});
    if (!result || result.ok !== true) {
      output.textContent = result?.error || 'Không xác nhận được VPN.';
      return;
    }
    output.textContent = [
      'Backend: ' + result.state,
      'Peers: ' + result.peers,
      'Online: ' + result.online,
      'Direct (active, reported): ' + result.activeDirect,
      'Chưa xác định (online): ' + result.unknownPath
    ].join('\n');
  } catch {
    output.textContent = 'Không kết nối được native host. Kiểm tra cài đặt.';
  } finally {
    button.disabled = false;
  }
}
button.addEventListener('click', refresh);
