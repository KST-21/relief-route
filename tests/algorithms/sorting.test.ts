import { describe, expect, it } from "vitest";
import { compareByUrgency, mergeSort, sortByUrgency } from "@/algorithms/sorting";
import type { UrgencyLevel } from "@/types/domain";

const item = (code: string, urgency: UrgencyLevel, registrationOrder: number) => ({
  code,
  urgency,
  registrationOrder,
});

const codes = (items: { code: string }[]) => items.map((entry) => entry.code);

describe("mergeSort", () => {
  it("sorts numbers ascending without mutating the input", () => {
    const input = [5, 3, 9, 1, 4, 1];
    const { sorted } = mergeSort(input, (a, b) => a - b);
    expect(sorted).toEqual([1, 1, 3, 4, 5, 9]);
    expect(input).toEqual([5, 3, 9, 1, 4, 1]);
  });

  it("handles empty and single-element arrays", () => {
    expect(mergeSort([], (a: number, b: number) => a - b).sorted).toEqual([]);
    expect(mergeSort([7], (a, b) => a - b).sorted).toEqual([7]);
  });

  it("is stable: equal keys keep their input order", () => {
    const input = [
      { key: 1, tag: "a" },
      { key: 0, tag: "b" },
      { key: 1, tag: "c" },
      { key: 0, tag: "d" },
    ];
    const { sorted } = mergeSort(input, (a, b) => a.key - b.key);
    expect(sorted.map((entry) => entry.tag)).toEqual(["b", "d", "a", "c"]);
  });

  it("counts comparisons within the n·log2(n) bound", () => {
    const input = Array.from({ length: 64 }, (_, i) => (i * 37) % 64);
    const { comparisons } = mergeSort(input, (a, b) => a - b);
    expect(comparisons).toBeGreaterThan(0);
    expect(comparisons).toBeLessThanOrEqual(64 * 6);
  });
});

describe("urgency ordering", () => {
  it("places Critical before High", () => {
    const { sorted } = sortByUrgency([item("h", "HIGH", 1), item("c", "CRITICAL", 2)]);
    expect(codes(sorted)).toEqual(["c", "h"]);
  });

  it("places High before Medium", () => {
    const { sorted } = sortByUrgency([item("m", "MEDIUM", 1), item("h", "HIGH", 2)]);
    expect(codes(sorted)).toEqual(["h", "m"]);
  });

  it("places Medium before Low", () => {
    const { sorted } = sortByUrgency([item("l", "LOW", 1), item("m", "MEDIUM", 2)]);
    expect(codes(sorted)).toEqual(["m", "l"]);
  });

  it("orders a full mix Critical > High > Medium > Low", () => {
    const { sorted } = sortByUrgency([
      item("low", "LOW", 1),
      item("med", "MEDIUM", 2),
      item("crit", "CRITICAL", 3),
      item("high", "HIGH", 4),
    ]);
    expect(codes(sorted)).toEqual(["crit", "high", "med", "low"]);
  });

  it("preserves registration order for equal urgency", () => {
    const { sorted } = sortByUrgency([
      item("h3", "HIGH", 3),
      item("c2", "CRITICAL", 2),
      item("h1", "HIGH", 1),
      item("h2", "HIGH", 2),
      item("c1", "CRITICAL", 1),
    ]);
    expect(codes(sorted)).toEqual(["c1", "c2", "h1", "h2", "h3"]);
  });

  it("comparator is deterministic and antisymmetric", () => {
    const a = item("a", "HIGH", 1);
    const b = item("b", "HIGH", 2);
    expect(compareByUrgency(a, b)).toBeLessThan(0);
    expect(compareByUrgency(b, a)).toBeGreaterThan(0);
    expect(compareByUrgency(a, a)).toBe(0);
  });
});
