import { afterAll, beforeEach, expect, it } from "vitest";
import { demo, describeWithDb, resetToDemo } from "./db-helpers";

describeWithDb("simulation.service (database)", async () => {
  const simulation = await import("@/services/simulation.service");
  const shelters = await import("@/services/shelter.service");
  const inventory = await import("@/services/inventory.service");
  const routes = await import("@/services/route.service");
  const scenario = await import("@/services/scenario.service");
  const { prisma } = await import("@/lib/db/client");

  beforeEach(resetToDemo);
  afterAll(() => prisma.$disconnect());

  it("persists a comparison run with results for both strategies", async () => {
    const run = await simulation.runSimulation(demo.depotId, { mode: "COMPARISON" });
    const report = await simulation.getRunReport(demo.depotId, run.id);

    expect(report.mode).toBe("COMPARISON");
    expect(report.strategies.map((s) => s.strategy)).toEqual(["REGISTRATION_ORDER", "URGENCY_FIRST"]);
    const [registration, urgency] = report.strategies;
    expect(registration.processingOrder).toEqual(["C-03", "A-01", "D-04", "B-02"]);
    expect(urgency.processingOrder).toEqual(["A-01", "B-02", "C-03", "D-04"]);
    expect(urgency.summary.coverageByUrgency.CRITICAL.allocated).toBe(170);
    expect(registration.summary.coverageByUrgency.CRITICAL.allocated).toBe(120);

    // 4 shelters × 3 resources × 2 strategies
    expect(await prisma.allocationResult.count({ where: { runId: run.id } })).toBe(24);
    expect(report.routes).toHaveLength(4);
    expect(report.routes.find((r) => r.shelterCode === "D-04")).toMatchObject({
      reachable: true,
      totalTravelTime: 22,
      pathLabels: ["Depot", "B-02", "C-03", "D-04"],
    });
  });

  it("does not modify live inventory or requests", async () => {
    const before = await inventory.listResources(demo.depotId);
    await simulation.runSimulation(demo.depotId, { mode: "URGENCY_FIRST" });
    const after = await inventory.listResources(demo.depotId);
    expect(after.map((r) => r.availableQuantity)).toEqual(before.map((r) => r.availableQuantity));
    expect(after.map((r) => r.totalRequested)).toEqual(before.map((r) => r.totalRequested));
  });

  it("keeps historical results unchanged after the scenario is edited", async () => {
    const run = await simulation.runSimulation(demo.depotId, { mode: "COMPARISON" });
    const original = await simulation.getRunReport(demo.depotId, run.id);

    // Edit everything the run depended on.
    const list = await shelters.listShelters(demo.depotId);
    const a01 = list.find((s) => s.code === "A-01")!;
    await shelters.updateShelter(demo.depotId, a01.id, { name: "Changed", population: 1, urgency: "LOW" });
    await shelters.setShelterRequests(demo.depotId, a01.id, {
      requests: a01.requests.map((r) => ({ resourceId: r.resourceId, quantity: 1 })),
    });
    const water = (await inventory.listResources(demo.depotId)).find((r) => r.code === "WATER")!;
    await inventory.adjustStock(demo.depotId, water.id, { mode: "SET", amount: 999 });
    const network = await routes.getRoadNetwork(demo.depotId);
    await routes.updateRoad(demo.depotId, network.roads[0].id, { blocked: true, travelTime: 500 });
    await shelters.deleteShelter(demo.depotId, list.find((s) => s.code === "B-02")!.id);

    const reread = await simulation.getRunReport(demo.depotId, run.id);
    expect(reread).toEqual(original);
    expect(reread.snapshot.resources.find((r) => r.code === "WATER")?.available).toBe(100);
    expect(reread.snapshot.shelters.find((s) => s.code === "A-01")?.urgency).toBe("CRITICAL");
  });

  it("numbers runs 1, 2, 3 per depot", async () => {
    const first = await simulation.runSimulation(demo.depotId, { mode: "URGENCY_FIRST" });
    const second = await simulation.runSimulation(demo.depotId, { mode: "COMPARISON" });
    expect([first.runNumber, second.runNumber]).toEqual([1, 2]);
    // Deleting the latest run does not reuse its number.
    await simulation.deleteRun(demo.depotId, second.id);
    expect((await simulation.runSimulation(demo.depotId, { mode: "COMPARISON" })).runNumber).toBe(3);
    // Clearing history starts again at 1.
    await scenario.resetDemoData(demo.depotId, { clearHistory: true });
    expect((await simulation.runSimulation(demo.depotId, { mode: "COMPARISON" })).runNumber).toBe(1);
  });

  it("history survives a demo reset unless clearing is requested", async () => {
    await simulation.runSimulation(demo.depotId, { mode: "REGISTRATION_ORDER" });
    await scenario.resetDemoData(demo.depotId, { clearHistory: false });
    expect(await prisma.simulationRun.count()).toBe(1);
    await scenario.resetDemoData(demo.depotId, { clearHistory: true });
    expect(await prisma.simulationRun.count()).toBe(0);
  });

  it("refuses to run without shelters", async () => {
    for (const shelter of await shelters.listShelters(demo.depotId)) await shelters.deleteShelter(demo.depotId, shelter.id);
    await expect(simulation.runSimulation(demo.depotId, { mode: "COMPARISON" })).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("rejects an invalid mode", async () => {
    await expect(simulation.runSimulation(demo.depotId, { mode: "RANDOM" as never })).rejects.toThrow();
  });

  it("paginates history newest first", async () => {
    const first = await simulation.runSimulation(demo.depotId, { mode: "URGENCY_FIRST" });
    const second = await simulation.runSimulation(demo.depotId, { mode: "REGISTRATION_ORDER" });
    const page = await simulation.listRuns(demo.depotId, { page: 1, pageSize: 1 });
    expect(page.total).toBe(2);
    expect(page.pageCount).toBe(2);
    expect(page.runs[0].id).toBe(second.id);
    const next = await simulation.listRuns(demo.depotId, { page: 2, pageSize: 1 });
    expect(next.runs[0].id).toBe(first.id);
  });
});
