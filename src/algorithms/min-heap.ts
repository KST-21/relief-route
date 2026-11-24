/**
 * Binary Min-Heap (priority queue)
 * ================================
 *
 * Used by Dijkstra's algorithm to repeatedly extract the node with the
 * smallest tentative distance.
 *
 * Stored as an array where, for the element at index i:
 *   parent = ⌊(i - 1) / 2⌋, left child = 2i + 1, right child = 2i + 2
 * Heap property: every parent's priority ≤ its children's priorities.
 *
 * Complexity
 * ----------
 * - push    : O(log n)  (append, then "sift up")
 * - pop     : O(log n)  (move last to root, then "sift down")
 * - peek    : O(1)
 * - size    : O(1)
 *
 * Ties are broken by insertion sequence so that extraction order is
 * deterministic, which makes Dijkstra's output reproducible.
 */
interface HeapEntry<T> {
  value: T;
  priority: number;
  sequence: number;
}

export class MinHeap<T> {
  private heap: HeapEntry<T>[] = [];
  private nextSequence = 0;
  private operationCount = 0;

  push(value: T, priority: number): void {
    this.heap.push({ value, priority, sequence: this.nextSequence++ });
    this.siftUp(this.heap.length - 1);
    this.operationCount++;
  }

  pop(): { value: T; priority: number } | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const last = this.heap.pop() as HeapEntry<T>;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.siftDown(0);
    }
    this.operationCount++;
    return { value: top.value, priority: top.priority };
  }

  peek(): { value: T; priority: number } | undefined {
    const top = this.heap[0];
    return top ? { value: top.value, priority: top.priority } : undefined;
  }

  size(): number {
    return this.heap.length;
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /** Number of push/pop calls (for demo metrics). */
  get operations(): number {
    return this.operationCount;
  }

  private less(i: number, j: number): boolean {
    const a = this.heap[i];
    const b = this.heap[j];
    return a.priority < b.priority || (a.priority === b.priority && a.sequence < b.sequence);
  }

  private swap(i: number, j: number): void {
    [this.heap[i], this.heap[j]] = [this.heap[j], this.heap[i]];
  }

  private siftUp(index: number): void {
    let child = index;
    while (child > 0) {
      const parent = Math.floor((child - 1) / 2);
      if (!this.less(child, parent)) break;
      this.swap(child, parent);
      child = parent;
    }
  }

  private siftDown(index: number): void {
    let parent = index;
    const length = this.heap.length;
    for (;;) {
      const left = 2 * parent + 1;
      const right = left + 1;
      let smallest = parent;
      if (left < length && this.less(left, smallest)) smallest = left;
      if (right < length && this.less(right, smallest)) smallest = right;
      if (smallest === parent) break;
      this.swap(parent, smallest);
      parent = smallest;
    }
  }
}
