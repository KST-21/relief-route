import { afterAll, beforeEach, expect, it } from "vitest";
import { demo, describeWithDb, resetToDemo } from "./db-helpers";

describeWithDb("inventory.service (database)", async () => {
  const inventory = await import("@/services/inventory.service");
  const { prisma } = await import("@/lib/db/client");

  beforeEach(resetToDemo);
  afterAll(() => prisma.$disconnect());

  const byCode = async (code: string) => (await inventory.listResources(demo.depotId)).find((r) => r.code === code)!;

  it("lists resources with demand and shortfall", async () => {
    const water = await byCode("WATER");
    expect(water).toMatchObject({ availableQuantity: 100, totalRequested: 250, shortfall: 150, insufficient: true });
  });

  it("adds, removes and sets stock independently per resource", async () => {
    const water = await byCode("WATER");
    await inventory.adjustStock(demo.depotId, water.id, { mode: "ADD", amount: 20, reason: "Delivery" });
    await inventory.adjustStock(demo.depotId, water.id, { mode: "REMOVE", amount: 5 });
    expect((await byCode("WATER")).availableQuantity).toBe(115);
    await inventory.adjustStock(demo.depotId, water.id, { mode: "SET", amount: 40 });
    expect((await byCode("WATER")).availableQuantity).toBe(40);
    // Other resources are untouched.
    expect((await byCode("FOOD")).availableQuantity).toBe(150);
    expect((await byCode("MEDICINE")).availableQuantity).toBe(50);

    const adjustments = await prisma.inventoryAdjustment.findMany({
      where: { resourceId: water.id },
      orderBy: { createdAt: "asc" },
    });
    expect(adjustments.map((a) => [a.delta, a.quantityAfter])).toEqual([
      [20, 120],
      [-5, 115],
      [-75, 40],
    ]);
  });

  it("prevents negative inventory", async () => {
    const medicine = await byCode("MEDICINE");
    await expect(inventory.adjustStock(demo.depotId, medicine.id, { mode: "REMOVE", amount: 51 })).rejects.toMatchObject({
      code: "VALIDATION",
    });
    expect((await byCode("MEDICINE")).availableQuantity).toBe(50);
  });

  it("rejects invalid stock adjustments", async () => {
    const food = await byCode("FOOD");
    await expect(inventory.adjustStock(demo.depotId, food.id, { mode: "ADD", amount: -3 })).rejects.toThrow(/negative/);
    await expect(inventory.adjustStock(demo.depotId, food.id, { mode: "ADD", amount: 1.5 })).rejects.toThrow(/whole number/);
  });

  it("records the CSV import reason and lists stock history across the depot", async () => {
    await inventory.importResources(demo.depotId, {
      mode: "ADD",
      reason: "Truck 12 delivery",
      rows: [{ code: "WATER", quantity: 10 }, { code: "FOOD", quantity: 5 }],
    });
    await inventory.importResources(demo.depotId, { mode: "SET", rows: [{ code: "MEDICINE", quantity: 45 }] });

    const history = await inventory.listInventoryAdjustments(demo.depotId);
    const byResource = new Map(history.map((entry) => [entry.resource.code, entry]));
    expect(byResource.get("WATER")).toMatchObject({ delta: 10, quantityAfter: 110, reason: "CSV import: Truck 12 delivery" });
    expect(byResource.get("FOOD")).toMatchObject({ delta: 5, reason: "CSV import: Truck 12 delivery" });
    expect(byResource.get("MEDICINE")).toMatchObject({ delta: -5, quantityAfter: 45, reason: "CSV import" });

    const water = await byCode("WATER");
    const filtered = await inventory.listInventoryAdjustments(demo.depotId, { resourceId: water.id });
    expect(filtered.every((entry) => entry.resource.code === "WATER")).toBe(true);
    // Another depot's id sees nothing.
    expect(await inventory.listInventoryAdjustments("other-depot")).toEqual([]);
  });

  it("creates resources and rejects duplicate IDs", async () => {
    const created = await inventory.createResource(demo.depotId, { code: "blankets", name: "Blankets", unit: "pcs", availableQuantity: 30 });
    expect(created.code).toBe("BLANKETS");
    await expect(
      inventory.createResource(demo.depotId, { code: "WATER", name: "Again", unit: "x", availableQuantity: 1 }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("deleting a resource removes its requests", async () => {
    const food = await byCode("FOOD");
    await inventory.deleteResource(demo.depotId, food.id);
    expect(await prisma.shelterRequest.count({ where: { resourceId: food.id } })).toBe(0);
  });
});
