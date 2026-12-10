/**
 * Loads the fictional demonstration scenario into one depot.
 *
 * Shared by `prisma/seed.ts`, the "Reset demo data" action and the
 * test-suite so all of them produce exactly the same, reproducible state.
 *
 * Only the given depot's data is replaced; other depots are untouched.
 * Simulation history and allocation records are preserved unless
 * `clearHistory` is true.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import {
  DEMO_DEPOT,
  DEMO_RESOURCES,
  DEMO_ROADS,
  DEMO_SCENARIO_DESCRIPTION,
  DEMO_SCENARIO_NAME,
  DEMO_SHELTERS,
  DEPOT_KEY,
} from "@/lib/constants/demo-scenario";
import { orderedNodePair } from "@/lib/utils/graph";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export interface LoadDemoOptions {
  clearHistory?: boolean;
}

/**
 * Creates a depot with its routing node and an empty working scenario.
 * The node needs the depot's id and the depot needs the node's, so the
 * node is created first with a pre-generated depot id.
 */
export const createDepotRecord = async (
  tx: Tx,
  input: { name: string; position?: { x: number; y: number } },
) => {
  const depotId = crypto.randomUUID();
  const node = await tx.graphNode.create({
    data: {
      depotId,
      label: "Depot",
      kind: "DEPOT",
      positionX: input.position?.x ?? DEMO_DEPOT.position.x,
      positionY: input.position?.y ?? DEMO_DEPOT.position.y,
    },
  });
  const depot = await tx.depot.create({ data: { id: depotId, name: input.name, nodeId: node.id } });
  await tx.scenario.create({ data: { depotId, name: `${input.name} scenario` } });
  return depot;
};

export const loadDemoScenario = async (tx: Tx, depotId: string, options: LoadDemoOptions = {}): Promise<void> => {
  const depot = await tx.depot.findUniqueOrThrow({ where: { id: depotId } });

  if (options.clearHistory) {
    // Result rows cascade from SimulationRun, items from Allocation.
    await tx.simulationRun.deleteMany({ where: { depotId } });
    await tx.allocation.deleteMany({ where: { depotId } });
  }

  // Clear this depot's live data. Roads, shelters and requests cascade from
  // the shelter nodes; the depot's own node is kept (and repositioned).
  await tx.graphNode.deleteMany({ where: { depotId, id: { not: depot.nodeId } } });
  await tx.resource.deleteMany({ where: { depotId } });
  await tx.graphNode.update({
    where: { id: depot.nodeId },
    data: { label: "Depot", positionX: DEMO_DEPOT.position.x, positionY: DEMO_DEPOT.position.y },
  });

  await tx.scenario.upsert({
    where: { depotId },
    create: { depotId, name: DEMO_SCENARIO_NAME, description: DEMO_SCENARIO_DESCRIPTION },
    update: { name: DEMO_SCENARIO_NAME, description: DEMO_SCENARIO_DESCRIPTION },
  });

  const resourceIdByCode = new Map<string, string>();
  const baseTime = Date.now();
  // Explicit timestamps keep list order deterministic: inside a transaction
  // the database default now() returns the same value for every row.
  for (const [index, resource] of DEMO_RESOURCES.entries()) {
    const created = await tx.resource.create({
      data: {
        depotId,
        code: resource.code,
        name: resource.name,
        unit: resource.unit,
        availableQuantity: resource.available,
        description: resource.description,
        createdAt: new Date(baseTime + index),
      },
    });
    resourceIdByCode.set(resource.code, created.id);
  }

  const nodeIdByKey = new Map<string, string>([[DEPOT_KEY, depot.nodeId]]);
  // Created one at a time so registrationOrder follows the listed order.
  for (const [index, shelter] of DEMO_SHELTERS.entries()) {
    const node = await tx.graphNode.create({
      data: {
        depotId,
        label: shelter.code,
        kind: "SHELTER",
        positionX: shelter.position.x,
        positionY: shelter.position.y,
      },
    });
    nodeIdByKey.set(shelter.code, node.id);
    await tx.shelter.create({
      data: {
        depotId,
        code: shelter.code,
        name: shelter.name,
        population: shelter.population,
        urgency: shelter.urgency,
        nodeId: node.id,
        registeredAt: new Date(baseTime + index * 60_000),
        requests: {
          create: Object.entries(shelter.requests).map(([resourceCode, quantity]) => ({
            resourceId: resourceIdByCode.get(resourceCode) as string,
            quantity,
          })),
        },
      },
    });
  }

  for (const road of DEMO_ROADS) {
    const [fromNodeId, toNodeId] = orderedNodePair(
      nodeIdByKey.get(road.from) as string,
      nodeIdByKey.get(road.to) as string,
    );
    await tx.road.create({
      data: { fromNodeId, toNodeId, travelTime: road.travelTime, blocked: road.blocked },
    });
  }
};
