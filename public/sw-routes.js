// Loaded by the service worker (see vite.config.ts).
//
// Opts out of Chrome's "ServiceWorkerAutoPreload". In Chrome 143 for Android it
// left installed apps blank when they were opened after being swiped away:
// https://issues.chromium.org/issues/466790291
// Chrome's engineers say this can stay in place whether the feature is on or off.
self.addEventListener('install', (event) => {
  event.addRoutes?.({ condition: { urlPattern: new URLPattern({}) }, source: 'fetch-event' })
})
