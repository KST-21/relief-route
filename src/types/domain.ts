/**
 * Plain domain types shared by algorithms, services and UI.
 *
 * These types intentionally do not depend on Prisma so that the DSA
 * implementations in `src/algorithms` can be tested in isolation.
 */

export const URGENCY_LEVELS = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

/** Higher value = higher priority. Critical is the most urgent. */
export const URGENCY_PRIORITY: Readonly<Record<UrgencyLevel, number>> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export const URGENCY_LABEL: Readonly<Record<UrgencyLevel, string>> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const STRATEGIES = ["REGISTRATION_ORDER", "URGENCY_FIRST"] as const;
export type AllocationStrategy = (typeof STRATEGIES)[number];

export const STRATEGY_LABEL: Readonly<Record<AllocationStrategy, string>> = {
  REGISTRATION_ORDER: "Registration Order",
  URGENCY_FIRST: "Urgency First",
};

export const RUN_MODES = ["REGISTRATION_ORDER", "URGENCY_FIRST", "COMPARISON"] as const;
export type RunMode = (typeof RUN_MODES)[number];

export const RUN_MODE_LABEL: Readonly<Record<RunMode, string>> = {
  REGISTRATION_ORDER: "Registration Order",
  URGENCY_FIRST: "Urgency First",
  COMPARISON: "Strategy Comparison",
};

/* ------------------------------------------------------------------ */
/* Scenario snapshot (immutable input to a simulation run)            */
/* ------------------------------------------------------------------ */

export interface ResourceSnapshot {
  id: string;
  code: string;
  name: string;
  unit: string;
  /** Depot stock at the moment the snapshot was captured. */
  available: number;
}

export interface ShelterSnapshot {
  id: string;
  code: string;
  name: string;
  population: number;
  urgency: UrgencyLevel;
  /** Monotonic registration sequence number (1 = registered first). */
  registrationOrder: number;
  registeredAt: string;
  nodeId: string;
  /** Requested quantity keyed by resource code. Missing key = 0. */
  requests: Record<string, number>;
}

export type NodeKind = "DEPOT" | "SHELTER";

export interface GraphNodeSnapshot {
  id: string;
  label: string;
  kind: NodeKind;
}

export interface RoadSnapshot {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  travelTime: number;
  blocked: boolean;
}

export interface ScenarioSnapshot {
  scenarioId: string | null;
  scenarioName: string;
  capturedAt: string;
  depot: { id: string; name: string; nodeId: string } | null;
  resources: ResourceSnapshot[];
  /** Ordered by registrationOrder ascending. */
  shelters: ShelterSnapshot[];
  nodes: GraphNodeSnapshot[];
  roads: RoadSnapshot[];
}
