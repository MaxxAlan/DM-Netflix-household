const inactiveStates = new Set(['Stopped', 'NeedsLogin', 'NeedsMachineAuth', 'Starting', 'NoState']);
const counts = ['peers', 'online', 'activeDirect', 'unknownPath'];

export function formatStatus(value) {
  if (!value || value.ok !== true || !counts.every(k => Number.isSafeInteger(value[k]) && value[k] >= 0)) {
    return 'Không xác nhận được VPN.';
  }
  const { state, peers, online, activeDirect, unknownPath } = value;
  if (online > peers || activeDirect + unknownPath !== online) return 'Không xác nhận được VPN.';
  if (inactiveStates.has(state) && peers === 0) return 'VPN chưa hoạt động: ' + state;
  if (state !== 'Running') return 'Không xác nhận được VPN.';
  const health = peers === 0 ? 'Chưa có peer được báo cáo'
    : online === 0 ? 'Không có peer online'
    : activeDirect === 0 ? 'Có peer online, chưa xác định đường truyền trực tiếp'
    : 'Có đường truyền trực tiếp do backend báo cáo';
  return [
    'Backend: Running (chưa xác minh tunnel)',
    'Trạng thái: ' + health,
    'Peers: ' + peers,
    'Online: ' + online,
    'Offline: ' + (peers - online),
    'Direct (backend báo cáo): ' + activeDirect,
    'Chưa xác định (online): ' + unknownPath
  ].join('\n');
}

export async function requestStatus(send, timeoutMs = 8000) {
  let timer;
  try {
    const response = await Promise.race([
      Promise.resolve().then(() => send('com.dm.private_mesh', {op: 'status'})),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeoutMs); })
    ]);
    return formatStatus(response);
  } catch {
    return 'Không kết nối được native host hoặc đã hết thời gian chờ.';
  } finally {
    clearTimeout(timer);
  }
}
