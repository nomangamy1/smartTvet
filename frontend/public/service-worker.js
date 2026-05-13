/*
 * Minimal no-op service worker.
 *
 * This file exists to prevent 404 errors when the client or hosting environment
 * requests /service-worker.js.
 *
 * It intentionally does not cache assets.
 */

self.addEventListener('install', (event) => {
  // Activate immediately.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Take control of pages immediately.
  event.waitUntil(self.clients.claim());
});

