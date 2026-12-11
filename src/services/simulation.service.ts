import "server-only";
import { compareStrategies, runStrategy, type StrategyResult } from "@/algorithms/allocation";
import { prisma } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import { analyseRoutes } from "@/lib/simulation/route-analysis";
import type { StoredRouteMetrics, StoredStrategyResult, StoredStrategyResults } from "@/lib/simulation/types";
import { runSimulationSchema } from "@/lib/validations/schemas";
import type { AllocationStrategy, RunMode, ScenarioSnapshot } from "@/types/domain";
import { assertSimulatable, captureScenarioSnapshot } from "@/services/scenario.service";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Executes a simulation and persists it.
 *
 * 1. Capture one immutable snapshot of the scenario.
 * 2. Run the selected strategy, or both on independent copies (COMPARISON).
 * 3. Run Dijkstra on the snapshot's road network.
 * 4. Save the run, its allocation lines and its routes in one transaction.
 *
 * The live scenario (inventory, requests) is never modified: simulations
 * are what-if experiments.
 */
export const runSimulation = async (depotId: string, input: { mode: RunMode }) => {
  const { mode } = runSimulationSchema.parse(input);
  const snapshot = await captureScenarioSnapshot(depotId);
  assertSimulatable(snapshot);
  return executeAndPersist(mode, snapshot);
};

export const executeAndPersist = async (mode: RunMode, snapshot: ScenarioSnapshot) => {
  if (!snapshot.depot) throw new AppError("INVALID_STATE", "Configure the supply depot before running a simulation.");
  const depotId = snapshot.depot.id;
  const results: StrategyResult[] =
    mode === "COMPARISON"
      ? Object.values(compareStrategies(snapshot))
      : [runStrategy(mode, snapshot)];

  const routeAnalysis = analyseRoutes({
    depotNodeId: snapshot.depot?.nodeId ?? null,
    nodes: snapshot.nodes,
    roads: snapshot.roads,
    shelters: snapshot.shelters,
  });

  const storedResults: StoredStrategyResults = {};
  for (const result of results) {
    storedResults[result.strategy] = {
      ...result,
      shelters: result.shelters.map(({ lines: _lines, ...outcome }) => outcome),
    };
  }
  const { routes, ...routeSummary } = routeAnalysis;
  const routeMetrics: StoredRouteMetrics = { ...routeSummary, depotName: snapshot.depot?.name ?? null };

  const allocationRows = results.flatMap((result) =>
    result.shelters.flatMap((shelter) =>
      shelter.lines.map((line) => ({
        strategy: result.strategy,
        processingPosition: shelter.processingPosition,
        shelterId: shelter.shelterId,
        shelterCode: shelter.shelterCode,
        shelterName: shelter.shelterName,
        urgency: shelter.urgency,
        resourceId: line.resourceId,
        resourceCode: line.resourceCode,
        resourceName: line.resourceName,
        unit: line.unit,
        requested: line.requested,
        allocated: line.allocated,
        unmet: line.unmet,
        stockBefore: line.stockBefore,
        stockAfter: line.stockAfter,
      })),
    ),
  );

  const algorithmMs =
    results.reduce((total, result) => total + result.durationMs, 0) + (routeAnalysis.metrics?.durationMs ?? 0);

  // One transaction: bumping the depot's counter locks its row, so two runs
  // started at once still get consecutive numbers (1, 2, 3… per depot).
  return prisma.$transaction(async (tx) => {
    const { lastRunNumber: runNumber } = await tx.depot.update({
      where: { id: depotId },
      data: { lastRunNumber: { increment: 1 } },
      select: { lastRunNumber: true },
    });
    return tx.simulationRun.create({
    data: {
      depotId,
      runNumber,
      mode,
      scenarioSnapshot: toJson(snapshot),
      strategyResults: toJson(storedResults),
      routeMetrics: toJson(routeMetrics),
      totalRequested: results[0].summary.totalRequested,
      shelterCount: snapshot.shelters.length,
      durationMs: Math.round(algorithmMs * 1000) / 1000,
      allocationResults: { createMany: { data: allocationRows } },
      routeResults: {
        createMany: {
          data: routes.map((route) => ({
            shelterId: route.shelterId,
            shelterCode: route.shelterCode,
            shelterName: route.shelterName,
            reachable: route.reachable,
            totalTravelTime: route.totalTravelTime,
            hops: route.hops,
            pathLabels: route.pathLabels,
          })),
        },
      },
    },
    });
  });
};

