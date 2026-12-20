import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Emits the service worker that makes the game playable offline.
 *
 * The worker precaches the shell, which it can only do once the build has
 * settled on its hashed filenames — so the file list, and a version stamp, are
 * substituted into src/sw.js from here.
 */
function serviceWorker(): Plugin {
  return {
    name: 'minesweep-service-worker',
    apply: 'build',
    // after vite:build-html, or index.html is not in the bundle yet
    enforce: 'post',
    generateBundle(_options, bundle) {
      // files Vite copies across verbatim never appear in the bundle
      const publicDir = join(import.meta.dirname, 'public');
      const copied = readdirSync(publicDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) =>
          join(entry.parentPath, entry.name)
            .slice(publicDir.length + 1)
            .split(sep)
            .join('/'),
        );
      const built = Object.keys(bundle).sort();

      // './' is the page itself, and the fallback for any navigation offline
      const shell = ['./', ...built, ...copied];

      // The stamp has to follow content, not just names: index.html and
      // everything under public/ keep their names from one build to the next,
      // so a list of names alone would leave a stale cache in place.
      const stamp = createHash('sha256').update(shell.join('|'));
      for (const name of built) {
        const file = bundle[name];
        const source = file.type === 'asset' ? file.source : file.code;
        stamp.update(typeof source === 'string' ? source : Buffer.from(source));
      }
      for (const name of copied) {
        stamp.update(readFileSync(join(publicDir, name)));
      }

      const worker = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8');
      // the worker's own logic counts too, or a fix to it keeps the old cache
      stamp.update(worker);

      const source = worker
        .replace('__PRECACHE__', JSON.stringify(shell, null, 2))
        .replace('__VERSION__', JSON.stringify(stamp.digest('hex').slice(0, 12)));

      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  root: import.meta.dirname,
  // GitHub Pages serves this project site under /<repo-name>/
  base: '/Minesweep/',
  cacheDir: './node_modules/.vite/minesweep',

  server: {
    port: 4200,
    host: 'localhost',
  },

  preview: {
    port: 4300,
    host: 'localhost',
  },

  plugins: [react(), tailwindcss(), serviceWorker()],

  build: {
    outDir: './dist/minesweep',
    emptyOutDir: true,
    reportCompressedSize: true,
  },

  test: {
    watch: false,
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],

    reporters: ['default'],
    coverage: {
      reportsDirectory: './coverage/minesweep',
      provider: 'v8',
    },
  },
});
