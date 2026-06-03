(function() {
  const DEBUG = true;
  function log(...msg) {
    if (DEBUG) console.log('[Player DM Bypass Injection]', ...msg);
  }

  function isEnabled() {
    return localStorage.getItem('player_dm_bypass_network_enabled') !== 'false';
  }

  // ──────────────────────────────────────────────
  // Household verification bypass logic
  // Intercept and block/strip GraphQL and CLCS requests that check household status
  // ──────────────────────────────────────────────
  const HOUSEHOLD_MARKERS = [
    'household',
    'in-home',
    'inhome',
    'setlocationcontext',
    'householdstatus',
    'updatememberstate',
    'memberstatus',
    'verifyhousehold',
    'ishouseholdverified',
    'familyverification',
    'locationverification',
    'memberverification'
  ];

  function shouldIntercept(url) {
    if (typeof url !== 'string') return false;
    const lower = url.toLowerCase();
    // NEVER intercept shakti or pathevaluator - they are core playback APIs!
    if (lower.includes('shakti') || lower.includes('pathevaluator')) {
      return false;
    }
    return lower.includes('/graphql') || lower.includes('/clcs');
  }

  function containsHouseholdData(text) {
    if (!text) return false;
    const lower = text.toLowerCase();
    return HOUSEHOLD_MARKERS.some(marker => lower.includes(marker));
  }

  // ──────────────────────────────────────────────
  // 1. Intercept Fetch API — both request and response
  // ──────────────────────────────────────────────
  const originalFetch = window.fetch;
  window.fetch = function(...args) {
    let url = args[0];
    if (typeof url === 'object' && url.url) url = url.url;
    if (typeof url === 'object' && url.href) url = url.href;
    
    if (shouldIntercept(url) && isEnabled()) {
      const init = args[1];
      const reqBody = (init && init.body) ? init.body : '';
      
      if (typeof reqBody === 'string' && containsHouseholdData(reqBody)) {
        log('Blocked household fetch request (body match):', url);
        return Promise.reject(new TypeError('Failed to fetch'));
      }

      return originalFetch.apply(this, args).then(response => {
        const clone = response.clone();
        return clone.text().then(body => {
          if (containsHouseholdData(body)) {
            log('Stripped household data from fetch response:', url);
            return new Response('{"data":{}}', {
              status: 200,
              statusText: 'OK',
              headers: { 'Content-Type': 'application/json' }
            });
          }
          return response;
        }).catch(() => response);
      });
    }
    return originalFetch.apply(this, args);
  };

  // ──────────────────────────────────────────────
  // 2. Intercept XMLHttpRequest — both request and response
  // ──────────────────────────────────────────────
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    this._url = typeof url === 'string' ? url : '';
    this._body = '';
    return originalOpen.apply(this, arguments);
  };

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function(body) {
    if (this._url && shouldIntercept(this._url) && isEnabled()) {
      this._body = typeof body === 'string' ? body : '';

      if (containsHouseholdData(this._body)) {
        log('Blocked household XHR request (body match):', this._url);
        // Block the request by not sending it, or just fail/abort
        return; 
      }

      const self = this;
      const interceptor = function() {
        try {
          const respText = self.responseText || '';
          if (containsHouseholdData(respText)) {
            log('Stripped household data from XHR response:', self._url);
            Object.defineProperty(self, 'responseText', {
              value: '{"data":{}}', writable: true, configurable: true
            });
            Object.defineProperty(self, 'response', {
              value: '{"data":{}}', writable: true, configurable: true
            });
          }
        } catch (e) {
          // Ignore
        }
      };
      this.addEventListener('load', interceptor, { once: true, capture: true });
    }
    return originalSend.call(this, body);
  };

  // ──────────────────────────────────────────────
  // 3. Override History API to prevent household redirects
  // ──────────────────────────────────────────────
  const BLOCKED_PATHS = [
    '/householdsettings',
    '/account/household',
    '/account/extra-member',
    '/account/member-verification',
    '/clcs/'
  ];

  function isBlockedPath(url) {
    try {
      const parsed = new URL(url, window.location.origin);
      const path = parsed.pathname.toLowerCase();
      return BLOCKED_PATHS.some(blocked => path.includes(blocked));
    } catch (e) {
      return false;
    }
  }

  const originalPushState = history.pushState;
  history.pushState = function(state, title, url) {
    if (url && isEnabled() && isBlockedPath(url)) {
      log('Blocked pushState to household page:', url);
      return; // Silently block the navigation
    }
    return originalPushState.apply(this, arguments);
  };

  const originalReplaceState = history.replaceState;
  history.replaceState = function(state, title, url) {
    if (url && isEnabled() && isBlockedPath(url)) {
      log('Blocked replaceState to household page:', url);
      return; // Silently block the navigation
    }
    return originalReplaceState.apply(this, arguments);
  };

  // ──────────────────────────────────────────────
  // 4. Override window.location assignments for household URLs
  // ──────────────────────────────────────────────
  try {
    let currentHref = window.location.href;
    
    // Monitor location changes via a polling approach
    // (direct location overrides are restricted by browsers)
    setInterval(() => {
      if (!isEnabled()) return;
      const newHref = window.location.href;
      if (newHref !== currentHref) {
        currentHref = newHref;
        if (isBlockedPath(newHref)) {
          log('Detected redirect to household page, bouncing back to /browse');
          window.location.replace('https://www.netflix.com/browse');
        }
      }
    }, 500);
  } catch (e) {
    log('Location monitor setup error:', e);
  }

  log('Injection layer loaded — intercepting', HOUSEHOLD_KEYS.size, 'household keys');
})();
