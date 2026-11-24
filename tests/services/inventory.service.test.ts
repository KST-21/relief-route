import { afterAll, beforeEach, expect, it } from "vitest";
import { describeWithDb, resetToDemo } from "./db-helpers";

describeWithDb("inventory.service (database)", async () => {
  const inventory = await import("@/services/inventory.service");
  const { prisma } = await import("@/lib/db/client");

  beforeEach(resetToDemo);
  afterAll(() => prisma.$disconnect());

  const byCode = async (code: string) => (await inventory.listResources()).find((r) => r.code === code)!;

  it("lists resources with demand and shortfall", async () => {
    const water = await byCode("WATER");
    expect(water).toMatchObject({ availableQuantity: 100, totalRequested: 250, shortfall: 150, insufficient: true });
  });

  it("adds, removes and sets stock independently per resource", async () => {
    const water = await byCode("WATER");
    await inventory.adjustStock(water.id, { mode: "ADD", amount: 20, reason: "Delivery" });
    await inventory.adjustStock(water.id, { mode: "REMOVE", amount: 5 });
    expect((await byCode("WATER")).availableQuantity).toBe(115);
    await inventory.adjustStock(water.id, { mode: "SET", amount: 40 });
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
    await expect(inventory.adjustStock(medicine.id, { mode: "REMOVE", amount: 51 })).rejects.toMatchObject({
      code: "VALIDATION",
    });
    expect((await byCode("MEDICINE")).availableQuantity).toBe(50);
  });

  it("rejects invalid stock adjustments", async () => {
    const food = await byCode("FOOD");
    await expect(inventory.adjustStock(food.id, { mode: "ADD", amount: -3 })).rejects.toThrow(/negative/);
    await expect(inventory.adjustStock(food.id, { mode: "ADD", amount: 1.5 })).rejects.toThrow(/whole number/);
  });

  it("creates resources and rejects duplicate IDs", async () => {
    const created = await inventory.createResource({ code: "blankets", name: "Blankets", unit: "pcs", availableQuantity: 30 });
    expect(created.code).toBe("BLANKETS");
    await expect(
      inventory.createResource({ code: "WATER", name: "Again", unit: "x", availableQuantity: 1 }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("deleting a resource removes its requests", async () => {
    const food = await byCode("FOOD");
    await inventory.deleteResource(food.id);
    expect(await prisma.shelterRequest.count({ where: { resourceId: food.id } })).toBe(0);
  });
});
