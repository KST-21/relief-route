import { afterAll, beforeEach, expect, it } from "vitest";
import { demo, describeWithDb, resetToDemo } from "./db-helpers";

describeWithDb("allocation.service (database)", async () => {
  const allocation = await import("@/services/allocation.service");
  const inventory = await import("@/services/inventory.service");
  const { prisma } = await import("@/lib/db/client");

  beforeEach(resetToDemo);
  afterAll(() => prisma.$disconnect());

  const resource = (code: string) => prisma.resource.findUniqueOrThrow({ where: { depotId_code: { depotId: demo.depotId, code } } });
  const request = async (shelterCode: string, resourceCode: string) => {
    const shelter = await prisma.shelter.findUniqueOrThrow({ where: { depotId_code: { depotId: demo.depotId, code: shelterCode } } });
    const res = await resource(resourceCode);
    return prisma.shelterRequest.findUniqueOrThrow({
      where: { shelterId_resourceId: { shelterId: shelter.id, resourceId: res.id } },
    });
  };

  it("lowers stock and outstanding requests, and records the allocation", async () => {
    const water = await resource("WATER");
    const before = await request("A-01", "WATER");
    const committed = await allocation.commitAllocation(demo.depotId, {
      strategy: "URGENCY_FIRST",
      note: "Truck 1",
      items: [{ shelterId: before.shelterId, resourceId: water.id, quantity: 30 }],
    });

    expect((await resource("WATER")).availableQuantity).toBe(water.availableQuantity - 30);
    expect((await request("A-01", "WATER")).quantity).toBe(before.quantity - 30);

    const report = await allocation.getAllocation(demo.depotId, committed.id);
    expect(report).toMatchObject({ totalQuantity: 30, shelterCount: 1, note: "Truck 1", strategy: "URGENCY_FIRST" });
    expect(report.resources[0]).toMatchObject({
      resourceCode: "WATER",
      quantity: 30,
      stockBefore: water.availableQuantity,
      stockAfter: water.availableQuantity - 30,
    });
    expect(report.shelters[0].items[0]).toMatchObject({ requestedBefore: before.quantity, quantity: 30 });

    // The stock history links the change to the allocation and its note.
    const [change] = await inventory.listInventoryAdjustments(demo.depotId, { resourceId: water.id, take: 1 });
    expect(change).toMatchObject({
      delta: -30,
      allocation: { id: committed.id, allocationNumber: committed.allocationNumber, note: "Truck 1" },
    });
  });

  it("rejects allocating more than stock or more than requested, changing nothing", async () => {
    const water = await resource("WATER");
    const shelters = await prisma.shelter.findMany({
      include: { requests: { where: { resourceId: water.id } } },
    });
    const withWater = shelters.filter((shelter) => (shelter.requests[0]?.quantity ?? 0) > 0);

    // More than requested by one shelter.
    const first = withWater[0];
    await expect(
      allocation.commitAllocation(demo.depotId, {
        strategy: null,
        items: [{ shelterId: first.id, resourceId: water.id, quantity: first.requests[0].quantity + 1 }],
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    // Every request in full: exceeds the demo's water stock.
    await expect(
      allocation.commitAllocation(demo.depotId, {
        strategy: null,
        items: withWater.map((shelter) => ({ shelterId: shelter.id, resourceId: water.id, quantity: shelter.requests[0].quantity })),
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    expect((await resource("WATER")).availableQuantity).toBe(water.availableQuantity);
    expect(await prisma.allocation.count()).toBe(0);
  });

  it("drafts from live data and lists allocations newest first", async () => {
    const workspace = await allocation.getAllocationWorkspace(demo.depotId);
    expect(workspace.shelters.length).toBeGreaterThan(0);
    const shelter = workspace.shelters.find((entry) => (entry.requests.FOOD ?? 0) > 0)!;
    const food = workspace.resources.find((entry) => entry.code === "FOOD")!;

    for (const quantity of [1, 2]) {
      await allocation.commitAllocation(demo.depotId, { strategy: null, items: [{ shelterId: shelter.id, resourceId: food.id, quantity }] });
    }
    const list = await allocation.listAllocations(demo.depotId);
    expect(list.allocations.map((entry) => entry.totalQuantity)).toEqual([2, 1]);
    expect(await allocation.getAllocationTotals(demo.depotId)).toEqual({ totalQuantity: 3, count: 2 });
    expect((await inventory.listResources(demo.depotId)).find((entry) => entry.code === "FOOD")!.availableQuantity).toBe(food.available - 3);
  });
});
