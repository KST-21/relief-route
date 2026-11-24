import { describe, expect, it } from "vitest";
import {
  AllocationInputError,
  compareStrategies,
  runStrategy,
  type AllocationInput,
  type StrategyResult,
} from "@/algorithms/allocation";
import { demoAllocationInput, resource, shelter } from "../fixtures/demo-input";

const allocatedFor = (result: StrategyResult, shelterCode: string, resourceCode: string) =>
  result.shelters
    .find((entry) => entry.shelterCode === shelterCode)
    ?.lines.find((line) => line.resourceCode === resourceCode)?.allocated ?? 0;

const remaining = (result: StrategyResult, resourceCode: string) =>
  result.resources.find((entry) => entry.resourceCode === resourceCode)?.remainingStock;

/** Removes timing so results can be compared for reproducibility. */
const withoutTiming = (result: StrategyResult) => ({ ...result, durationMs: 0 });

describe("allocation: single resource basics", () => {
  it("fully allocates when stock covers demand", () => {
    const result = runStrategy("REGISTRATION_ORDER", {
      resources: [resource("W", 100)],
      shelters: [shelter("S1", "LOW", 1, { W: 40 })],
    });
    expect(allocatedFor(result, "S1", "W")).toBe(40);
    expect(result.shelters[0].status).toBe("FULL");
    expect(remaining(result, "W")).toBe(60);
  });

  it("partially allocates when stock runs out", () => {
    const result = runStrategy("REGISTRATION_ORDER", {
      resources: [resource("W", 25)],
      shelters: [shelter("S1", "LOW", 1, { W: 40 })],
    });
    expect(allocatedFor(result, "S1", "W")).toBe(25);
    expect(result.shelters[0].lines[0].unmet).toBe(15);
    expect(result.shelters[0].status).toBe("PARTIAL");
    expect(remaining(result, "W")).toBe(0);
  });

  it("allocates nothing when stock is zero", () => {
    const result = runStrategy("URGENCY_FIRST", {
      resources: [resource("W", 0)],
      shelters: [shelter("S1", "CRITICAL", 1, { W: 10 })],
    });
    expect(allocatedFor(result, "S1", "W")).toBe(0);
    expect(result.shelters[0].status).toBe("UNSERVED");
    expect(result.summary.unserved).toBe(1);
    expect(remaining(result, "W")).toBe(0);
  });

  it("serves earlier shelters first when inventory is insufficient", () => {
    const result = runStrategy("REGISTRATION_ORDER", {
      resources: [resource("W", 50)],
      shelters: [
        shelter("S1", "LOW", 1, { W: 30 }),
        shelter("S2", "LOW", 2, { W: 30 }),
        shelter("S3", "LOW", 3, { W: 30 }),
      ],
    });
    expect([allocatedFor(result, "S1", "W"), allocatedFor(result, "S2", "W"), allocatedFor(result, "S3", "W")]).toEqual([
      30, 20, 0,
    ]);
    expect(result.summary).toMatchObject({ fullySatisfied: 1, partiallySatisfied: 1, unserved: 1, totalUnmet: 40 });
  });

  it("marks shelters without requests as NO_REQUEST and excludes them from counts", () => {
    const result = runStrategy("REGISTRATION_ORDER", {
      resources: [resource("W", 10)],
      shelters: [shelter("S1", "LOW", 1, {}), shelter("S2", "LOW", 2, { W: 0 })],
    });
    expect(result.shelters.map((entry) => entry.status)).toEqual(["NO_REQUEST", "NO_REQUEST"]);
    expect(result.summary.sheltersWithRequests).toBe(0);
  });
});

