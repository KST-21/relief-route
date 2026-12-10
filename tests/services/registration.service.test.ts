import { afterAll, beforeEach, expect, it } from "vitest";
import { demo, describeWithDb, resetToDemo } from "./db-helpers";

const jpeg = (seed = 0) => ({ contentType: "image/jpeg", data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, seed, 1, 2, 3]) });
const photos = (count: number) => Array.from({ length: count }, (_, i) => jpeg(i));

describeWithDb("registration.service (database)", async () => {
  const registrations = await import("@/services/registration.service");
  const accounts = await import("@/services/account.service");
  const { prisma } = await import("@/lib/db/client");

  let officerId: string;
  beforeEach(async () => {
    await resetToDemo();
    officerId = (
      await prisma.user.create({
        data: { email: "officer@example.org", name: "Officer", role: "DEPOT_OFFICER", depotId: demo.depotId, passwordHash: "x" },
      })
    ).id;
  });
  afterAll(() => prisma.$disconnect());

  const submit = (overrides: { email?: string; code?: string; images?: ReturnType<typeof photos> } = {}) =>
    registrations.submitRegistration({
      account: { name: "Chief Ada", email: overrides.email ?? "ada@example.org", password: "shelter-pass" },
      shelter: { depotId: demo.depotId, code: overrides.code ?? "e-05", name: "Riverside School", population: 120, urgency: "HIGH" },
      images: overrides.images ?? photos(5),
    });

  it("creates a chief account with a pending registration and its photos", async () => {
    const user = await submit();
    expect(user).toMatchObject({ role: "SHELTER_CHIEF", email: "ada@example.org", shelterId: null, depotId: null });
    const registration = await registrations.getRegistrationForUser(user.id);
    expect(registration).toMatchObject({ status: "PENDING", code: "E-05", depotId: demo.depotId });
    expect(registration!.images.map((image) => image.position)).toEqual([0, 1, 2, 3, 4]);
    // Not a shelter yet: not in simulations, allocation or routing.
    expect(await prisma.shelter.count({ where: { depotId: demo.depotId } })).toBe(4);
    expect(await registrations.countPendingRegistrations(demo.depotId)).toBe(1);
  });

  it("requires 5 to 10 real images", async () => {
    await expect(submit({ images: photos(4) })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(submit({ images: photos(11) })).rejects.toMatchObject({ code: "VALIDATION" });
    const fake = [...photos(4), { contentType: "image/jpeg", data: new TextEncoder().encode("<svg></svg>") }];
    await expect(submit({ images: fake })).rejects.toThrow(/not a JPEG, PNG or WebP/);
    const big = new Uint8Array(1024 * 1024 + 1);
    big.set([0xff, 0xd8, 0xff, 0xe0]);
    const huge = [...photos(4), { contentType: "image/jpeg", data: big }];
    await expect(submit({ images: huge })).rejects.toThrow(/larger than 1 MB/);
    expect(await prisma.user.count({ where: { role: "SHELTER_CHIEF" } })).toBe(0);
  });

  it("rejects duplicate emails and shelter IDs already used at the depot", async () => {
    await submit();
    await expect(submit()).rejects.toMatchObject({ code: "CONFLICT", fieldErrors: { email: expect.any(String) } });
    await expect(submit({ email: "b@example.org", code: "A-01" })).rejects.toMatchObject({
      code: "CONFLICT",
      fieldErrors: { code: expect.any(String) },
    });
    // Another pending application already holds E-05.
    await expect(submit({ email: "c@example.org" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("approval creates the shelter with its graph node and links it to the chief", async () => {
    const user = await submit();
    const registration = (await registrations.getRegistrationForUser(user.id))!;
    await registrations.reviewRegistration(demo.depotId, registration.id, officerId, { decision: "APPROVE" });

    const chief = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { shelter: { include: { node: true } } } });
    expect(chief.shelter).toMatchObject({ code: "E-05", depotId: demo.depotId, population: 120, urgency: "HIGH" });
    expect(chief.shelter!.node).toMatchObject({ kind: "SHELTER", depotId: demo.depotId, label: "E-05" });
    expect(await registrations.getRegistration(demo.depotId, registration.id)).toMatchObject({
      status: "APPROVED",
      reviewedById: officerId,
    });
    await expect(
      registrations.reviewRegistration(demo.depotId, registration.id, officerId, { decision: "APPROVE" }),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("rejection needs a reason; the chief can then resubmit", async () => {
    const user = await submit();
    const { id } = (await registrations.getRegistrationForUser(user.id))!;
    await expect(registrations.reviewRegistration(demo.depotId, id, officerId, { decision: "REJECT" })).rejects.toThrow(
      /why the registration is rejected/,
    );
    await registrations.reviewRegistration(demo.depotId, id, officerId, { decision: "REJECT", note: "Photos are blurry" });
    expect(await registrations.getRegistrationForUser(user.id)).toMatchObject({ status: "REJECTED", reviewNote: "Photos are blurry" });

    await registrations.resubmitRegistration(user.id, {
      shelter: { depotId: demo.depotId, code: "E-06", name: "Riverside School", population: 130, urgency: "HIGH" },
      images: photos(6),
    });
    const again = (await registrations.getRegistrationForUser(user.id))!;
    expect(again).toMatchObject({ status: "PENDING", code: "E-06", reviewNote: null, reviewedById: null });
    expect(again.images).toHaveLength(6);
    await expect(
      registrations.resubmitRegistration(user.id, { shelter: { depotId: demo.depotId, code: "E-07", name: "X", population: 1, urgency: "LOW" }, images: photos(5) }),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("only the registration's own depot can review it", async () => {
    const user = await submit();
    const { id } = (await registrations.getRegistrationForUser(user.id))!;
    const other = await accounts.createDepotAccount({
      depotName: "Other",
      officerName: "Other Officer",
      email: "other@example.org",
      password: "other-password",
    });
    await expect(registrations.getRegistration(other.id, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      registrations.reviewRegistration(other.id, id, officerId, { decision: "APPROVE" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await registrations.listRegistrations(other.id)).toHaveLength(0);
  });

  it("shows photos only to admins, the depot's officer and the uploading chief", async () => {
    const ada = await submit();
    const bob = await submit({ email: "bob@example.org", code: "F-06" });
    const [image] = (await registrations.getRegistrationForUser(ada.id))!.images;
    const viewer = (user: { id: string; role: "ADMIN" | "DEPOT_OFFICER" | "SHELTER_CHIEF"; depotId?: string | null }) => ({
      email: "x@example.org",
      name: "X",
      shelterId: null,
      depotId: null,
      ...user,
    });

    await expect(registrations.getRegistrationImage(viewer({ id: ada.id, role: "SHELTER_CHIEF" }), image.id)).resolves.toMatchObject({
      contentType: "image/jpeg",
    });
    await expect(registrations.getRegistrationImage(viewer({ id: "admin", role: "ADMIN" }), image.id)).resolves.toBeTruthy();
    await expect(
      registrations.getRegistrationImage(viewer({ id: officerId, role: "DEPOT_OFFICER", depotId: demo.depotId }), image.id),
    ).resolves.toBeTruthy();

    await expect(registrations.getRegistrationImage(viewer({ id: bob.id, role: "SHELTER_CHIEF" }), image.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      registrations.getRegistrationImage(viewer({ id: "o2", role: "DEPOT_OFFICER", depotId: "another-depot" }), image.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("signs in with the right password only", async () => {
    await submit();
    await expect(accounts.authenticate({ email: " ADA@example.org ", password: "shelter-pass" })).resolves.toMatchObject({
      email: "ada@example.org",
    });
    await expect(accounts.authenticate({ email: "ada@example.org", password: "wrong-pass" })).rejects.toThrow(
      "Incorrect email or password.",
    );
    await expect(accounts.authenticate({ email: "nobody@example.org", password: "shelter-pass" })).rejects.toThrow(
      "Incorrect email or password.",
    );
  });
});
