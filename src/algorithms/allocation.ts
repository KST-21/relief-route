/**
 * Supply Allocation Strategies
 * ============================
 *
 * Two independent strategies distribute limited depot stock to shelters:
 *
 *   A. REGISTRATION_ORDER  – shelters are placed in a FIFO `Queue` in the
 *      order they registered and served one at a time (first come, first
 *      served).
 *
 *   B. URGENCY_FIRST       – shelters are merge-sorted by urgency
 *      (Critical > High > Medium > Low, ties broken by registration order)
 *      and then served in that order.
 *
 * For every shelter, and for every resource INDEPENDENTLY:
 *
 *     allocated   = min(requested, remainingStock)
 *     unmet       = requested - allocated
 *     remaining'  = remaining - allocated
 *
 * Supporting data structures:
 *   - `HashTable` of shelters keyed by shelter code: O(1) record lookup
 *     when the processing order (a list of codes) is consumed.
 *   - `Map<resourceCode, remainingStock>`: O(1) stock lookup/update per
 *     resource, keeping each resource's inventory fully independent.
 *
 * Complexity (S = shelters, R = resources)
 * ----------------------------------------
 *   Registration Order: O(S) enqueue + O(S · R) allocation = O(S · R)
 *   Urgency First     : O(S log S) sort + O(S · R) allocation
 *
 * Purity: the strategy functions never mutate their input. Each run works
 * on its own deep-cloned, frozen copy, so running one strategy can never
 * affect the input of another (required for a fair comparison).
 */
import { HashTable, indexBy } from "@/algorithms/hashing";
import { Queue } from "@/algorithms/queue";
import { compareByRegistration, mergeSort, sortByUrgency } from "@/algorithms/sorting";
import {
  URGENCY_LEVELS,
  type AllocationStrategy,
  type ResourceSnapshot,
  type ShelterSnapshot,
  type UrgencyLevel,
} from "@/types/domain";

export interface AllocationInput {
  resources: readonly ResourceSnapshot[];
  shelters: readonly ShelterSnapshot[];
}

export type SatisfactionStatus = "FULL" | "PARTIAL" | "UNSERVED" | "NO_REQUEST";

export interface AllocationLine {
  resourceId: string;
  resourceCode: string;
  resourceName: string;
  unit: string;
  requested: number;
  allocated: number;
  unmet: number;
  stockBefore: number;
  stockAfter: number;
}

export interface ShelterAllocation {
  shelterId: string;
  shelterCode: string;
  shelterName: string;
  urgency: UrgencyLevel;
  population: number;
  registrationOrder: number;
  /** 1-based position in this strategy's processing order. */
  processingPosition: number;
  lines: AllocationLine[];
  totalRequested: number;
  totalAllocated: number;
  totalUnmet: number;
  status: SatisfactionStatus;
}

export interface ResourceAllocationSummary {
  resourceId: string;
  resourceCode: string;
  resourceName: string;
  unit: string;
  initialStock: number;
  totalRequested: number;
  totalAllocated: number;
  totalUnmet: number;
  remainingStock: number;
  /** allocated / initialStock (0 when initial stock is 0). */
  utilization: number;
  /** allocated / requested (1 when nothing was requested). */
  demandCoverage: number;
}

export interface UrgencyCoverage {
  requested: number;
  allocated: number;
  shelters: number;
}

export interface StrategySummary {
  totalRequested: number;
  totalAllocated: number;
  totalUnmet: number;
  totalInitialStock: number;
  totalRemainingStock: number;
  sheltersWithRequests: number;
  fullySatisfied: number;
  partiallySatisfied: number;
  unserved: number;
  /** totalAllocated / totalInitialStock. */
  utilization: number;
  /** totalAllocated / totalRequested. */
  demandCoverage: number;
  coverageByUrgency: Record<UrgencyLevel, UrgencyCoverage>;
}

export interface StrategyOperations {
  queueOperations: number;
  sortComparisons: number;
  hashLookups: number;
  allocationSteps: number;
}

export interface StrategyResult {
  strategy: AllocationStrategy;
  /** Shelter codes in the order they were processed. */
  processingOrder: string[];
  /** Shelter outcomes in processing order. */
  shelters: ShelterAllocation[];
  resources: ResourceAllocationSummary[];
  summary: StrategySummary;
  operations: StrategyOperations;
  /** Measured wall-clock time of the strategy, in milliseconds. */
  durationMs: number;
}

export interface ComparisonResult {
  registrationOrder: StrategyResult;
  urgencyFirst: StrategyResult;
}

export class AllocationInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AllocationInputError";
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                         */
/* ------------------------------------------------------------------ */