describe("allocation: multiple resources and shelters", () => {
  it("processes each resource independently", () => {
    const result = runStrategy("REGISTRATION_ORDER", {
      resources: [resource("W", 10), resource("F", 100)],
      shelters: [shelter("S1", "LOW", 1, { W: 50, F: 30 }), shelter("S2", "LOW", 2, { W: 5, F: 30 })],
    });
    // Water runs out at S1; food is unaffected by the water shortage.
    expect(allocatedFor(result, "S1", "W")).toBe(10);
    expect(allocatedFor(result, "S2", "W")).toBe(0);
    expect(allocatedFor(result, "S1", "F")).toBe(30);
    expect(allocatedFor(result, "S2", "F")).toBe(30);
    expect(remaining(result, "W")).toBe(0);
    expect(remaining(result, "F")).toBe(40);
  });

  it("reproduces the demo scenario under Registration Order (C-03, A-01, D-04, B-02)", () => {
    const result = runStrategy("REGISTRATION_ORDER", demoAllocationInput());
    expect(result.processingOrder).toEqual(["C-03", "A-01", "D-04", "B-02"]);

    expect(allocatedFor(result, "C-03", "WATER")).toBe(50);
    expect(allocatedFor(result, "A-01", "WATER")).toBe(50);
    expect(allocatedFor(result, "D-04", "WATER")).toBe(0);
    expect(allocatedFor(result, "B-02", "WATER")).toBe(0);

    expect(allocatedFor(result, "B-02", "FOOD")).toBe(40);
    expect(allocatedFor(result, "B-02", "MEDICINE")).toBe(5);

    expect(result.summary).toMatchObject({
      totalRequested: 495,
      totalAllocated: 300,
      totalUnmet: 195,
      fullySatisfied: 1,
      partiallySatisfied: 3,
      unserved: 0,
    });
    expect(result.summary.coverageByUrgency.CRITICAL).toMatchObject({ requested: 170, allocated: 120 });
  });

  it("reproduces the demo scenario under Urgency First (A-01, B-02, C-03, D-04)", () => {
    const result = runStrategy("URGENCY_FIRST", demoAllocationInput());
    expect(result.processingOrder).toEqual(["A-01", "B-02", "C-03", "D-04"]);

    expect(allocatedFor(result, "A-01", "WATER")).toBe(100);
    expect(allocatedFor(result, "B-02", "WATER")).toBe(0);
    expect(allocatedFor(result, "B-02", "FOOD")).toBe(80);
    expect(allocatedFor(result, "C-03", "FOOD")).toBe(20);
    expect(allocatedFor(result, "D-04", "FOOD")).toBe(0);
    expect(allocatedFor(result, "D-04", "MEDICINE")).toBe(5);

    expect(result.shelters.find((entry) => entry.shelterCode === "A-01")?.status).toBe("FULL");
    expect(result.summary.coverageByUrgency.CRITICAL).toMatchObject({ requested: 170, allocated: 170 });
    expect(result.summary.totalAllocated).toBe(300);
  });
});

describe("allocation: priority ordering", () => {
  it("Urgency First serves Critical before earlier-registered Low shelters", () => {
    const input: AllocationInput = {
      resources: [resource("W", 30)],
      shelters: [shelter("LOW-1", "LOW", 1, { W: 30 }), shelter("CRIT-2", "CRITICAL", 2, { W: 30 })],
    };
    const urgency = runStrategy("URGENCY_FIRST", input);
    const registration = runStrategy("REGISTRATION_ORDER", input);
    expect(allocatedFor(urgency, "CRIT-2", "W")).toBe(30);
    expect(allocatedFor(urgency, "LOW-1", "W")).toBe(0);
    expect(allocatedFor(registration, "LOW-1", "W")).toBe(30);
    expect(allocatedFor(registration, "CRIT-2", "W")).toBe(0);
  });

  it("Urgency First keeps registration order among equal urgency", () => {
    const result = runStrategy("URGENCY_FIRST", {
      resources: [resource("W", 15)],
      shelters: [
        shelter("H-1", "HIGH", 1, { W: 10 }),
        shelter("C-2", "CRITICAL", 2, { W: 0 }),
        shelter("H-3", "HIGH", 3, { W: 10 }),
      ],
    });
    expect(result.processingOrder).toEqual(["C-2", "H-1", "H-3"]);
    expect(allocatedFor(result, "H-1", "W")).toBe(10);
    expect(allocatedFor(result, "H-3", "W")).toBe(5);
  });

  it("Registration Order follows registrationOrder even if input array is shuffled", () => {
    const result = runStrategy("REGISTRATION_ORDER", {
      resources: [resource("W", 10)],
      shelters: [shelter("S3", "CRITICAL", 3, { W: 1 }), shelter("S1", "LOW", 1, { W: 1 }), shelter("S2", "HIGH", 2, { W: 1 })],
    });
    expect(result.processingOrder).toEqual(["S1", "S2", "S3"]);
  });
});

