/**
 * Registers the service worker that keeps the game playable offline.
 *
 * There is no sw.js on a dev server — the build emits it — so the caller
 * guards this with `import.meta.env.PROD`.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    return null;
  }

  // the worker sits at the base the app is served from, which is also its scope
  const base = import.meta.env.BASE_URL;

  try {
    return await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
  } catch {
    // offline play is a bonus; the game needs nothing from the network to run
    return null;
  }
}
