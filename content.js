let domEnabled = true;
let networkEnabled = true;
let unsupportedRedirectEnabled = true;

// ──────────────────────────────────────────────
// 0. Inject CSS immediately to hide modals before JS even runs
//    This is the FASTEST bypass layer — CSS renders before any JS
// ──────────────────────────────────────────────
const bypassCSS = document.createElement('style');
bypassCSS.id = 'player-dm-bypass-css';
bypassCSS.textContent = `
  /* Household verification modals */
  [data-uia="clcsModal"],
  [data-uia="EBI_BORROWER_CREATE_ACCOUNT_OR_SIGNOUT"],
  [data-uia="EBI_MOBILE_WATCH_TEMPORARILY"],
  [data-uia="EBI_MOBILE_SIGNOUT"],
  [data-uia="EBI_EXTRA_MEMBER"],
  [data-uia="nfLoc-modal"],
  [data-uia="clcs-modal"],
  [data-uia="household-modal"],
  [data-uia="interstitial-redirect"],
  [data-uia="nf-modal-background"],
  [data-uia="loc-modal"],
  [data-uia="member-verification-modal"],
  .watch-video--interstitial-scrim,
  .clcs-modal,
  .clcs-overlay,
  .interstitial-full-screen,
  .nf-modal[class*="household"],
  .nf-modal[class*="clcs"],
  .nf-modal[class*="verification"],
  [class*="HouseholdModal"],
  [class*="LocationModal"],
  [class*="MemberVerification"] {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
    z-index: -9999 !important;
    width: 0 !important;
    height: 0 !important;
    overflow: hidden !important;
    position: fixed !important;
    top: -99999px !important;
    left: -99999px !important;
  }

  /* Prevent body scroll lock from modals */
  html.has-modal,
  body.has-modal {
    overflow: auto !important;
    position: relative !important;
  }
`;

// Inject as early as possible (document_start)
(document.head || document.documentElement).appendChild(bypassCSS);

// ──────────────────────────────────────────────
// 1. Retrieve settings from storage and sync to page localStorage
// ──────────────────────────────────────────────
chrome.storage.local.get({
  domEnabled: true,
  networkEnabled: true,
  unsupportedRedirectEnabled: true
}, (items) => {
  domEnabled = items.domEnabled;
  networkEnabled = items.networkEnabled;
  unsupportedRedirectEnabled = items.unsupportedRedirectEnabled;
  
  // Sync to page localStorage so inject.js (MAIN world) can read it
  try {
    localStorage.setItem('player_dm_bypass_network_enabled', networkEnabled);
  } catch (e) {
    console.error('[Player DM Bypass] Failed to sync settings to localStorage:', e);
  }
  
  // Manage CSS injection based on DOM toggle
  updateCSSInjection(domEnabled);
  
  if (domEnabled) {
    removeModals();
    setupMutationObserver();
  }
  
  // Auto-redirect from /unsupported to /browse
  handleUnsupportedPage();
});

// ──────────────────────────────────────────────
// 2. Watch for dynamic setting changes
// ──────────────────────────────────────────────
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.domEnabled !== undefined) {
      domEnabled = changes.domEnabled.newValue;
      updateCSSInjection(domEnabled);
      if (domEnabled) {
        removeModals();
      }
    }
    if (changes.networkEnabled !== undefined) {
      networkEnabled = changes.networkEnabled.newValue;
      try {
        localStorage.setItem('player_dm_bypass_network_enabled', networkEnabled);
      } catch (e) {
        console.error('[Player DM Bypass] Failed to sync setting changes to localStorage:', e);
      }
    }
    if (changes.unsupportedRedirectEnabled !== undefined) {
      unsupportedRedirectEnabled = changes.unsupportedRedirectEnabled.newValue;
    }
  }
});

// ──────────────────────────────────────────────
// 3. CSS injection management
// ──────────────────────────────────────────────
function updateCSSInjection(enabled) {
  const existing = document.getElementById('player-dm-bypass-css');
  if (enabled && !existing) {
    (document.head || document.documentElement).appendChild(bypassCSS);
  } else if (!enabled && existing) {
    existing.remove();
  }
}

// ──────────────────────────────────────────────
// 4. Expanded modal selectors
// ──────────────────────────────────────────────
const MODAL_SELECTORS = [
  // Original selectors
  '[data-uia="clcsModal"]',
  '[data-uia="EBI_BORROWER_CREATE_ACCOUNT_OR_SIGNOUT"]',
  '[data-uia="EBI_MOBILE_WATCH_TEMPORARILY"]',
  '[data-uia="EBI_MOBILE_SIGNOUT"]',
  '.watch-video--interstitial-scrim',
  '[data-uia="nf-modal-background"]',
  // New selectors for expanded coverage
  '[data-uia="EBI_EXTRA_MEMBER"]',
  '[data-uia="nfLoc-modal"]',
  '[data-uia="clcs-modal"]',
  '[data-uia="household-modal"]',
  '[data-uia="interstitial-redirect"]',
  '[data-uia="loc-modal"]',
  '[data-uia="member-verification-modal"]',
  '.clcs-modal',
  '.clcs-overlay',
  '.interstitial-full-screen',
  '[class*="HouseholdModal"]',
  '[class*="LocationModal"]',
  '[class*="MemberVerification"]'
];

