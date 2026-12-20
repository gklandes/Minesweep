import { existsSync, readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './offline';

const BASE = import.meta.env.BASE_URL;

/** Puts a fake `navigator.serviceWorker` in place; jsdom has none. */
function stubRegister(register: (...args: unknown[]) => unknown): void {
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { register },
    configurable: true,
  });
}

function removeServiceWorker(): void {
  Object.defineProperty(navigator, 'serviceWorker', {
    value: undefined,
    configurable: true,
  });
  // `'serviceWorker' in navigator` has to come out false
  delete (navigator as unknown as Record<string, unknown>).serviceWorker;
}

afterEach(() => {
  removeServiceWorker();
  vi.restoreAllMocks();
});

describe('registerServiceWorker', () => {
  it('registers the worker at the path the app is served from', async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(registration);
    stubRegister(register);

    await expect(registerServiceWorker()).resolves.toBe(registration);
    expect(register).toHaveBeenCalledWith(`${BASE}sw.js`, { scope: BASE });
  });

  it('does nothing where service workers are unavailable', async () => {
    removeServiceWorker();

    await expect(registerServiceWorker()).resolves.toBeNull();
  });

  it('keeps quiet when registration fails', async () => {
    stubRegister(vi.fn().mockRejectedValue(new Error('no worker for you')));

    await expect(registerServiceWorker()).resolves.toBeNull();
  });
});

describe('the web app manifest', () => {
  const dir = join(import.meta.dirname, '..', 'public');
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8'));

  it('points at icons that are actually shipped', () => {
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      expect(existsSync(join(dir, icon.src))).toBe(true);
    }
  });

  it('stays relative to whatever path the app is served from', () => {
    // the site lives under /Minesweep/ on Pages; absolute paths would break it
    expect(manifest.start_url).toBe('.');
    expect(manifest.scope).toBe('.');
  });
});

describe('the service worker source', () => {
  const source = readFileSync(join(import.meta.dirname, 'sw.js'), 'utf8');

  it('keeps the placeholders the build fills in', () => {
    // renaming either one leaves a worker that cannot parse, and offline play
    // then fails silently — the build substitutes both by name
    expect(source).toContain('__PRECACHE__');
    expect(source).toContain('__VERSION__');
  });

  it('parses once those are filled in', () => {
    const filled = source.replace('__PRECACHE__', '["./"]').replace('__VERSION__', '"test"');

    // compiled, not run: the worker's globals do not exist here
    expect(() => new Script(filled)).not.toThrow();
  });
});
