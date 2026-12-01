/* RepoFinder service worker — v1.3.1
   Strategy:
   - App shell (same-origin static): cache-first, revalidate in background.
   - Navigations: network-first, fall back to cached shell when offline.
   - GitHub API GETs WITHOUT an Authorization header: network-first with cache
     fallback (small, versioned runtime cache) so recent results survive
     short offline periods. Authenticated responses are NEVER cached.
   - OpenRouter / any other cross-origin POST: network only, never cached.
   - README assets (raw.githubusercontent.com images etc.): stale-while-revalidate.
*/
const VERSION = 'v1.3.1';
const SHELL_CACHE = `rf-shell-${VERSION}`;
const API_CACHE = `rf-api-${VERSION}`;
const ASSET_CACHE = `rf-assets-${VERSION}`;
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
  './favicon-64.png',
  './creator.jpg',
];
const API_CACHE_LIMIT = 60;
const ASSET_CACHE_LIMIT = 80;

self.addEventListener('install', (event) => {
  // Precache one-by-one: a missing or renamed file can never fail the whole
  // install (addAll is atomic), so the shell still caches on partial uploads.
  const precache = async (cache) => {
    for (const asset of SHELL_ASSETS) {
      try {
        const res = await fetch(asset, { cache: 'reload' });
        if (res.ok) await cache.put(asset, res);
        else console.warn('[RF] precache skipped (HTTP ' + res.status + '): ' + asset);
      } catch (err) {
        console.warn('[RF] precache skipped: ' + asset + ' — ' + (err && err.message));
      }
    }
  };
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(precache)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('rf-') && ![SHELL_CACHE, API_CACHE, ASSET_CACHE].includes(k))
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

async function trimCache(name, limit) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length > limit) {
    for (const key of keys.slice(0, keys.length - limit)) await cache.delete(key);
  }
}

function isGitHubApi(url) {
  return url.origin === 'https://api.github.com';
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return; // never cache POSTs (AI calls, etc.)
  const url = new URL(req.url);

  // 1) Navigations → network-first, cached shell fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
        })
    );
    return;
  }

  // 2) Same-origin static → cache-first with background refresh
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const network = fetch(req).then((res) => {
          if (res.ok) cache.put(req, res.clone()).catch(() => {});
          return res;
        }).catch(() => cached || Response.error());
        return cached || network;
      })
    );
    return;
  }

  // 3) GitHub API → network-first, but NEVER cache authenticated responses
  if (isGitHubApi(url)) {
    const hasAuth = !!req.headers.get('authorization');
    if (hasAuth) {
      event.respondWith(fetch(req)); // network only, nothing stored
      return;
    }
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        try {
          const res = await fetch(req);
          if (res.ok && res.headers.get('x-ratelimit-remaining') !== null) {
            cache.put(req, res.clone()).catch(() => {});
            trimCache(API_CACHE, API_CACHE_LIMIT).catch(() => {});
          }
          return res;
        } catch (e) {
          const cached = await cache.match(req);
          if (cached) return cached; // offline: serve last known GitHub data
          throw e;
        }
      })()
    );
    return;
  }

  // 4) Other https assets (README images, avatars) → stale-while-revalidate
  if (url.protocol === 'https:' && /\.(png|jpe?g|gif|webp|svg|ico|woff2?)$/i.test(url.pathname) || /avatars\.githubusercontent\.com|raw\.githubusercontent\.com|github\.com\/.*\/raw\//.test(url.href)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(req);
        const network = fetch(req).then((res) => {
          if (res.ok) cache.put(req, res.clone()).catch(() => {});
          return res;
        }).catch(() => cached || Response.error());
        if (cached) {
          network.then(() => trimCache(ASSET_CACHE, ASSET_CACHE_LIMIT)).catch(() => {});
          return cached;
        }
        return network;
      })()
    );
  }
  // everything else: default network handling
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
