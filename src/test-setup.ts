/**
 * Node 25 ships its own experimental `localStorage` global, which shadows the
 * one jsdom installs and is inert unless node is given --localstorage-file.
 * CI runs Node 22, where jsdom's wins instead, so without this the save/restore
 * path would be exercised in one place and silently skipped in the other.
 *
 * Installing a plain in-memory Storage keeps the tests honest on both.
 */
class MemoryStorage implements Storage {
  private data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
}

Object.defineProperty(globalThis, 'localStorage', {
  value: new MemoryStorage(),
  configurable: true,
  writable: true,
});
