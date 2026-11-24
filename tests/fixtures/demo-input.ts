import type { AllocationInput } from "@/algorithms/allocation";
import {
  DEMO_RESOURCES,
  DEMO_ROADS,
  DEMO_SHELTERS,
  DEPOT_KEY,
} from "@/lib/constants/demo-scenario";
import type { GraphNodeSnapshot, RoadSnapshot, ShelterSnapshot } from "@/types/domain";

/** Builds an in-memory allocation input equivalent to the seeded demo. */
export function demoAllocationInput(): AllocationInput {
  return {
    resources: DEMO_RESOURCES.map((resource) => ({
      id: `res-${resource.code}`,
      code: resource.code,
      name: resource.name,
      unit: resource.unit,
      available: resource.available,
    })),
    shelters: DEMO_SHELTERS.map(
      (shelter, index): ShelterSnapshot => ({
        id: `sh-${shelter.code}`,
        code: shelter.code,
        name: shelter.name,
        population: shelter.population,
        urgency: shelter.urgency,
        registrationOrder: index + 1,
        registeredAt: new Date(2026, 0, 1, 8, index).toISOString(),
        nodeId: shelter.code,
        requests: { ...shelter.requests },
      }),
    ),
  };
}

export function demoGraphInput(): { nodes: GraphNodeSnapshot[]; roads: RoadSnapshot[] } {
  return {
    nodes: [
      { id: DEPOT_KEY, label: "Depot", kind: "DEPOT" },
      ...DEMO_SHELTERS.map((shelter) => ({
        id: shelter.code,
        label: shelter.code,
        kind: "SHELTER" as const,
      })),
    ],
    roads: DEMO_ROADS.map((road, index) => ({
      id: `road-${index + 1}`,
      fromNodeId: road.from,
      toNodeId: road.to,
      travelTime: road.travelTime,
      blocked: road.blocked,
    })),
  };
}

export function shelter(
  code: string,
  urgency: ShelterSnapshot["urgency"],
  registrationOrder: number,
  requests: Record<string, number>,
): ShelterSnapshot {
  return {
    id: `sh-${code}`,
    code,
    name: `Shelter ${code}`,
    population: 100,
    urgency,
    registrationOrder,
    registeredAt: new Date(2026, 0, 1, 8, registrationOrder).toISOString(),
    nodeId: code,
    requests,
  };
}

export function resource(code: string, available: number) {
  return { id: `res-${code}`, code, name: code, unit: "units", available };
}
