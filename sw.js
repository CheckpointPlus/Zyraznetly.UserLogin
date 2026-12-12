/* ZyrazNet PWA service worker. Keeps only the app shell; never caches account/API data. */
'use strict';
const CACHE_NAME = 'zyraznet-shell-v1';
const APP_SHELL = ['./', './icon-192.png', './icon-512.png', './icon-512-maskable.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('zyraznet-shell-') && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  // Only provide a network-first fallback for page navigations on this site.
  // Firebase, Cloudflare Worker, uploads, user data and all API requests stay network-only.
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.mode !== 'navigate') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put('./', response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(request) || await cache.match('./');
      if (cached) return cached;
      return new Response('ZyrazNet is offline. Please reconnect to the internet and reload the app.', {
        status: 503,
        headers: {'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store'}
      });
    }
  })());
});
