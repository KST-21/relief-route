/**
 * Hash Table (keyed record store)
 * ===============================
 *
 * Shelter records are stored in a hash table keyed by shelter ID (the
 * human-readable code such as "A-01"). This gives fast lookups when the
 * allocation and routing algorithms need a shelter's data, instead of
 * scanning an array each time (which would be O(n) per lookup).
 *
 * Implementation: a thin, explicit wrapper around JavaScript's built-in
 * `Map`, which is a hash table. The wrapper adds:
 *   - duplicate-key protection on insert
 *   - "must exist" semantics on update
 *   - operation counting for the demo metrics
 *
 * Complexity (average case, assuming a good hash distribution)
 * ------------------------------------------------------------
 * - insert : O(1)
 * - get    : O(1)
 * - update : O(1)
 * - delete : O(1)
 * - has    : O(1)
 * Worst case for each is O(n) if many keys collide, which is rare
 * for string keys in modern JS engines.
 */
export class DuplicateKeyError extends Error {
  constructor(public readonly key: string) {
    super(`Duplicate key: "${key}" already exists`);
    this.name = "DuplicateKeyError";
  }
}

export class KeyNotFoundError extends Error {
  constructor(public readonly key: string) {
    super(`Key not found: "${key}"`);
    this.name = "KeyNotFoundError";
  }
}

export class HashTable<V> {
  private readonly table = new Map<string, V>();
  private lookupCount = 0;

  constructor(entries: Iterable<readonly [string, V]> = []) {
    for (const [key, value] of entries) this.insert(key, value);
  }

  /** Inserts a new record. Throws `DuplicateKeyError` if the key exists. */
  insert(key: string, value: V): void {
    if (this.table.has(key)) throw new DuplicateKeyError(key);
    this.table.set(key, value);
  }

  /** Returns the record for `key`, or `undefined` if absent. */
  get(key: string): V | undefined {
    this.lookupCount++;
    return this.table.get(key);
  }

  /** Returns the record for `key`, throwing `KeyNotFoundError` if absent. */
  getOrThrow(key: string): V {
    const value = this.get(key);
    if (value === undefined) throw new KeyNotFoundError(key);
    return value;
  }

  /** Replaces an existing record. Throws `KeyNotFoundError` if absent. */
  update(key: string, value: V): void {
    if (!this.table.has(key)) throw new KeyNotFoundError(key);
    this.table.set(key, value);
  }

  /** Removes a record. Returns `true` if something was deleted. */
  delete(key: string): boolean {
    return this.table.delete(key);
  }

  has(key: string): boolean {
    this.lookupCount++;
    return this.table.has(key);
  }

  size(): number {
    return this.table.size;
  }

  keys(): string[] {
    return [...this.table.keys()];
  }

  values(): V[] {
    return [...this.table.values()];
  }

  /** Number of get/has calls (for demo metrics). */
  get lookups(): number {
    return this.lookupCount;
  }
}

/**
 * Builds a hash table from a list, keyed by the given selector.
 * Throws `DuplicateKeyError` if two items share a key.
 */
export const indexBy = <V>(items: Iterable<V>, keyOf: (item: V) => string): HashTable<V> => {
  const table = new HashTable<V>();
  for (const item of items) table.insert(keyOf(item), item);
  return table;
};
