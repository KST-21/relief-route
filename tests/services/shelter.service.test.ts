import { afterAll, beforeEach, expect, it } from "vitest";
import { demo, describeWithDb, resetToDemo } from "./db-helpers";

describeWithDb("shelter.service (database)", async () => {
  const shelters = await import("@/services/shelter.service");
  const { prisma } = await import("@/lib/db/client");

  beforeEach(resetToDemo);
  afterAll(() => prisma.$disconnect());

  it("lists demo shelters in registration order", async () => {
    const list = await shelters.listShelters(demo.depotId);
    expect(list.map((shelter) => shelter.code)).toEqual(["C-03", "A-01", "D-04", "B-02"]);
    expect(list[0].requests).toHaveLength(3);
  });

  it("creates a shelter together with its graph node", async () => {
    const created = await shelters.createShelter(demo.depotId, { code: "e-05", name: "New Hall", population: 50, urgency: "HIGH" });
    expect(created.code).toBe("E-05");
    const node = await prisma.graphNode.findUnique({ where: { id: created.nodeId } });
    expect(node).toMatchObject({ kind: "SHELTER", label: "E-05" });
    const list = await shelters.listShelters(demo.depotId);
    expect(list.at(-1)?.code).toBe("E-05");
  });

  it("rejects duplicate shelter IDs", async () => {
    await expect(
      shelters.createShelter(demo.depotId, { code: "A-01", name: "Duplicate", population: 10, urgency: "LOW" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects invalid input", async () => {
    await expect(
      shelters.createShelter(demo.depotId, { code: "X-1", name: "Bad", population: 0, urgency: "LOW" }),
    ).rejects.toThrow(/greater than zero/);
    await expect(
      shelters.createShelter(demo.depotId, { code: "X-1", name: "Bad", population: 10, urgency: "URGENT" as never }),
    ).rejects.toThrow();
  });

  it("updates editable fields", async () => {
    const [first] = await shelters.listShelters(demo.depotId);
    const updated = await shelters.updateShelter(demo.depotId, first.id, { name: "Renamed", population: 999, urgency: "CRITICAL" });
    expect(updated).toMatchObject({ name: "Renamed", population: 999, urgency: "CRITICAL", code: first.code });
  });

  it("replaces requests and removes zero quantities", async () => {
    const [first] = await shelters.listShelters(demo.depotId);
    const [water, food] = first.requests.map((request) => request.resourceId);
    const updated = await shelters.setShelterRequests(demo.depotId, first.id, {
      requests: [
        { resourceId: water, quantity: 5 },
        { resourceId: food, quantity: 0 },
      ],
    });
    const byResource = Object.fromEntries(updated.requests.map((request) => [request.resourceId, request.quantity]));
    expect(byResource[water]).toBe(5);
    expect(byResource[food]).toBeUndefined();
  });

  it("rejects negative requested quantities", async () => {
    const [first] = await shelters.listShelters(demo.depotId);
    await expect(
      shelters.setShelterRequests(demo.depotId, first.id, { requests: [{ resourceId: first.requests[0].resourceId, quantity: -1 }] }),
    ).rejects.toThrow(/negative/);
  });

  it("deletes a shelter with its node, roads and requests", async () => {
    const list = await shelters.listShelters(demo.depotId);
    const target = list.find((shelter) => shelter.code === "B-02")!;
    const roadsBefore = await prisma.road.count();
    await shelters.deleteShelter(demo.depotId, target.id);
    expect(await prisma.shelter.findUnique({ where: { id: target.id } })).toBeNull();
    expect(await prisma.graphNode.findUnique({ where: { id: target.nodeId } })).toBeNull();
    expect(await prisma.shelterRequest.count({ where: { shelterId: target.id } })).toBe(0);
    // B-02 had three roads in the demo network.
    expect(await prisma.road.count()).toBe(roadsBefore - 3);
  });

  it("reports not found for unknown shelters", async () => {
    await expect(shelters.getShelter(demo.depotId, "missing")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
