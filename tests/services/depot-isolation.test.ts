import { afterAll, beforeEach, expect, it } from "vitest";
import { demo, describeWithDb, resetToDemo } from "./db-helpers";

/** Every depot's data must be invisible to, and untouchable from, every other depot. */
describeWithDb("depot isolation (database)", async () => {
  const inventory = await import("@/services/inventory.service");
  const shelters = await import("@/services/shelter.service");
  const routes = await import("@/services/route.service");
  const simulation = await import("@/services/simulation.service");
  const allocation = await import("@/services/allocation.service");
  const scenario = await import("@/services/scenario.service");
  const accounts = await import("@/services/account.service");
  const { prisma } = await import("@/lib/db/client");

  let other: string;
  beforeEach(async () => {
    await resetToDemo();
    const depot = await accounts.createDepotAccount({
      depotName: "Northern Supply Depot",
      officerName: "North Officer",
      email: "North@Example.org",
      password: "north-password",
    });
    other = depot.id;
    await scenario.resetDemoData(other, { clearHistory: true });
  });
  afterAll(() => prisma.$disconnect());

  it("creates a depot with its node, scenario and officer account", async () => {
    const officer = await prisma.user.findUniqueOrThrow({ where: { email: "north@example.org" } });
    expect(officer).toMatchObject({ role: "DEPOT_OFFICER", depotId: other, shelterId: null });
    expect(officer.passwordHash).not.toContain("north-password");
    const depot = await prisma.depot.findUniqueOrThrow({ where: { id: other }, include: { node: true, scenario: true } });
    expect(depot.node).toMatchObject({ kind: "DEPOT", depotId: other });
    expect(depot.scenario).not.toBeNull();
    await expect(
      accounts.createDepotAccount({ depotName: "Again", officerName: "X", email: "north@example.org", password: "12345678" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("allows the same resource and shelter IDs in different depots", async () => {
    expect((await inventory.listResources(demo.depotId)).map((r) => r.code)).toEqual(["WATER", "FOOD", "MEDICINE"]);
    expect((await inventory.listResources(other)).map((r) => r.code)).toEqual(["WATER", "FOOD", "MEDICINE"]);
    const [a, b] = [await shelters.listShelters(demo.depotId), await shelters.listShelters(other)];
    expect(a.map((s) => s.code)).toEqual(b.map((s) => s.code));
    expect(new Set([...a, ...b].map((s) => s.id)).size).toBe(8);
  });

  it("cannot read or change another depot's records", async () => {
    const [water] = await inventory.listResources(demo.depotId);
    const [shelter] = await shelters.listShelters(demo.depotId);
    const network = await routes.getRoadNetwork(demo.depotId);
    const run = await simulation.runSimulation(demo.depotId, { mode: "COMPARISON" });

    await expect(inventory.getResource(other, water.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(inventory.adjustStock(other, water.id, { mode: "SET", amount: 0 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(inventory.deleteResource(other, water.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(shelters.getShelter(other, shelter.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(shelters.deleteShelter(other, shelter.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      shelters.setShelterRequests(other, shelter.id, { requests: [] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(routes.updateRoad(other, network.roads[0].id, { blocked: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(simulation.getRunReport(other, run.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(simulation.deleteRun(other, run.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await simulation.listRuns(other)).total).toBe(0);

    // Nothing changed in the first depot.
    expect((await inventory.getResource(demo.depotId, water.id)).availableQuantity).toBe(100);
    expect(await prisma.shelter.count({ where: { depotId: demo.depotId } })).toBe(4);
  });

  it("rejects requesting another depot's resources and allocating to another depot's shelters", async () => {
    const [ownShelter] = await shelters.listShelters(other);
    const [foreignWater] = await inventory.listResources(demo.depotId);
    await expect(
      shelters.setShelterRequests(other, ownShelter.id, { requests: [{ resourceId: foreignWater.id, quantity: 1 }] }),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    const foreignShelter = (await shelters.listShelters(demo.depotId)).find((s) => s.code === "A-01")!;
    const [ownWater] = await inventory.listResources(other);
    await expect(
      allocation.commitAllocation(other, {
        strategy: null,
        items: [{ shelterId: foreignShelter.id, resourceId: ownWater.id, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      allocation.commitAllocation(other, {
        strategy: null,
        items: [{ shelterId: (await shelters.listShelters(other))[0].id, resourceId: foreignWater.id, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("refuses roads between nodes of different depots", async () => {
    const a = await routes.getRoadNetwork(demo.depotId);
    const b = await routes.getRoadNetwork(other);
    await expect(
      routes.createRoad(other, { fromNodeId: b.nodes[0].id, toNodeId: a.nodes[1].id, travelTime: 1 }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("keeps dashboards, history and demo resets per depot", async () => {
    await simulation.runSimulation(demo.depotId, { mode: "URGENCY_FIRST" });
    const [water] = await inventory.listResources(demo.depotId);
    const shelter = (await shelters.listShelters(demo.depotId)).find((s) => s.code === "A-01")!;
    await allocation.commitAllocation(demo.depotId, {
      strategy: null,
      items: [{ shelterId: shelter.id, resourceId: water.id, quantity: 10 }],
    });

    const { getDashboardData } = await import("@/services/dashboard.service");
    const [first, second] = [await getDashboardData(demo.depotId), await getDashboardData(other)];
    expect(first.totals).toMatchObject({ completedRuns: 1, allocated: 10, shelters: 4 });
    expect(second.totals).toMatchObject({ completedRuns: 0, allocated: 0, shelters: 4, available: 300 });

    await scenario.resetDemoData(other, { clearHistory: true });
    expect(await simulation.countRuns(demo.depotId)).toBe(1);
    expect((await allocation.getAllocationTotals(demo.depotId)).count).toBe(1);
    expect((await inventory.getResource(demo.depotId, water.id)).availableQuantity).toBe(90);
  });
});