export const runStrategy = (strategy: AllocationStrategy, input: AllocationInput): StrategyResult => {
  // Independent, immutable working copy of the scenario.
  const snapshot = deepFreeze(structuredClone(input) as AllocationInput);
  validateAllocationInput(snapshot);

  const startedAt = now();
  const shelterTable = indexBy(snapshot.shelters, (shelter) => shelter.code);
  const operations: StrategyOperations = {
    queueOperations: 0,
    sortComparisons: 0,
    hashLookups: 0,
    allocationSteps: 0,
  };

  const processingOrder =
    strategy === "REGISTRATION_ORDER"
      ? registrationOrderSequence(snapshot.shelters, operations)
      : urgencyFirstSequence(snapshot.shelters, operations);

  const result = allocateInOrder(strategy, processingOrder, shelterTable, snapshot.resources, operations);
  operations.hashLookups = shelterTable.lookups;
  result.durationMs = roundMs(now() - startedAt);
  return result;
};

/**
 * Runs both strategies against two independent copies of the same input.
 * Neither run can observe or modify the other's data or the caller's input.
 */
export const compareStrategies = (input: AllocationInput): ComparisonResult => {
  const firstSnapshot = structuredClone(input) as AllocationInput;
  const secondSnapshot = structuredClone(input) as AllocationInput;
  return {
    registrationOrder: runStrategy("REGISTRATION_ORDER", firstSnapshot),
    urgencyFirst: runStrategy("URGENCY_FIRST", secondSnapshot),
  };
};

/** Throws `AllocationInputError` describing the first invalid value found. */
export const validateAllocationInput = (input: AllocationInput): void => {
  const resourceCodes = new Set<string>();
  for (const resource of input.resources) {
    if (resourceCodes.has(resource.code)) {
      throw new AllocationInputError(`Duplicate resource ID "${resource.code}"`);
    }
    resourceCodes.add(resource.code);
    if (!isNonNegativeInteger(resource.available)) {
      throw new AllocationInputError(
        `Resource "${resource.code}" has invalid stock ${resource.available}; stock must be a non-negative integer`,
      );
    }
  }

  const shelterCodes = new Set<string>();
  for (const shelter of input.shelters) {
    if (shelterCodes.has(shelter.code)) {
      throw new AllocationInputError(`Duplicate shelter ID "${shelter.code}"`);
    }
    shelterCodes.add(shelter.code);
    for (const [resourceCode, quantity] of Object.entries(shelter.requests)) {
      if (!resourceCodes.has(resourceCode)) {
        throw new AllocationInputError(
          `Shelter "${shelter.code}" requests unknown resource "${resourceCode}"`,
        );
      }
      if (!isNonNegativeInteger(quantity)) {
        throw new AllocationInputError(
          `Shelter "${shelter.code}" has invalid request ${quantity} for "${resourceCode}"; requests must be non-negative integers`,
        );
      }
    }
  }
};

/* ------------------------------------------------------------------ */
/* Processing orders                                                  */
/* ------------------------------------------------------------------ */

/** Strategy A: FIFO queue in registration order. */
const registrationOrderSequence = (
  shelters: readonly ShelterSnapshot[],
  operations: StrategyOperations,
): string[] => {
  // The snapshot contract says shelters are already in registration order;
  // this stable sort guarantees it without changing an already-correct order.
  const { sorted, comparisons } = mergeSort(shelters, compareByRegistration);
  operations.sortComparisons += comparisons;

  const queue = new Queue<string>();
  for (const shelter of sorted) queue.enqueue(shelter.code);

  const order: string[] = [];
  while (!queue.isEmpty()) {
    order.push(queue.dequeue() as string);
  }
  operations.queueOperations = queue.operations;
  return order;
};

/** Strategy B: stable merge sort by urgency, ties by registration order. */
const urgencyFirstSequence = (
  shelters: readonly ShelterSnapshot[],
  operations: StrategyOperations,
): string[] => {
  const { sorted, comparisons } = sortByUrgency(shelters);
  operations.sortComparisons += comparisons;
  return sorted.map((shelter) => shelter.code);
};

/* ------------------------------------------------------------------ */
/* Core allocation loop                                               */
/* ------------------------------------------------------------------ */

