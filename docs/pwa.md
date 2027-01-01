# PWA

> Status verified against code: 2026-12-29

The client is installable as a Progressive Web App. The manifest is linked in `client/index.html` and the service worker is registered manually in `client/src/main.tsx` (`navigator.serviceWorker.register("/sw.js")`); there is no `vite-plugin-pwa` dependency.

## Assets

- `client/public/manifest.webmanifest`
- `client/public/sw.js`
- `client/public/offline.html`
- `client/public/icon.svg`

## Offline Behavior

The service worker caches the app shell, manifest, icon, and offline page. GET requests are cached opportunistically and fall back to the offline page when no cached response exists.

## Browser Reminders

Browser notification support lives in `client/src/features/notifications/browser-reminders.ts`.

Current reminders run while the app is open:

- Morning summary
- 15 minutes before class
- 5 minutes before class
- Start of class

The module is intentionally isolated so Push API support can replace local timers later. Web Push notifications (background delivery via a push subscription and server) are not implemented; reminders only fire while the app is open in the browser.
