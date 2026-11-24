/**
 * FIFO Queue
 * ==========
 *
 * Used by the "Registration Order" allocation strategy: shelters are
 * enqueued in the order they registered and dequeued one at a time.
 *
 * Implementation: a backing array plus a moving `head` index.
 *
 * A naive queue built on `Array.prototype.shift()` is O(n) per dequeue,
 * because every remaining element must be moved one slot to the left.
 * Here, dequeue only reads `items[head]` and increments `head`, so no
 * elements move.
 *
 * Complexity
 * ----------
 * - enqueue  : O(1) amortised (array push; occasional growth)
 * - dequeue  : O(1) amortised (index increment; occasional compaction)
 * - peek     : O(1)
 * - isEmpty  : O(1)
 * - size     : O(1)
 * - space    : O(n)
 *
 * To stop the array growing forever, consumed slots are discarded once
 * they make up more than half of the backing array. Each element is moved
 * by compaction at most once per "half", so the cost stays amortised O(1).
 */
export class Queue<T> {
  private items: T[] = [];
  private head = 0;

  /** Number of enqueue/dequeue calls performed (for demo metrics). */
  private operationCount = 0;

  constructor(initialItems: Iterable<T> = []) {
    for (const item of initialItems) this.enqueue(item);
  }

  enqueue(item: T): void {
    this.items.push(item);
    this.operationCount++;
  }

  /** Removes and returns the front item, or `undefined` if empty. */
  dequeue(): T | undefined {
    if (this.isEmpty()) return undefined;
    const item = this.items[this.head];
    // Release the reference so it can be garbage collected.
    this.items[this.head] = undefined as unknown as T;
    this.head++;
    this.operationCount++;
    this.compactIfNeeded();
    return item;
  }

  /** Returns the front item without removing it, or `undefined` if empty. */
  peek(): T | undefined {
    return this.isEmpty() ? undefined : this.items[this.head];
  }

  isEmpty(): boolean {
    return this.size() === 0;
  }

  size(): number {
    return this.items.length - this.head;
  }

  /** Snapshot of the queue contents from front to back (O(n)). */
  toArray(): T[] {
    return this.items.slice(this.head);
  }

  get operations(): number {
    return this.operationCount;
  }

  private compactIfNeeded(): void {
    if (this.head === this.items.length) {
      // Queue fully drained: reset cheaply.
      this.items = [];
      this.head = 0;
    } else if (this.head > 32 && this.head * 2 > this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }
  }
}
