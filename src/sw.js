/*
 * Service worker for offline play.
 *
 * The game makes no network calls once it is running — the board lives in
 * memory and the save in localStorage — so everything it needs is the shell
 * itself. That shell is precached on install, which means the game is playable
 * with no network from the second it has been loaded once.
 *
 * The two placeholders are filled in at build time by the serviceWorker()
 * plugin in vite.config.ts, which knows the hashed asset names.
 */

/** Every file the app is built from, relative to this worker's scope. */
const SHELL = __PRECACHE__;

/** Changes whenever the build does, which is what retires the old cache. */
const CACHE = `minesweep-${__VERSION__}`;

/** Webfont for the title. Cached best-effort; the title falls back without it. */
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Bungee&display=swap';

/** Hosts whose responses are worth keeping, beyond our own. */
const CACHEABLE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // the shell must all be there, or there is no point installing
      await cache.addAll(SHELL);
      await cacheFont(cache);
      // play offline from the first load, not the second
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith('minesweep-') && n !== CACHE).map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // only plain reads are cacheable, and the game issues nothing else
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  event.respondWith(serve(request, url));
});

/**
 * Cache first. The built filenames carry a content hash, so a cache hit is
 * never stale — a new build is a new filename, and a new cache.
 */
async function serve(request, url) {
  const cache = await caches.open(CACHE);
  // ignoreVary: a precached response was fetched by the worker, so it carries no
  // Origin header, while the page's own module-script request does — and a
  // server that sends 'Vary: Origin' would otherwise make the two never match
  const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
  if (hit) {
    return hit;
  }

  try {
    const response = await fetch(request);
    if (response.ok && isCacheable(url)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    // offline and not in the cache: a page request can still have the shell
    if (request.mode === 'navigate') {
      const shell = await cache.match(SHELL[0], { ignoreSearch: true, ignoreVary: true });
      if (shell) {
        return shell;
      }
    }
    throw err;
  }
}

function isCacheable(url) {
  return url.origin === self.location.origin || CACHEABLE_HOSTS.includes(url.host);
}

/**
 * Pulls down the font stylesheet and whatever font files it points at.
 *
 * Google serves the stylesheet per user agent, so asking for it from here gets
 * the same font files the page will ask for. Failure is fine: the title just
 * renders in the fallback face.
 */
async function cacheFont(cache) {
  try {
    const css = await fetch(FONT_CSS);
    if (!css.ok) {
      return;
    }

    const text = await css.clone().text();
    await cache.put(FONT_CSS, css);

    const urls = [...text.matchAll(/url\((https:\/\/[^)"']+)\)/g)].map((m) => m[1]);
    await Promise.all(
      urls.map(async (href) => {
        const file = await fetch(href);
        if (file.ok) {
          await cache.put(href, file);
        }
      }),
    );
  } catch {
    // no font, no problem
  }
}
