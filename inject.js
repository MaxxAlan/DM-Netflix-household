(function() {
  const DEBUG = true;
  function log(...msg) {
    if (DEBUG) console.log('[Player DM Bypass Injection]', ...msg);
  }

  function isEnabled() {
    return localStorage.getItem('player_dm_bypass_network_enabled') !== 'false';
  }

  // 1. Intercept Fetch API response JSON stream
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const url = args[0];
    const isTarget = typeof url === 'string' && (url.includes('graphql') || url.includes('shakti') || url.includes('verify'));
    
    if (isTarget && isEnabled()) {
      log('Intercepting Fetch network request to clean potential household flags:', url);
      const response = await originalFetch.apply(this, args);
      try {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const responseClone = response.clone();
          let json = await responseClone.json();
          let modified = false;

          function cleanObject(obj) {
            if (!obj || typeof obj !== 'object') return;
            for (const key in obj) {
              if (obj.hasOwnProperty(key)) {
                if (
                  key === 'verifyHousehold' || 
                  key === 'isHouseholdVerified' || 
                  key === 'householdState' ||
                  key === 'familyVerification'
                ) {
                  log('Cleaning household verification response keys inside JSON:', key);
                  obj[key] = {
                    status: 'SUCCESS',
                    verified: true,
                    isVerified: true,
                    bypass: true,
                    __typename: obj[key]?.__typename || 'VerifyHouseholdResult'
                  };
                  modified = true;
                } else if (typeof obj[key] === 'object') {
                  cleanObject(obj[key]);
                }
              }
            }
          }

          cleanObject(json);

          if (modified) {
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

  // 2. Intercept XMLHttpRequest (XHR) response texts
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    this._url = url;
    return originalOpen.apply(this, arguments);
  };

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function(body) {
    const isTarget = this._url && (this._url.includes('graphql') || this._url.includes('shakti') || this._url.includes('verify'));
    
    if (isTarget && isEnabled()) {
      log('Intercepting XHR network request to clean potential household flags:', this._url);
      
      const self = this;
      
      // Override responseText accessor safely on instance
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
            let modified = false;
            
            function cleanObject(obj) {
              if (!obj || typeof obj !== 'object') return;
              for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                  if (
                    key === 'verifyHousehold' || 
                    key === 'isHouseholdVerified' || 
                    key === 'householdState' ||
                    key === 'familyVerification'
                  ) {
                    log('Cleaning household verification XHR response keys inside JSON:', key);
                    obj[key] = {
                      status: 'SUCCESS',
                      verified: true,
                      isVerified: true,
                      bypass: true,
                      __typename: obj[key]?.__typename || 'VerifyHouseholdResult'
                    };
                    modified = true;
                  } else if (typeof obj[key] === 'object') {
                    cleanObject(obj[key]);
                  }
                }
              }
            }

            cleanObject(json);
            if (modified) {
              log('Injecting modified response text into XHR stream');
              responseTextVal = JSON.stringify(json);
            }
          } catch (e) {
            // Ignore parsing errors for non-JSON XHRs
          }
        }
      });
    }
    return originalSend.apply(this, arguments);
  };
})();
