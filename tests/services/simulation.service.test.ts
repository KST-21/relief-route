import { afterAll, beforeEach, expect, it } from "vitest";
import { describeWithDb, resetToDemo } from "./db-helpers";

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
    const run = await simulation.runSimulation({ mode: "COMPARISON" });
    const report = await simulation.getRunReport(run.id);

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
    const before = await inventory.listResources();
    await simulation.runSimulation({ mode: "URGENCY_FIRST" });
    const after = await inventory.listResources();
    expect(after.map((r) => r.availableQuantity)).toEqual(before.map((r) => r.availableQuantity));
    expect(after.map((r) => r.totalRequested)).toEqual(before.map((r) => r.totalRequested));
  });

  it("keeps historical results unchanged after the scenario is edited", async () => {
    const run = await simulation.runSimulation({ mode: "COMPARISON" });
    const original = await simulation.getRunReport(run.id);

    // Edit everything the run depended on.
    const list = await shelters.listShelters();
    const a01 = list.find((s) => s.code === "A-01")!;
    await shelters.updateShelter(a01.id, { name: "Changed", population: 1, urgency: "LOW" });
    await shelters.setShelterRequests(a01.id, {
      requests: a01.requests.map((r) => ({ resourceId: r.resourceId, quantity: 1 })),
    });
    const water = (await inventory.listResources()).find((r) => r.code === "WATER")!;
    await inventory.adjustStock(water.id, { mode: "SET", amount: 999 });
    const network = await routes.getRoadNetwork();
    await routes.updateRoad(network.roads[0].id, { blocked: true, travelTime: 500 });
    await shelters.deleteShelter(list.find((s) => s.code === "B-02")!.id);
    await scenario.updateScenario({ name: "Renamed scenario" });

    const reread = await simulation.getRunReport(run.id);
    expect(reread).toEqual(original);
    expect(reread.snapshot.resources.find((r) => r.code === "WATER")?.available).toBe(100);
    expect(reread.snapshot.shelters.find((s) => s.code === "A-01")?.urgency).toBe("CRITICAL");
  });

  it("history survives a demo reset unless clearing is requested", async () => {
    await simulation.runSimulation({ mode: "REGISTRATION_ORDER" });
    await scenario.resetDemoData({ clearHistory: false });
    expect(await prisma.simulationRun.count()).toBe(1);
    await scenario.resetDemoData({ clearHistory: true });
    expect(await prisma.simulationRun.count()).toBe(0);
  });

  it("refuses to run without shelters", async () => {
    for (const shelter of await shelters.listShelters()) await shelters.deleteShelter(shelter.id);
    await expect(simulation.runSimulation({ mode: "COMPARISON" })).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("rejects an invalid mode", async () => {
    await expect(simulation.runSimulation({ mode: "RANDOM" as never })).rejects.toThrow();
  });

  it("paginates history newest first", async () => {
    const first = await simulation.runSimulation({ mode: "URGENCY_FIRST" });
    const second = await simulation.runSimulation({ mode: "REGISTRATION_ORDER" });
    const page = await simulation.listRuns({ page: 1, pageSize: 1 });
    expect(page.total).toBe(2);
    expect(page.pageCount).toBe(2);
    expect(page.runs[0].id).toBe(second.id);
    const next = await simulation.listRuns({ page: 2, pageSize: 1 });
    expect(next.runs[0].id).toBe(first.id);
  });
});
