import "server-only";
import { indexBy } from "@/algorithms/hashing";
import { prisma } from "@/lib/db/client";
import { loadDemoScenario } from "@/lib/db/demo-data";
import { DEMO_SCENARIO_NAME } from "@/lib/constants/demo-scenario";
import { scenarioSchema, depotSchema, type ScenarioInput } from "@/lib/validations/schemas";
import { AppError } from "@/lib/errors";
import type { ScenarioSnapshot } from "@/types/domain";

/** Returns the working scenario, creating it on first use. */
export const getActiveScenario = async () => {
  const existing = await prisma.scenario.findFirst({ orderBy: { createdAt: "asc" } });
  if (existing) return existing;
  return prisma.scenario.create({ data: { name: DEMO_SCENARIO_NAME } });
};

export const updateScenario = async (input: ScenarioInput) => {
  const values = scenarioSchema.parse(input);
  const scenario = await getActiveScenario();
  return prisma.scenario.update({
    where: { id: scenario.id },
    data: { name: values.name, description: values.description ?? null },
  });
};

export const getDepot = async () => {
  return prisma.depot.findFirst({ include: { node: true } });
};

/** Creates the depot (and its graph node) if missing, otherwise renames it. */
export const upsertDepot = async (input: { name: string }) => {
  const { name } = depotSchema.parse(input);
  const depot = await getDepot();
  if (depot) return prisma.depot.update({ where: { id: depot.id }, data: { name } });
  return prisma.$transaction(async (tx) => {
    const node = await tx.graphNode.create({ data: { label: "Depot", kind: "DEPOT" } });
    return tx.depot.create({ data: { name, nodeId: node.id } });
  });
};

/**
 * Captures an immutable snapshot of the current scenario: inventory,
 * shelters with requests (in registration order) and the road network.
 *
 * All reads run inside one transaction so the snapshot is consistent.
 */
export const captureScenarioSnapshot = async (): Promise<ScenarioSnapshot> => {
  const scenario = await getActiveScenario();
  const [resources, shelters, depot, nodes, roads] = await prisma.$transaction([
    prisma.resource.findMany({ orderBy: [{ createdAt: "asc" }, { code: "asc" }] }),
    prisma.shelter.findMany({
      orderBy: { registrationOrder: "asc" },
      include: { requests: true },
    }),
    prisma.depot.findFirst(),
    prisma.graphNode.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.road.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  // Hash table: resource id → resource, for O(1) lookups while converting
  // each shelter's request rows into a { resourceCode: quantity } record.
  const resourcesById = indexBy(resources, (resource) => resource.id);

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    capturedAt: new Date().toISOString(),
    depot: depot ? { id: depot.id, name: depot.name, nodeId: depot.nodeId } : null,
    resources: resources.map((resource) => ({
      id: resource.id,
      code: resource.code,
      name: resource.name,
      unit: resource.unit,
      available: resource.availableQuantity,
    })),
    shelters: shelters.map((shelter) => ({
      id: shelter.id,
      code: shelter.code,
      name: shelter.name,
      population: shelter.population,
      urgency: shelter.urgency,
      registrationOrder: shelter.registrationOrder,
      registeredAt: shelter.registeredAt.toISOString(),
      nodeId: shelter.nodeId,
      requests: Object.fromEntries(
        shelter.requests.map((request) => [resourcesById.getOrThrow(request.resourceId).code, request.quantity]),
      ),
    })),
    nodes: nodes.map((node) => ({ id: node.id, label: node.label, kind: node.kind })),
    roads: roads.map((road) => ({
      id: road.id,
      fromNodeId: road.fromNodeId,
      toNodeId: road.toNodeId,
      travelTime: road.travelTime,
      blocked: road.blocked,
    })),
  };
};

/**
 * Restores the fictional demo scenario. Simulation history is kept unless
 * the caller explicitly asks to clear it.
 */
export const resetDemoData = async (options: { clearHistory: boolean }) => {
  await prisma.$transaction((tx) => loadDemoScenario(tx, options), { timeout: 30_000 });
};

export const assertSimulatable = (snapshot: ScenarioSnapshot) => {
  if (snapshot.resources.length === 0) {
    throw new AppError("INVALID_STATE", "Add at least one resource before running a simulation.");
  }
  if (snapshot.shelters.length === 0) {
    throw new AppError("INVALID_STATE", "Register at least one shelter before running a simulation.");
  }
  if (!snapshot.depot) {
    throw new AppError("INVALID_STATE", "Configure the supply depot before running a simulation.");
  }
};
