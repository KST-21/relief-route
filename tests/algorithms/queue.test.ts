import { describe, expect, it } from "vitest";
import { Queue } from "@/algorithms/queue";

describe("Queue (FIFO)", () => {
  it("starts empty", () => {
    const queue = new Queue<number>();
    expect(queue.isEmpty()).toBe(true);
    expect(queue.size()).toBe(0);
    expect(queue.peek()).toBeUndefined();
    expect(queue.dequeue()).toBeUndefined();
  });

  it("enqueues items and reports size", () => {
    const queue = new Queue<string>();
    queue.enqueue("a");
    queue.enqueue("b");
    expect(queue.size()).toBe(2);
    expect(queue.isEmpty()).toBe(false);
  });

  it("peek returns the front item without removing it", () => {
    const queue = new Queue(["first", "second"]);
    expect(queue.peek()).toBe("first");
    expect(queue.peek()).toBe("first");
    expect(queue.size()).toBe(2);
  });

  it("dequeues in first-in, first-out order", () => {
    const queue = new Queue<number>();
    [1, 2, 3, 4].forEach((n) => queue.enqueue(n));
    expect([queue.dequeue(), queue.dequeue(), queue.dequeue(), queue.dequeue()]).toEqual([1, 2, 3, 4]);
    expect(queue.isEmpty()).toBe(true);
  });

  it("preserves FIFO order when enqueue and dequeue interleave", () => {
    const queue = new Queue<number>();
    queue.enqueue(1);
    queue.enqueue(2);
    expect(queue.dequeue()).toBe(1);
    queue.enqueue(3);
    expect(queue.dequeue()).toBe(2);
    expect(queue.dequeue()).toBe(3);
    expect(queue.dequeue()).toBeUndefined();
  });

  it("keeps FIFO order across internal compaction with many items", () => {
    const queue = new Queue<number>();
    const output: number[] = [];
    for (let i = 0; i < 1000; i++) {
      queue.enqueue(i);
      if (i % 3 === 0) output.push(queue.dequeue() as number);
    }
    while (!queue.isEmpty()) output.push(queue.dequeue() as number);
    expect(output).toEqual(Array.from({ length: 1000 }, (_, i) => i));
  });

  it("counts enqueue and dequeue operations", () => {
    const queue = new Queue([1, 2, 3]);
    queue.dequeue();
    expect(queue.operations).toBe(4);
  });
});
