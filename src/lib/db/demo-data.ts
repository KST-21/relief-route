/**
 * Loads the fictional demonstration scenario into the database.
 *
 * Shared by `prisma/seed.ts` and the "Reset demo data" action so both
 * produce exactly the same, reproducible state.
 *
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

export const loadDemoScenario = async (tx: Tx, options: LoadDemoOptions = {}): Promise<void> => {
  if (options.clearHistory) {
    // Result rows cascade from SimulationRun, items from Allocation.
    await tx.simulationRun.deleteMany();
    await tx.allocation.deleteMany();
  }

  // Clear live scenario data. Roads, shelters and requests cascade from
  // graph nodes; the depot must go first because its node is Restrict.
  await tx.depot.deleteMany();
  await tx.graphNode.deleteMany();
  await tx.resource.deleteMany();

  const existingScenario = await tx.scenario.findFirst({ orderBy: { createdAt: "asc" } });
  if (existingScenario) {
    await tx.scenario.update({
      where: { id: existingScenario.id },
      data: { name: DEMO_SCENARIO_NAME, description: DEMO_SCENARIO_DESCRIPTION },
    });
  } else {
    await tx.scenario.create({ data: { name: DEMO_SCENARIO_NAME, description: DEMO_SCENARIO_DESCRIPTION } });
  }

  const depotNode = await tx.graphNode.create({
    data: {
      label: "Depot",
      kind: "DEPOT",
      positionX: DEMO_DEPOT.position.x,
      positionY: DEMO_DEPOT.position.y,
    },
  });
  await tx.depot.create({ data: { name: DEMO_DEPOT.name, nodeId: depotNode.id } });

  const resourceIdByCode = new Map<string, string>();
  const baseTime = Date.now();
  // Explicit timestamps keep list order deterministic: inside a transaction
  // the database default now() returns the same value for every row.
  for (const [index, resource] of DEMO_RESOURCES.entries()) {
    const created = await tx.resource.create({
      data: {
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

  const nodeIdByKey = new Map<string, string>([[DEPOT_KEY, depotNode.id]]);
  // Created one at a time so registrationOrder follows the listed order.
  for (const [index, shelter] of DEMO_SHELTERS.entries()) {
    const node = await tx.graphNode.create({
      data: {
        label: shelter.code,
        kind: "SHELTER",
        positionX: shelter.position.x,
        positionY: shelter.position.y,
      },
    });
    nodeIdByKey.set(shelter.code, node.id);
    await tx.shelter.create({
      data: {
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
