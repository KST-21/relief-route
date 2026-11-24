import { afterAll, beforeEach, expect, it } from "vitest";
import { describeWithDb, resetToDemo } from "./db-helpers";

describeWithDb("route.service (database)", async () => {
  const routes = await import("@/services/route.service");
  const { prisma } = await import("@/lib/db/client");

  beforeEach(resetToDemo);
  afterAll(() => prisma.$disconnect());

  const routeTo = (network: Awaited<ReturnType<typeof routes.getRoadNetwork>>, code: string) =>
    network.analysis.routes.find((route) => route.shelterCode === code)!;

  it("computes demo shortest routes from the persisted network", async () => {
    const network = await routes.getRoadNetwork();
    expect(routeTo(network, "A-01")).toMatchObject({ totalTravelTime: 10, pathLabels: ["Depot", "B-02", "A-01"] });
    expect(network.analysis.graph).toEqual({ nodes: 5, roads: 8, blockedRoads: 1 });
  });

  it("recalculates when a road is unblocked", async () => {
    let network = await routes.getRoadNetwork();
    const blocked = network.roads.find((road) => road.blocked)!;
    await routes.updateRoad(blocked.id, { blocked: false });
    network = await routes.getRoadNetwork();
    expect(routeTo(network, "D-04")).toMatchObject({ totalTravelTime: 18, hops: 1 });
  });

  it("marks shelters unreachable when all their roads are blocked", async () => {
    const network = await routes.getRoadNetwork();
    const d04 = network.nodes.find((node) => node.label === "D-04")!;
    for (const road of network.roads.filter((r) => r.fromNodeId === d04.id || r.toNodeId === d04.id)) {
      await routes.updateRoad(road.id, { blocked: true });
    }
    const updated = await routes.getRoadNetwork();
    expect(routeTo(updated, "D-04")).toMatchObject({ reachable: false, totalTravelTime: null });
    expect(updated.analysis.unreachableCount).toBe(1);
  });

  it("rejects duplicate roads in either direction and self-loops", async () => {
    const network = await routes.getRoadNetwork();
    const existing = network.roads[0];
    await expect(
      routes.createRoad({ fromNodeId: existing.toNodeId, toNodeId: existing.fromNodeId, travelTime: 1 }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      routes.createRoad({ fromNodeId: existing.fromNodeId, toNodeId: existing.fromNodeId, travelTime: 1 }),
    ).rejects.toThrow(/two different nodes/);
  });

  it("rejects roads to nodes that do not exist and negative travel times", async () => {
    const network = await routes.getRoadNetwork();
    await expect(
      routes.createRoad({ fromNodeId: network.nodes[0].id, toNodeId: "missing-node", travelTime: 3 }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(routes.updateRoad(network.roads[0].id, { travelTime: -2 })).rejects.toThrow(/negative/);
  });

  it("adds and removes roads", async () => {
    const network = await routes.getRoadNetwork();
    const a01 = network.nodes.find((n) => n.label === "A-01")!;
    const c03 = network.nodes.find((n) => n.label === "C-03")!;
    const road = await routes.createRoad({ fromNodeId: a01.id, toNodeId: c03.id, travelTime: 0 });
    expect((await routes.getRoadNetwork()).roads).toHaveLength(9);
    await routes.deleteRoad(road.id);
    expect((await routes.getRoadNetwork()).roads).toHaveLength(8);
  });
});
