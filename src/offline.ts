import { useEffect, useState } from 'react';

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

/**
 * Tracks whether the browser thinks it has a network.
 *
 * `navigator.onLine` only promises the other direction of what it sounds like:
 * false means there is definitely no network, true means there is a connection
 * which may still go nowhere. That suits an indicator meant to reassure — it
 * appears only when the browser is sure, and never cries wolf.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);

    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    // the network can drop between the first render and this running
    update();

    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return online;
}
