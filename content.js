let domEnabled = true;
let networkEnabled = true;
let unsupportedRedirectEnabled = true;

// Retrieve settings from local storage and sync to page localStorage
chrome.storage.local.get({
  domEnabled: true,
  networkEnabled: true,
  unsupportedRedirectEnabled: true
}, (items) => {
  domEnabled = items.domEnabled;
  networkEnabled = items.networkEnabled;
  unsupportedRedirectEnabled = items.unsupportedRedirectEnabled;
  
  // Sync to page localStorage so inject.js (running in the MAIN world) can read it synchronously
  try {
    localStorage.setItem('player_dm_bypass_network_enabled', networkEnabled);
  } catch (e) {
    console.error('[Player DM Bypass] Failed to sync settings to localStorage:', e);
  }
  
  if (domEnabled) {
    removeModals();
    setupMutationObserver();
  }
});

// Watch for setting changes dynamically
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.domEnabled !== undefined) {
      domEnabled = changes.domEnabled.newValue;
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

// Selectors that identify Player DM household/interstitial overlay elements
const MODAL_SELECTORS = [
  '[data-uia="clcsModal"]',
  '[data-uia="EBI_BORROWER_CREATE_ACCOUNT_OR_SIGNOUT"]',
  '[data-uia="EBI_MOBILE_WATCH_TEMPORARILY"]',
  '[data-uia="EBI_MOBILE_SIGNOUT"]',
  '.watch-video--interstitial-scrim',
  '[data-uia="nf-modal-background"]'
];

function removeModals() {
  if (!domEnabled) return;

  let removedAny = false;
  let modalFound = false;

  // 1. Auto-click helpful buttons (like 'Watch temporarily') before deletion
  const modalContainer = document.querySelector('[data-uia="clcsModal"], .nf-modal');
  if (modalContainer) {
    const buttons = modalContainer.querySelectorAll('button');
    buttons.forEach(btn => {
      const text = btn.textContent.trim().toLowerCase();
      const uia = btn.getAttribute('data-uia');
      if (
        uia === 'EBI_MOBILE_WATCH_TEMPORARILY' ||
        text.includes('xem tạm thời') ||
        text.includes('xem tam thoi') ||
        text.includes('watch temporarily')
      ) {
        console.log('[Player DM Bypass] Simulating click on "Watch temporarily" button to register temporary access state...');
        btn.click();
      }
    });
  }

  // 2. Remove modal nodes from the DOM
  MODAL_SELECTORS.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    elements.forEach(element => {
      let target = element;
      let parent = element.parentElement;
      
      modalFound = true;

      // Find the topmost container wrapper of the modal, but do not exit or destroy the player
      while (parent && parent !== document.body) {
        // Stop walking up if we hit the player or anything that wraps it to prevent deletion of main player container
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
          parent.classList.contains('interstitial-full-screen')
        ) {
          target = parent;
        }
        parent = parent.parentElement;
      }

      if (target && target.parentNode) {
        target.parentNode.removeChild(target);
        removedAny = true;
        console.log(`[Player DM Bypass] Removed modal element matching selector: ${selector}`);
      }
    });
  });

  if (removedAny) {
    restoreScroll();
    incrementBlockedCounter();
  }

  // 3. Auto-redirect to unsupported path if option is enabled and modal was found
  if (modalFound && unsupportedRedirectEnabled && !window.location.pathname.includes('/unsupported')) {
    console.log('[Player DM Bypass] Household block detected. Redirecting to /unsupported path for seamless bypass...');
    window.location.href = 'https://www.netflix.com/unsupported';
  }
}

function restoreScroll() {
  try {
    // Override Player DM overflow lock stylesheets
    document.documentElement.style.setProperty('overflow', 'auto', 'important');
    document.body.style.setProperty('overflow', 'auto', 'important');
    document.documentElement.style.setProperty('position', 'relative', 'important');
    document.body.style.setProperty('position', 'relative', 'important');
    
    // Clear lock utility classes
    document.body.classList.remove('has-modal');
    document.body.classList.remove('netflix-sans-font-loaded');
    document.body.classList.remove('dm-sans-font-loaded');
    document.body.classList.remove('player-dm-sans-font-loaded');
  } catch (e) {
    console.error('[Player DM Bypass] Scroll recovery failed:', e);
  }
}

function incrementBlockedCounter() {
  chrome.storage.local.get({ blockedCount: 0 }, (res) => {
    chrome.storage.local.set({ blockedCount: res.blockedCount + 1 });
  });
}

function setupMutationObserver() {
  const observer = new MutationObserver((mutations) => {
    if (!domEnabled) return;
    
    let shouldCheck = false;
    for (const mutation of mutations) {
      if (mutation.addedNodes.length > 0) {
        shouldCheck = true;
        break;
      }
    }
    if (shouldCheck) {
      removeModals();
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
}

// Trigger initial cleanup loops
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', removeModals);
} else {
  removeModals();
}
window.addEventListener('load', removeModals);

// Polling interval fallback for highly dynamic React context changes
setInterval(removeModals, 1000);
