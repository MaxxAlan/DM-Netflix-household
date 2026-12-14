import { createStatusView, requestStatus } from './status.mjs';

const output = document.getElementById('status');
const button = document.getElementById('refresh');
const view = createStatusView({
  read: () => requestStatus((host, message) => chrome.runtime.sendNativeMessage(host, message)),
  render: text => { output.textContent = text; },
  setBusy: busy => { button.disabled = busy; }
});
button.addEventListener('click', view.refresh);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) view.expireIfStale();
});
window.addEventListener('pagehide', view.dispose, {once: true});
