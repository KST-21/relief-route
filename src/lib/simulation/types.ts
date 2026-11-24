import type { ShelterAllocation, StrategyResult } from "@/algorithms/allocation";
import type { RouteAnalysis } from "@/lib/simulation/route-analysis";
import type { AllocationStrategy } from "@/types/domain";

/** Shape of `SimulationRun.strategyResults` (per-line data lives in AllocationResult rows). */
export type StoredShelterOutcome = Omit<ShelterAllocation, "lines">;
export type StoredStrategyResult = Omit<StrategyResult, "shelters"> & { shelters: StoredShelterOutcome[] };
export type StoredStrategyResults = Partial<Record<AllocationStrategy, StoredStrategyResult>>;

/** Shape of `SimulationRun.routeMetrics`. */
export type StoredRouteMetrics = Omit<RouteAnalysis, "routes"> & { depotName: string | null };
