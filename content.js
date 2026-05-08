// Content script - runs on all pages
// Only injects on extension's own pages to avoid conflicts

(function() {
  // Don't run on extension pages
  if (window.location.protocol === 'chrome-extension:' ||
      window.location.protocol === 'moz-extension:') {
    return;
  }

  // The patience.html page handles its own countdown, no need for content script there
  // This script just ensures we don't interfere with extension pages
})();