const allocateInOrder = (
  strategy: AllocationStrategy,
  processingOrder: string[],
  shelterTable: HashTable<ShelterSnapshot>,
  resources: readonly ResourceSnapshot[],
  operations: StrategyOperations,
): StrategyResult => {
  // Independent stock counter per resource.
  const remainingStock = new Map<string, number>();
  for (const resource of resources) remainingStock.set(resource.code, resource.available);

  const shelterResults: ShelterAllocation[] = [];

  processingOrder.forEach((shelterCode, index) => {
    const shelter = shelterTable.getOrThrow(shelterCode);
    const lines: AllocationLine[] = [];

    for (const resource of resources) {
      const requested = shelter.requests[resource.code] ?? 0;
      if (requested === 0) continue;

      const stockBefore = remainingStock.get(resource.code) ?? 0;
      const allocated = Math.min(requested, stockBefore);
      const stockAfter = stockBefore - allocated;

      assertInvariant(allocated >= 0, "allocation is negative");
      assertInvariant(allocated <= requested, "allocation exceeds demand");
      assertInvariant(allocated <= stockBefore, "allocation exceeds stock");
      assertInvariant(stockAfter >= 0, "inventory became negative");

      remainingStock.set(resource.code, stockAfter);
      operations.allocationSteps++;

      lines.push({
        resourceId: resource.id,
        resourceCode: resource.code,
        resourceName: resource.name,
        unit: resource.unit,
        requested,
        allocated,
        unmet: requested - allocated,
        stockBefore,
        stockAfter,
      });
    }

    const totalRequested = sum(lines.map((line) => line.requested));
    const totalAllocated = sum(lines.map((line) => line.allocated));
    shelterResults.push({
      shelterId: shelter.id,
      shelterCode: shelter.code,
      shelterName: shelter.name,
      urgency: shelter.urgency,
      population: shelter.population,
      registrationOrder: shelter.registrationOrder,
      processingPosition: index + 1,
      lines,
      totalRequested,
      totalAllocated,
      totalUnmet: totalRequested - totalAllocated,
      status: satisfactionStatus(lines.length, totalRequested, totalAllocated),
    });
  });

  const resourceSummaries = resources.map((resource) =>
    summariseResource(resource, shelterResults, remainingStock.get(resource.code) ?? 0),
  );

  return {
    strategy,
    processingOrder,
    shelters: shelterResults,
    resources: resourceSummaries,
    summary: summarise(shelterResults, resourceSummaries),
    operations,
    durationMs: 0,
  };
};

const satisfactionStatus = (lineCount: number, requested: number, allocated: number): SatisfactionStatus => {
  if (lineCount === 0) return "NO_REQUEST";
  if (allocated === requested) return "FULL";
  if (allocated === 0) return "UNSERVED";
  return "PARTIAL";
};

const summariseResource = (
  resource: ResourceSnapshot,
  shelters: ShelterAllocation[],
  remainingStock: number,
): ResourceAllocationSummary => {
  const lines = shelters.flatMap((shelter) =>
    shelter.lines.filter((line) => line.resourceCode === resource.code),
  );
  const totalRequested = sum(lines.map((line) => line.requested));
  const totalAllocated = sum(lines.map((line) => line.allocated));
  assertInvariant(
    resource.available - totalAllocated === remainingStock,
    `stock for ${resource.code} does not balance`,
  );
  return {
    resourceId: resource.id,
    resourceCode: resource.code,
    resourceName: resource.name,
    unit: resource.unit,
    initialStock: resource.available,
    totalRequested,
    totalAllocated,
    totalUnmet: totalRequested - totalAllocated,
    remainingStock,
    utilization: ratio(totalAllocated, resource.available, 0),
    demandCoverage: ratio(totalAllocated, totalRequested, 1),
  };
};

const summarise = (
  shelters: ShelterAllocation[],
  resources: ResourceAllocationSummary[],
): StrategySummary => {
  const totalRequested = sum(resources.map((resource) => resource.totalRequested));
  const totalAllocated = sum(resources.map((resource) => resource.totalAllocated));
  const totalInitialStock = sum(resources.map((resource) => resource.initialStock));

  const coverageByUrgency = Object.fromEntries(
    URGENCY_LEVELS.map((level) => [level, { requested: 0, allocated: 0, shelters: 0 }]),
  ) as Record<UrgencyLevel, UrgencyCoverage>;
  for (const shelter of shelters) {
    if (shelter.status === "NO_REQUEST") continue;
    const bucket = coverageByUrgency[shelter.urgency];
    bucket.requested += shelter.totalRequested;
    bucket.allocated += shelter.totalAllocated;
    bucket.shelters++;
  }

  const countStatus = (status: SatisfactionStatus) =>
    shelters.filter((shelter) => shelter.status === status).length;

  return {
    totalRequested,
    totalAllocated,
    totalUnmet: totalRequested - totalAllocated,
    totalInitialStock,
    totalRemainingStock: sum(resources.map((resource) => resource.remainingStock)),
    sheltersWithRequests: shelters.filter((shelter) => shelter.status !== "NO_REQUEST").length,
    fullySatisfied: countStatus("FULL"),
    partiallySatisfied: countStatus("PARTIAL"),
    unserved: countStatus("UNSERVED"),
    utilization: ratio(totalAllocated, totalInitialStock, 0),
    demandCoverage: ratio(totalAllocated, totalRequested, 1),
    coverageByUrgency,
  };
};

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const assertInvariant = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Allocation invariant violated: ${message}`);
};

const isNonNegativeInteger = (value: number): boolean => {
  return Number.isInteger(value) && value >= 0;
};

const sum = (values: number[]): number => {
  return values.reduce((total, value) => total + value, 0);
};

const ratio = (numerator: number, denominator: number, whenZero: number): number => {
  return denominator === 0 ? whenZero : numerator / denominator;
};

const now = (): number => {
  return globalThis.performance?.now() ?? Date.now();
};

const roundMs = (value: number): number => {
  return Math.round(value * 1000) / 1000;
};

const deepFreeze = <T>(value: T): T => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const nested of Object.values(value)) deepFreeze(nested);
  }
  return value;
};
