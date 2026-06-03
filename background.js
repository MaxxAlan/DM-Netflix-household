// Background Service Worker for Player DM Household Bypass
// Handles network-level interception, header modification, and navigation monitoring

const DEBUG = true;
function log(...msg) {
  if (DEBUG) console.log('[Player DM Background]', ...msg);
}

// NOTE: webRequest blocking is NOT available in MV3.
// Header-level interception is handled by inject.js (request body stripping)
// and declarativeNetRequest rules in rules.json (page-level redirects).


// ──────────────────────────────────────────────
// 2. Monitor navigation to household-related pages and redirect
// ──────────────────────────────────────────────
const BLOCKED_PATHS = [
  '/HouseholdSettings',
  '/account/household',
  '/account/extra-member',
  '/account/member-verification'
];

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId !== 0) return; // Only main frame

  try {
    const url = new URL(details.url);
    if (!url.hostname.includes('netflix.com')) return;

    const path = url.pathname.toLowerCase();
    const shouldBlock = BLOCKED_PATHS.some(blocked => 
      path.includes(blocked.toLowerCase())
    );

    if (shouldBlock) {
      log('Blocked navigation to household page:', details.url);
      chrome.tabs.update(details.tabId, {
        url: 'https://www.netflix.com/browse'
      });
    }
  } catch (e) {
    // Invalid URL, ignore
  }
});

// ──────────────────────────────────────────────
// 3. Intercept completed household verification requests
//    and inject a notification to content script
// ──────────────────────────────────────────────
chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId !== 0) return;

  try {
    const url = new URL(details.url);
    if (!url.hostname.includes('netflix.com')) return;

    // If user somehow lands on unsupported page, auto-redirect to browse
    if (url.pathname === '/unsupported' || url.pathname === '/unsupported/') {
      log('Detected /unsupported page, redirecting to /browse');
      chrome.tabs.update(details.tabId, {
        url: 'https://www.netflix.com/browse'
      });
    }
  } catch (e) {
    // Ignore
  }
}, { url: [{ hostContains: 'netflix.com' }] });

// ──────────────────────────────────────────────
// 4. Dynamic rule management — enable/disable based on user settings
// ──────────────────────────────────────────────
chrome.storage.local.get({ networkEnabled: true }, (items) => {
  if (!items.networkEnabled) {
    // Disable all dynamic rules if network bypass is off
    disableAllRules();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.networkEnabled !== undefined) {
    if (changes.networkEnabled.newValue) {
      enableAllRules();
    } else {
      disableAllRules();
    }
  }
});

async function enableAllRules() {
  try {
    const rules = await chrome.declarativeNetRequest.getSessionRules();
    log('Network-level bypass rules enabled. Static rules active.');
  } catch (e) {
    log('Error enabling rules:', e);
  }
}

async function disableAllRules() {
  try {
    // We can't disable static rules, but we can add session rules that override
    // For now, just log — static rules from rules.json are always active
    log('Note: Static declarativeNetRequest rules remain active.');
  } catch (e) {
    log('Error managing rules:', e);
  }
}

// ──────────────────────────────────────────────
// 5. Handle extension install/update
// ──────────────────────────────────────────────
chrome.runtime.onInstalled.addListener((details) => {
  log('Extension installed/updated:', details.reason);
  
  // Initialize default settings
  chrome.storage.local.get({
    domEnabled: true,
    networkEnabled: true,
    unsupportedRedirectEnabled: true,
    blockedCount: 0
  }, (items) => {
    chrome.storage.local.set(items);
  });
});