describe("allocation: inventory constraints", () => {
  it("never allocates more than stock or demand and never goes negative", () => {
    const input: AllocationInput = {
      resources: [resource("W", 37), resource("F", 5), resource("M", 0)],
      shelters: Array.from({ length: 12 }, (_, i) =>
        shelter(`S${i}`, (["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const)[i % 4], i + 1, {
          W: (i * 7) % 13,
          F: i % 3,
          M: i,
        }),
      ),
    };
    for (const strategy of ["REGISTRATION_ORDER", "URGENCY_FIRST"] as const) {
      const result = runStrategy(strategy, input);
      for (const entry of result.shelters) {
        for (const line of entry.lines) {
          expect(line.allocated).toBeGreaterThanOrEqual(0);
          expect(line.allocated).toBeLessThanOrEqual(line.requested);
          expect(line.allocated).toBeLessThanOrEqual(line.stockBefore);
          expect(line.stockAfter).toBeGreaterThanOrEqual(0);
        }
      }
      for (const summary of result.resources) {
        expect(summary.totalAllocated).toBeLessThanOrEqual(summary.initialStock);
        expect(summary.remainingStock).toBe(summary.initialStock - summary.totalAllocated);
        expect(summary.remainingStock).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("rejects negative requests", () => {
    expect(() =>
      runStrategy("REGISTRATION_ORDER", {
        resources: [resource("W", 10)],
        shelters: [shelter("S1", "LOW", 1, { W: -5 })],
      }),
    ).toThrow(AllocationInputError);
  });

  it("rejects negative or fractional stock", () => {
    expect(() =>
      runStrategy("URGENCY_FIRST", { resources: [resource("W", -1)], shelters: [] }),
    ).toThrow(AllocationInputError);
    expect(() =>
      runStrategy("URGENCY_FIRST", { resources: [resource("W", 1.5)], shelters: [] }),
    ).toThrow(AllocationInputError);
  });

  it("rejects requests for unknown resources and duplicate shelter IDs", () => {
    expect(() =>
      runStrategy("REGISTRATION_ORDER", {
        resources: [resource("W", 10)],
        shelters: [shelter("S1", "LOW", 1, { GHOST: 1 })],
      }),
    ).toThrow(/unknown resource/);
    expect(() =>
      runStrategy("REGISTRATION_ORDER", {
        resources: [resource("W", 10)],
        shelters: [shelter("S1", "LOW", 1, {}), shelter("S1", "LOW", 2, {})],
      }),
    ).toThrow(/Duplicate shelter/);
  });
});

describe("allocation: independence and reproducibility", () => {
  it("does not mutate the caller's input", () => {
    const input = demoAllocationInput();
    const before = structuredClone(input);
    runStrategy("URGENCY_FIRST", input);
    runStrategy("REGISTRATION_ORDER", input);
    expect(input).toEqual(before);
  });

  it("compareStrategies runs each strategy on an identical independent snapshot", () => {
    const input = demoAllocationInput();
    const comparison = compareStrategies(input);
    const standaloneRegistration = runStrategy("REGISTRATION_ORDER", input);
    const standaloneUrgency = runStrategy("URGENCY_FIRST", input);

    expect(withoutTiming(comparison.registrationOrder)).toEqual(withoutTiming(standaloneRegistration));
    expect(withoutTiming(comparison.urgencyFirst)).toEqual(withoutTiming(standaloneUrgency));
    // Both start from the same initial stock.
    expect(comparison.registrationOrder.resources.map((r) => r.initialStock)).toEqual(
      comparison.urgencyFirst.resources.map((r) => r.initialStock),
    );
  });

  it("produces identical results on repeated runs", () => {
    const input = demoAllocationInput();
    const first = runStrategy("URGENCY_FIRST", input);
    const second = runStrategy("URGENCY_FIRST", input);
    expect(withoutTiming(first)).toEqual(withoutTiming(second));
  });

  it("records real operation counts", () => {
    const result = runStrategy("REGISTRATION_ORDER", demoAllocationInput());
    // 4 enqueues + 4 dequeues
    expect(result.operations.queueOperations).toBe(8);
    // 4 shelters × 3 resources, all non-zero requests
    expect(result.operations.allocationSteps).toBe(12);
    expect(result.operations.hashLookups).toBe(4);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });
});
