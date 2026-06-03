document.addEventListener('DOMContentLoaded', () => {
  // Elements for Settings Tab
  const domToggle = document.getElementById('dom-toggle');
  const networkToggle = document.getElementById('network-toggle');
  const unsupportedToggle = document.getElementById('unsupported-toggle');
  const launchUnsupportedBtn = document.getElementById('launch-unsupported-btn');
  const blockedCountElement = document.getElementById('blocked-count');
  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');

  // Elements for Tabs Navigation
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Elements for Cookie Injector
  const cookieInput = document.getElementById('cookie-input');
  const injectBtn = document.getElementById('inject-cookie-btn');
  const exportBtn = document.getElementById('export-cookie-btn');
  const clearBtn = document.getElementById('clear-cookie-btn');
  const cookieStatus = document.getElementById('cookie-status');

  // 1. Tab switching behavior
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`tab-${targetTab}`).classList.add('active');
    });
  });

  // 2. Load settings and counters
  chrome.storage.local.get({
    domEnabled: true,
    networkEnabled: true,
    unsupportedRedirectEnabled: true,
    blockedCount: 0
  }, (items) => {
    domToggle.checked = items.domEnabled;
    networkToggle.checked = items.networkEnabled;
    unsupportedToggle.checked = items.unsupportedRedirectEnabled;
    blockedCountElement.textContent = items.blockedCount;
    updateStatusBadge(items.domEnabled, items.networkEnabled);
  });

  // Settings changes listeners
  domToggle.addEventListener('change', () => {
    chrome.storage.local.set({ domEnabled: domToggle.checked });
    updateStatusBadge(domToggle.checked, networkToggle.checked);
  });

  networkToggle.addEventListener('change', () => {
    chrome.storage.local.set({ networkEnabled: networkToggle.checked });
    updateStatusBadge(domToggle.checked, networkToggle.checked);
  });

  unsupportedToggle.addEventListener('change', () => {
    chrome.storage.local.set({ unsupportedRedirectEnabled: unsupportedToggle.checked });
  });

  if (launchUnsupportedBtn) {
    launchUnsupportedBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://www.netflix.com/unsupported' });
    });
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.blockedCount) {
      blockedCountElement.textContent = changes.blockedCount.newValue;
    }
  });

  function updateStatusBadge(dom, network) {
    if (dom || network) {
      statusBadge.classList.remove('inactive');
      statusText.textContent = 'ACTIVE';
    } else {
      statusBadge.classList.add('inactive');
      statusText.textContent = 'INACTIVE';
    }
  }

  // 3. Auto-detect and fill cookies from clipboard if available
  try {
    navigator.clipboard.readText().then(text => {
      const trimmed = text.trim();
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].name && parsed[0].value) {
            cookieInput.value = trimmed;
            showCookieStatus('Detected cookies in clipboard! Auto-filled.', 'success');
          }
        } catch (e) {
          // Not valid JSON
        }
      }
    }).catch(err => {
      // Permission not granted yet or clipboard empty
    });
  } catch (e) {
    // Clipboard API not supported
  }

  // 4. Cookie Injection logic
  injectBtn.addEventListener('click', async () => {
    const rawVal = cookieInput.value.trim();
    showCookieStatus('', '');

    if (!rawVal) {
      showCookieStatus('Please paste cookie data first!', 'error');
      return;
    }

    try {
      let parsedCookies = [];
      if (rawVal.startsWith('[')) {
        parsedCookies = JSON.parse(rawVal);
      } else {
        // Fallback: key1=val1; key2=val2 string parsing
        const pairs = rawVal.split(';');
        parsedCookies.forEach(pair => {
          const idx = pair.indexOf('=');
          if (idx === -1) return;
          const name = pair.substring(0, idx).trim();
          const value = pair.substring(idx + 1).trim();
          if (name && value) {
            parsedCookies.push({
              name,
              value,
              domain: '.netflix.com',
              path: '/'
            });
          }
        });
      }

      if (!Array.isArray(parsedCookies) || parsedCookies.length === 0) {
        showCookieStatus('Invalid cookie format. Use JSON array or key=val pairs.', 'error');
        return;
      }

      // Pre-clear old Player DM cookies to avoid session clashes
      await clearPlayerDMCookies();

      let successCount = 0;
      for (const c of parsedCookies) {
        if (!c.name || !c.value) continue;
        
        const details = {
          url: 'https://www.netflix.com',
          name: c.name,
          value: c.value,
          domain: c.domain || '.netflix.com',
          path: c.path || '/'
        };
        
        if (c.secure !== undefined) details.secure = c.secure;
        if (c.httpOnly !== undefined) details.httpOnly = c.httpOnly;
        if (c.expirationDate !== undefined) details.expirationDate = c.expirationDate;

        await new Promise((resolve) => {
          chrome.cookies.set(details, () => {
            successCount++;
            resolve();
          });
        });
      }

      showCookieStatus(`Successfully injected ${successCount} session cookies! Please reload Player DM.`, 'success');
      cookieInput.value = '';
    } catch (e) {
      showCookieStatus(`Parse error: ${e.message}`, 'error');
    }
  });

  // 5. Cookie Export logic
  exportBtn.addEventListener('click', async () => {
    showCookieStatus('', '');
    try {
      const cookiesJson = await exportPlayerDMCookies();
      await navigator.clipboard.writeText(cookiesJson);
      showCookieStatus('Session cookies copied to clipboard!', 'success');
    } catch (e) {
      showCookieStatus(`Export failed: ${e.message}`, 'error');
    }
  });

  // 6. Cookie Clearing logic
  clearBtn.addEventListener('click', async () => {
    showCookieStatus('', '');
    try {
      const removedCount = await clearPlayerDMCookies();
      showCookieStatus(`Cleared ${removedCount} Player DM cookies. You have been signed out.`, 'success');
    } catch (e) {
      showCookieStatus(`Failed to clear cookies: ${e.message}`, 'error');
    }
  });

  async function exportPlayerDMCookies() {
    return new Promise((resolve, reject) => {
      chrome.cookies.getAll({ domain: 'netflix.com' }, (cookies) => {
        if (!cookies || cookies.length === 0) {
          reject(new Error('No active Player DM session cookies found.'));
          return;
        }
        // Map to simpler format for injection
        const mapped = cookies.map(c => ({
          name: c.name,
          value: c.value,
          domain: c.domain,
          path: c.path,
          secure: c.secure,
          httpOnly: c.httpOnly,
          expirationDate: c.expirationDate
        }));
        resolve(JSON.stringify(mapped, null, 2));
      });
    });
  }

  async function clearPlayerDMCookies() {
    return new Promise((resolve, reject) => {
      chrome.cookies.getAll({ domain: 'netflix.com' }, async (cookies) => {
        let count = 0;
        for (const c of cookies) {
          const domain = c.domain.startsWith('.') ? c.domain.substring(1) : c.domain;
          const url = `https://${domain}${c.path}`;
          await new Promise((res) => {
            chrome.cookies.remove({ url: url, name: c.name }, () => {
              count++;
              res();
            });
          });
        }
        resolve(count);
      });
    });
  }

  function showCookieStatus(msg, type) {
    cookieStatus.textContent = msg;
    cookieStatus.className = 'status-msg';
    if (type) {
      cookieStatus.classList.add(type);
    }
  }
});
