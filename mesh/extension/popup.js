import { requestStatus } from './status.mjs';

const output = document.getElementById('status');
const button = document.getElementById('refresh');
async function refresh() {
  if (button.disabled) return;
  button.disabled = true;
  output.textContent = 'Đang kiểm tra…';
  try {
    output.textContent = await requestStatus((host, message) => chrome.runtime.sendNativeMessage(host, message));
  } finally {
    button.disabled = false;
  }
}
button.addEventListener('click', refresh);
