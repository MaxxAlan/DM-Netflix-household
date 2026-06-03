(function() {
  const DEBUG = true;
  function log(...msg) {
    if (DEBUG) console.log('[Player DM Bypass Injection]', ...msg);
  }

  function isEnabled() {
    return localStorage.getItem('player_dm_bypass_network_enabled') !== 'false';
  }

  // ──────────────────────────────────────────────
  // Extended list of household verification keys to intercept
  // ──────────────────────────────────────────────
  const HOUSEHOLD_KEYS = new Set([
    // Original keys
    'verifyHousehold',
    'isHouseholdVerified',
    'householdState',
    'familyVerification',
    // Expanded keys from Netflix API patterns
    'householdStatus',
    'householdVerification',
    'memberVerification',
    'locationVerification',
    'accessVerification',
    'isExtraMember',
    'extraMemberState',
    'extraMemberStatus',
    'clcsStatus',
    'clcsState',
    'clcsVerification',
    'householdToken',
    'verificationStatus',
    'membershipVerification',
    'isLocationVerified',
    'locationState',
    'householdCheck',
    'householdGate',
    'watchTemporarily',
    'temporaryAccess'
  ]);

  // Keys to clean from request bodies (outgoing)
  const REQUEST_STRIP_KEYS = new Set([
    'householdToken',
    'verificationId',
    'verificationToken',
    'householdVerificationToken',
    'clcsToken',
    'locationToken',
    'memberVerificationToken',
    'extraMemberToken'
  ]);

  // Targeted URL patterns — VERY specific household/verification endpoints only
  // CRITICAL: Do NOT match pathEvaluator, shakti, or broad graphql — they handle playback!
  function isTargetUrl(url) {
    if (typeof url !== 'string') return false;
    const lower = url.toLowerCase();
    return (
      lower.includes('/household') ||
      lower.includes('/clcs') ||
      lower.includes('/extramember') ||
      lower.includes('/locationverif') ||
      lower.includes('/memberverification') ||
      lower.includes('householdstatus') ||
      lower.includes('verifyhousehold') ||
      lower.includes('householdsettings')
    );
  }

  // ──────────────────────────────────────────────
  // Deep clean household keys from JSON response objects
  // ──────────────────────────────────────────────
  function cleanObject(obj, depth) {
    if (!obj || typeof obj !== 'object') return false;
    if (depth === undefined) depth = 0;
    if (depth > 20) return false; // Prevent infinite recursion

    let modified = false;

    // Handle arrays
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        if (obj[i] && typeof obj[i] === 'object') {
          if (cleanObject(obj[i], depth + 1)) {
            modified = true;
          }
        }
      }
      return modified;
    }

    for (const key in obj) {
      if (!obj.hasOwnProperty(key)) continue;

      if (HOUSEHOLD_KEYS.has(key)) {
        log('Cleaning household key from response:', key);
        const originalTypename = (obj[key] && typeof obj[key] === 'object') 
          ? obj[key].__typename 
          : undefined;

        obj[key] = {
          status: 'SUCCESS',
          verified: true,
          isVerified: true,
          bypass: true,
          allowed: true,
          state: 'VERIFIED',
          __typename: originalTypename || 'VerifyHouseholdResult'
        };
        modified = true;
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        if (cleanObject(obj[key], depth + 1)) {
          modified = true;
        }
      }
    }

    return modified;
  }

  // ──────────────────────────────────────────────
  // Strip household tokens from outgoing request bodies
  // ──────────────────────────────────────────────
  function cleanRequestBody(body) {
    if (!body || typeof body !== 'string') return body;
    
    try {
      const json = JSON.parse(body);
      let modified = false;

      function stripKeys(obj) {
        if (!obj || typeof obj !== 'object') return;
        if (Array.isArray(obj)) {
          obj.forEach(item => stripKeys(item));
          return;
        }
        for (const key in obj) {
          if (!obj.hasOwnProperty(key)) continue;
          if (REQUEST_STRIP_KEYS.has(key)) {
            log('Stripped household key from request body:', key);
            delete obj[key];
            modified = true;
          } else if (typeof obj[key] === 'object') {
            stripKeys(obj[key]);
          }
        }
      }

      stripKeys(json);
      return modified ? JSON.stringify(json) : body;
    } catch (e) {
      return body;
    }
  }

  // ──────────────────────────────────────────────
  // 1. Intercept Fetch API — both request and response
  // ──────────────────────────────────────────────
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    let url = args[0];
    if (typeof url === 'object' && url.url) url = url.url;
    
    const target = isTargetUrl(typeof url === 'string' ? url : '');
    
    if (target && isEnabled()) {
      log('Intercepting Fetch request:', url);

      // Clean request body if present
      if (args[1] && args[1].body) {
        args[1].body = cleanRequestBody(args[1].body);
      }

      const response = await originalFetch.apply(this, args);
      try {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const responseClone = response.clone();
          let json = await responseClone.json();

          if (cleanObject(json)) {
            log('Returning cleaned Fetch response body');
            return new Response(JSON.stringify(json), {
              status: response.status,
              statusText: response.statusText,
              headers: response.headers
            });
          }
        }
      } catch (e) {
        log('Error processing fetch response:', e);
      }
      return response;
    }
    return originalFetch.apply(this, args);
  };

  // ──────────────────────────────────────────────
  // 2. Intercept XMLHttpRequest — both request and response
  // ──────────────────────────────────────────────
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    this._url = url;
    return originalOpen.apply(this, arguments);
  };

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function(body) {
    const target = this._url && isTargetUrl(this._url);
    
    if (target && isEnabled()) {
      log('Intercepting XHR request:', this._url);

      // Clean request body
      if (body) {
        body = cleanRequestBody(body);
      }
      
      const self = this;
      
      // Override responseText accessor on instance
      let responseTextVal = '';
      Object.defineProperty(self, 'responseText', {
        get: function() {
          return responseTextVal;
        },
        set: function(val) {
          responseTextVal = val;
        },
        configurable: true
      });

      this.addEventListener('readystatechange', function() {
        if (self.readyState === 4 && self.status === 200) {
          try {
            let json = JSON.parse(self.responseText);
            if (cleanObject(json)) {
              log('Injecting modified response text into XHR stream');
              responseTextVal = JSON.stringify(json);
            }
          } catch (e) {
            // Ignore parsing errors for non-JSON XHRs
          }
        }
      });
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