const toJson = (value: unknown): Prisma.InputJsonValue => {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
};

/* ------------------------------------------------------------------ */
/* Reading history                                                    */
/* ------------------------------------------------------------------ */

export const listRuns = async (depotId: string, options: { page?: number; pageSize?: number } = {}) => {
  const pageSize = Math.min(Math.max(options.pageSize ?? 20, 1), 100);
  const page = Math.max(options.page ?? 1, 1);
  // A count and a page need no transaction (it would pin a pooled connection).
  const [total, runs] = await Promise.all([
    prisma.simulationRun.count({ where: { depotId } }),
    prisma.simulationRun.findMany({
      where: { depotId },
      orderBy: { executedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: runListSelect,
    }),
  ]);
  return {
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    runs: runs.map(toRunListItem),
  };
};

const runListSelect = {
  id: true,
  runNumber: true,
  mode: true,
  executedAt: true,
  totalRequested: true,
  shelterCount: true,
  durationMs: true,
  strategyResults: true,
} as const;

type RunListRow = Prisma.SimulationRunGetPayload<{ select: typeof runListSelect }>;

const toRunListItem = (row: RunListRow) => {
  const { strategyResults, ...rest } = row;
  const results = strategyResults as unknown as StoredStrategyResults;
  return {
    ...rest,
    strategies: (Object.values(results).filter(Boolean) as StoredStrategyResult[]).map((result) => ({
      strategy: result.strategy,
      totalAllocated: result.summary.totalAllocated,
      totalUnmet: result.summary.totalUnmet,
      fullySatisfied: result.summary.fullySatisfied,
      utilization: result.summary.utilization,
    })),
  };
};
export type RunListItem = ReturnType<typeof toRunListItem>;

/** Full report for one run, rebuilt only from data stored with the run. */
export const getRunReport = async (depotId: string, id: string) => {
  const run = await prisma.simulationRun.findFirst({
    where: { id, depotId },
    include: {
      allocationResults: { orderBy: [{ strategy: "asc" }, { processingPosition: "asc" }, { resourceCode: "asc" }] },
      routeResults: { orderBy: { shelterCode: "asc" } },
    },
  });
  if (!run) throw notFound("Simulation run");

  const snapshot = run.scenarioSnapshot as unknown as ScenarioSnapshot;
  const storedResults = run.strategyResults as unknown as StoredStrategyResults;
  const routeMetrics = run.routeMetrics as unknown as StoredRouteMetrics;

  const strategies = (Object.keys(storedResults) as AllocationStrategy[])
    .sort()
    .map((strategy) => {
      const stored = storedResults[strategy] as StoredStrategyResult;
      const lines = run.allocationResults.filter((row) => row.strategy === strategy);
      return {
        ...stored,
        shelters: stored.shelters.map((shelter) => ({
          ...shelter,
          lines: lines.filter((line) => line.shelterId === shelter.shelterId),
        })),
      };
    });

  return {
    id: run.id,
    runNumber: run.runNumber,
    mode: run.mode,
    executedAt: run.executedAt,
    durationMs: run.durationMs,
    totalRequested: run.totalRequested,
    snapshot,
    strategies,
    routes: run.routeResults,
    routeMetrics,
  };
};
export type RunReport = Awaited<ReturnType<typeof getRunReport>>;

export const getRunReports = async (depotId: string, ids: string[]) => {
  if (ids.length < 2) throw new AppError("VALIDATION", "Select two runs to compare.");
  return Promise.all(ids.map((id) => getRunReport(depotId, id)));
};

/** Permanently deletes one run (explicit user action only). */
export const deleteRun = async (depotId: string, id: string) => {
  if (!(await prisma.simulationRun.findFirst({ where: { id, depotId } }))) throw notFound("Simulation run");
  await prisma.simulationRun.delete({ where: { id } });
};

export const getLatestRunId = async (depotId: string) => {
  const latest = await prisma.simulationRun.findFirst({
    where: { depotId },
    orderBy: { executedAt: "desc" },
    select: { id: true },
  });
  return latest?.id ?? null;
};

export const countRuns = async (depotId: string) => {
  return prisma.simulationRun.count({ where: { depotId } });
};
