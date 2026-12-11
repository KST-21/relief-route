import "server-only";
import { indexBy } from "@/algorithms/hashing";
import { prisma } from "@/lib/db/client";
import { loadDemoScenario } from "@/lib/db/demo-data";
import { depotSchema } from "@/lib/validations/schemas";
import { AppError, notFound } from "@/lib/errors";
import type { ScenarioSnapshot } from "@/types/domain";

export const getDepot = async (depotId: string) => {
  const depot = await prisma.depot.findUnique({ where: { id: depotId }, include: { node: true } });
  if (!depot) throw notFound("Depot");
  return depot;
};

export const renameDepot = async (depotId: string, input: { name: string }) => {
  const { name } = depotSchema.parse(input);
  await getDepot(depotId);
  return prisma.depot.update({ where: { id: depotId }, data: { name } });
};

/**
 * Captures an immutable snapshot of one depot's scenario: inventory,
 * shelters with requests (in registration order) and the road network.
 *
 * All reads run inside one transaction so the snapshot is consistent.
 */
export const captureScenarioSnapshot = async (depotId: string): Promise<ScenarioSnapshot> => {
  const [resources, shelters, depot, nodes, roads] = await prisma.$transaction([
    prisma.resource.findMany({ where: { depotId }, orderBy: [{ createdAt: "asc" }, { code: "asc" }] }),
    prisma.shelter.findMany({
      where: { depotId },
      orderBy: { registrationOrder: "asc" },
      include: { requests: true },
    }),
    prisma.depot.findUnique({ where: { id: depotId } }),
    prisma.graphNode.findMany({ where: { depotId }, orderBy: { createdAt: "asc" } }),
    prisma.road.findMany({ where: { fromNode: { depotId } }, orderBy: { createdAt: "asc" } }),
  ]);

  // Hash table: resource id → resource, for O(1) lookups while converting
  // each shelter's request rows into a { resourceCode: quantity } record.
  const resourcesById = indexBy(resources, (resource) => resource.id);

  return {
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
 * Restores the fictional demo scenario in one depot. Simulation history
 * is kept unless the caller explicitly asks to clear it.
 */
export const resetDemoData = async (depotId: string, options: { clearHistory: boolean }) => {
  await prisma.$transaction((tx) => loadDemoScenario(tx, depotId, options), { timeout: 30_000 });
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
