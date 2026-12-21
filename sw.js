/* =============================================================================
 * Service worker — makes the app work fully offline.
 *
 * Strategy: "stale-while-revalidate" for every same-origin GET.
 *   - The cached copy is served instantly (fast launch, works with no signal).
 *   - In the background the network copy is fetched and the cache refreshed,
 *     so a newly deployed version shows up on the NEXT launch.
 *
 * When you deploy changes, bump VERSION below. The browser sees sw.js changed,
 * installs the new worker, pre-caches the new files and deletes old caches.
 * ========================================================================== */
const VERSION = 'v2.3.5';
const CACHE = `networth-${VERSION}`;

// App shell: everything needed to run offline.
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()) // activate the new version right away
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('networth-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Safari refuses to show a navigation response that was redirected
// (e.g. /index.html -> / on Cloudflare Pages). Re-wrap such responses.
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch third-party requests

  const isNav = req.mode === 'navigate';
  // All page navigations map to the single index.html in the cache.
  const key = isNav ? './index.html' : req;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key, { ignoreSearch: true });

    const network = fetch(req)
      .then(async (res) => {
        if (res && res.ok && res.type === 'basic') {
          await cache.put(key, (await clean(res.clone())));
        }
        return res;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(network); // refresh in background
      return isNav ? clean(cached) : cached;
    }
    const res = await network;
    if (res) return isNav ? clean(res) : res;
    if (isNav) {
      const fallback = await cache.match('./index.html');
      if (fallback) return clean(fallback);
    }
    return Response.error();
  })());
});