// ──────────────────────────────────────────────
// 5. Modal removal with smart button clicking
// ──────────────────────────────────────────────
function removeModals() {
  if (!domEnabled) return;

  let removedAny = false;
  let modalFound = false;

  // Auto-click helpful buttons (Watch temporarily, Continue, etc.)
  const modalContainers = document.querySelectorAll('[data-uia="clcsModal"], .nf-modal, [data-uia*="EBI_"], [class*="household"], [class*="clcs"]');
  modalContainers.forEach(container => {
    const buttons = container.querySelectorAll('button, a[role="button"]');
    buttons.forEach(btn => {
      const text = btn.textContent.trim().toLowerCase();
      const uia = btn.getAttribute('data-uia') || '';
      if (
        uia === 'EBI_MOBILE_WATCH_TEMPORARILY' ||
        text.includes('xem tạm thời') ||
        text.includes('xem tam thoi') ||
        text.includes('watch temporarily') ||
        text.includes('continue watching') ||
        text.includes('tiếp tục xem') ||
        text.includes('tiep tuc xem')
      ) {
        console.log('[Player DM Bypass] Auto-clicking bypass button:', text || uia);
        btn.click();
      }
    });
  });

  // Remove modal nodes from the DOM
  MODAL_SELECTORS.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    elements.forEach(element => {
      let target = element;
      let parent = element.parentElement;
      
      modalFound = true;

      // Walk up to find topmost modal wrapper, but protect the player
      while (parent && parent !== document.body) {
        if (
          parent.classList.contains('player') || 
          parent.querySelector('.player') || 
          parent.querySelector('video') || 
          parent.id === 'appMountPoint'
        ) {
          break;
        }
        if (
          parent.getAttribute('data-no-focus-lock') === 'true' || 
          parent.classList.contains('nf-modal') ||
          parent.classList.contains('interstitial-full-screen') ||
          parent.classList.contains('clcs-modal') ||
          parent.classList.contains('clcs-overlay')
        ) {
          target = parent;
        }
        parent = parent.parentElement;
      }

      if (target && target.parentNode) {
        target.parentNode.removeChild(target);
        removedAny = true;
        console.log(`[Player DM Bypass] Removed modal: ${selector}`);
      }
    });
  });

  if (removedAny) {
    restoreScroll();
    incrementBlockedCounter();
  }
}

// ──────────────────────────────────────────────
// 6. Scroll restoration
// ──────────────────────────────────────────────
function restoreScroll() {
  try {
    document.documentElement.style.setProperty('overflow', 'auto', 'important');
    document.body.style.setProperty('overflow', 'auto', 'important');
    document.documentElement.style.setProperty('position', 'relative', 'important');
    document.body.style.setProperty('position', 'relative', 'important');
    
    document.body.classList.remove('has-modal');
    document.body.classList.remove('netflix-sans-font-loaded');
    document.body.classList.remove('dm-sans-font-loaded');
    document.body.classList.remove('player-dm-sans-font-loaded');
  } catch (e) {
    console.error('[Player DM Bypass] Scroll recovery failed:', e);
  }
}

// ──────────────────────────────────────────────
// 7. Blocked counter
// ──────────────────────────────────────────────
function incrementBlockedCounter() {
  chrome.storage.local.get({ blockedCount: 0 }, (res) => {
    chrome.storage.local.set({ blockedCount: res.blockedCount + 1 });
  });
}

// ──────────────────────────────────────────────
// 8. Handle /unsupported page auto-redirect
// ──────────────────────────────────────────────
function handleUnsupportedPage() {
  try {
    const path = window.location.pathname;
    if (path === '/unsupported' || path === '/unsupported/') {
      console.log('[Player DM Bypass] On /unsupported page, redirecting to /browse');
      window.location.replace('https://www.netflix.com/browse');
    }
  } catch (e) {
    // Ignore
  }
}

// ──────────────────────────────────────────────
// 9. MutationObserver with throttle for performance
// ──────────────────────────────────────────────
let mutationThrottleTimer = null;

function setupMutationObserver() {
  const observer = new MutationObserver((mutations) => {
    if (!domEnabled) return;
    
    let shouldCheck = false;
    for (const mutation of mutations) {
      if (mutation.addedNodes.length > 0) {
        // Quick check if any added node might be a modal
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const uia = node.getAttribute && node.getAttribute('data-uia');
            const cls = node.className || '';
            if (
              (uia && (uia.includes('clcs') || uia.includes('EBI') || uia.includes('modal') || uia.includes('household'))) ||
              (typeof cls === 'string' && (cls.includes('modal') || cls.includes('interstitial') || cls.includes('clcs') || cls.includes('household')))
            ) {
              shouldCheck = true;
              break;
            }
            // Also check children
            if (node.querySelector && node.querySelector('[data-uia*="clcs"], [data-uia*="EBI"], .nf-modal, [class*="household"]')) {
              shouldCheck = true;
              break;
            }
          }
        }
        if (shouldCheck) break;
      }
    }
    
    if (shouldCheck) {
      // Throttle to avoid excessive DOM operations
      if (mutationThrottleTimer) clearTimeout(mutationThrottleTimer);
      mutationThrottleTimer = setTimeout(removeModals, 50);
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
}

// ──────────────────────────────────────────────
// 10. Initial cleanup triggers
// ──────────────────────────────────────────────
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', removeModals);
} else {
  removeModals();
}
window.addEventListener('load', removeModals);

// Polling fallback — less frequent since MutationObserver is smarter now
setInterval(removeModals, 2000);
