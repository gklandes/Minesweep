import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const publicDir = join(root, 'public');

describe('icon.svg', () => {
  const source = readFileSync(join(publicDir, 'icon.svg'), 'utf8');

  it('is valid XML', () => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');

    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.documentElement.tagName).toBe('svg');
  });

  it('is square, so it scales to any icon slot', () => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    const [, , width, height] = (doc.documentElement.getAttribute('viewBox') ?? '')
      .split(/\s+/)
      .map(Number);

    expect(width).toBe(height);
  });
});

describe('favicon.ico', () => {
  const ico = readFileSync(join(publicDir, 'favicon.ico'));

  /** The directory an ICO opens with: a 6-byte header, then 16 bytes each. */
  function entries(): { width: number; height: number; size: number; offset: number }[] {
    const count = ico.readUInt16LE(4);
    return Array.from({ length: count }, (_, i) => {
      const at = 6 + i * 16;
      return {
        // a zero in the size byte is how an ICO writes 256
        width: ico.readUInt8(at) || 256,
        height: ico.readUInt8(at + 1) || 256,
        size: ico.readUInt32LE(at + 8),
        offset: ico.readUInt32LE(at + 12),
      };
    });
  }

  it('is an icon file, not something else with the name', () => {
    expect(ico.readUInt16LE(0)).toBe(0); // reserved
    expect(ico.readUInt16LE(2)).toBe(1); // 1 = icon, 2 = cursor
  });

  it('carries the sizes a browser picks from', () => {
    expect(entries().map((e) => e.width)).toEqual([16, 32, 48]);
    expect(entries().every((e) => e.width === e.height)).toBe(true);
  });

  it('points at image data that is really there', () => {
    for (const entry of entries()) {
      expect(entry.size).toBeGreaterThan(0);
      expect(entry.offset + entry.size).toBeLessThanOrEqual(ico.length);

      // each entry holds a PNG, which starts with a fixed 8-byte signature
      const png = ico.subarray(entry.offset, entry.offset + 8);
      expect([...png]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    }
  });

  it('accounts for every byte in the file', () => {
    const last = entries().at(-1);
    expect(last && last.offset + last.size).toBe(ico.length);
  });
});

describe('the page head', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');

  it('offers both icons, so a browser can take whichever it reads', () => {
    expect(html).toContain('href="/favicon.ico"');
    expect(html).toContain('href="/icon.svg"');
  });
});
