import "server-only";
import { prisma, type Tx } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/session";
import {
  REGISTRATION_IMAGE_MAX,
  REGISTRATION_IMAGE_MAX_BYTES,
  REGISTRATION_IMAGE_MIN,
  type RegistrationImageType,
} from "@/lib/constants/registration";
import { AppError, notFound } from "@/lib/errors";
import {
  registrationAccountSchema,
  registrationReviewSchema,
  registrationShelterSchema,
  type RegistrationAccountInput,
  type RegistrationReviewInput,
  type RegistrationShelterInput,
} from "@/lib/validations/schemas";
import { emailTakenError, isEmailTaken } from "@/services/account.service";
import { insertShelter } from "@/services/shelter.service";
import type { RegistrationStatus } from "@/generated/prisma/client";

export interface UploadedImage {
  /** Type the browser declared; the bytes are checked independently. */
  contentType: string;
  data: Uint8Array;
}

/** Detects the real image type from the file's first bytes. */
const sniffImageType = (data: Uint8Array): RegistrationImageType | null => {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, i) => data[i] === byte)) {
    return "image/png";
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...data.subarray(from, to));
  if (data.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
};

/** Validates the photo set and returns rows ready to store. */
export const validateImages = (images: UploadedImage[]) => {
  if (images.length < REGISTRATION_IMAGE_MIN || images.length > REGISTRATION_IMAGE_MAX) {
    throw new AppError(
      "VALIDATION",
      `Upload between ${REGISTRATION_IMAGE_MIN} and ${REGISTRATION_IMAGE_MAX} photos of the shelter (${images.length} received).`,
      { images: `Add ${REGISTRATION_IMAGE_MIN}–${REGISTRATION_IMAGE_MAX} photos` },
    );
  }
  return images.map((image, position) => {
    const contentType = sniffImageType(image.data);
    if (!contentType) {
      throw new AppError("VALIDATION", `Photo ${position + 1} is not a JPEG, PNG or WebP image.`, {
        images: "Only JPEG, PNG or WebP photos are accepted",
      });
    }
    if (image.data.byteLength > REGISTRATION_IMAGE_MAX_BYTES) {
      throw new AppError("VALIDATION", `Photo ${position + 1} is larger than 1 MB.`, {
        images: "Each photo must be at most 1 MB",
      });
    }
    return { position, contentType, size: image.data.byteLength, data: Buffer.from(image.data) };
  });
};

/** A shelter ID may not clash with a shelter or another open application at the depot. */
const assertCodeAvailable = async (db: Tx | typeof prisma, depotId: string, code: string, exceptRegistrationId?: string) => {
  const [shelters, registrations] = await Promise.all([
    db.shelter.count({ where: { depotId, code } }),
    db.shelterRegistration.count({
      where: { depotId, code, status: "PENDING", ...(exceptRegistrationId ? { id: { not: exceptRegistrationId } } : {}) },
    }),
  ]);
  if (shelters + registrations > 0) {
    throw new AppError("CONFLICT", `Shelter ID "${code}" is already used at this depot.`, {
      code: "This shelter ID is already in use at this depot",
    });
  }
};

const assertDepotExists = async (depotId: string) => {
  if (!(await prisma.depot.count({ where: { id: depotId } }))) {
    throw new AppError("VALIDATION", "Select the depot that supplies your shelter.", { depotId: "Select a depot" });
  }
};

/* ------------------------------ Shelter chief ------------------------------ */

/**
 * Creates a shelter chief account and its pending registration with the
 * uploaded photos, in one transaction. Returns the new user.
 */
export const submitRegistration = async (input: {
  account: RegistrationAccountInput;
  shelter: RegistrationShelterInput;
  images: UploadedImage[];
}) => {
  const account = registrationAccountSchema.parse(input.account);
  const shelter = registrationShelterSchema.parse(input.shelter);
  const images = validateImages(input.images);
  if (await isEmailTaken(account.email)) throw emailTakenError();
  await assertDepotExists(shelter.depotId);
  await assertCodeAvailable(prisma, shelter.depotId, shelter.code);
  const passwordHash = await hashPassword(account.password);

  return prisma.$transaction(
    async (tx) => {
      const user = await tx.user.create({
        data: { email: account.email, name: account.name, passwordHash, role: "SHELTER_CHIEF" },
      });
      await tx.shelterRegistration.create({
        data: {
          userId: user.id,
          depotId: shelter.depotId,
          code: shelter.code,
          name: shelter.name,
          population: shelter.population,
          urgency: shelter.urgency,
          images: { createMany: { data: images } },
        },
      });
      return user;
    },
    { timeout: 30_000 },
  );
};

/** After a rejection, the chief corrects the details and sends new photos. */
export const resubmitRegistration = async (
  userId: string,
  input: { shelter: RegistrationShelterInput; images: UploadedImage[] },
) => {
  const shelter = registrationShelterSchema.parse(input.shelter);
  const images = validateImages(input.images);
  const registration = await prisma.shelterRegistration.findUnique({ where: { userId } });
  if (!registration) throw notFound("Registration");
  if (registration.status !== "REJECTED") {
    throw new AppError("INVALID_STATE", "Only a rejected registration can be submitted again.");
  }
  await assertDepotExists(shelter.depotId);
  await assertCodeAvailable(prisma, shelter.depotId, shelter.code, registration.id);

  await prisma.$transaction(
    async (tx) => {
      await tx.shelterImage.deleteMany({ where: { registrationId: registration.id } });
      await tx.shelterRegistration.update({
        where: { id: registration.id },
        data: {
          depotId: shelter.depotId,
          code: shelter.code,
          name: shelter.name,
          population: shelter.population,
          urgency: shelter.urgency,
          status: "PENDING",
          reviewNote: null,
          reviewedAt: null,
          reviewedById: null,
          submittedAt: new Date(),
          images: { createMany: { data: images } },
        },
      });
    },
    { timeout: 30_000 },
  );
};

const imageSummarySelect = { id: true, position: true, contentType: true, size: true } as const;

/** The chief's own registration, with photo metadata (not the bytes). */
export const getRegistrationForUser = async (userId: string) => {
  return prisma.shelterRegistration.findUnique({
    where: { userId },
    include: {
      depot: { select: { id: true, name: true } },
      images: { orderBy: { position: "asc" }, select: imageSummarySelect },
    },
  });
};

/* ------------------------------ Depot officer ------------------------------ */

export const listRegistrations = async (depotId: string, status?: RegistrationStatus) => {
  const registrations = await prisma.shelterRegistration.findMany({
    where: { depotId, ...(status ? { status } : {}) },
    // Pending first (oldest first, so the queue is fair), then recent reviews.
    orderBy: [{ status: "asc" }, { submittedAt: "asc" }],
    include: {
      user: { select: { name: true, email: true } },
      _count: { select: { images: true } },
    },
  });
  return registrations.map(({ _count, ...registration }) => ({ ...registration, imageCount: _count.images }));
};
export type RegistrationListItem = Awaited<ReturnType<typeof listRegistrations>>[number];

export const countPendingRegistrations = async (depotId: string) => {
  return prisma.shelterRegistration.count({ where: { depotId, status: "PENDING" } });
};

export const getRegistration = async (depotId: string, id: string) => {
  const registration = await prisma.shelterRegistration.findFirst({
    where: { id, depotId },
    include: {
      user: { select: { id: true, name: true, email: true, shelterId: true } },
      reviewedBy: { select: { name: true } },
      images: { orderBy: { position: "asc" }, select: imageSummarySelect },
    },
  });
  if (!registration) throw notFound("Registration");
  return registration;
};
export type RegistrationDetail = Awaited<ReturnType<typeof getRegistration>>;

/**
 * Approves or rejects a pending registration. Approval creates the shelter
 * (and its graph node) at the depot and links it to the chief's account,
 * which unlocks supply requests.
 */
export const reviewRegistration = async (
  depotId: string,
  id: string,
  reviewerId: string,
  input: RegistrationReviewInput,
) => {
  const review = registrationReviewSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const registration = await tx.shelterRegistration.findFirst({
      where: { id, depotId },
      include: { user: { select: { shelterId: true } } },
    });
    if (!registration) throw notFound("Registration");
    if (registration.status !== "PENDING") {
      throw new AppError("INVALID_STATE", "This registration has already been reviewed.");
    }
    const reviewed = { reviewedAt: new Date(), reviewedById: reviewerId, reviewNote: review.note ?? null };

    if (review.decision === "REJECT") {
      return tx.shelterRegistration.update({ where: { id }, data: { status: "REJECTED", ...reviewed } });
    }

    if (registration.user.shelterId) {
      throw new AppError("INVALID_STATE", "This account is already linked to a shelter.");
    }
    const shelter = await insertShelter(tx, depotId, {
      code: registration.code,
      name: registration.name,
      population: registration.population,
      urgency: registration.urgency,
    });
    await tx.user.update({ where: { id: registration.userId }, data: { shelterId: shelter.id } });
    return tx.shelterRegistration.update({ where: { id }, data: { status: "APPROVED", ...reviewed } });
  });
};

/* --------------------------------- Photos --------------------------------- */

/**
 * One photo's bytes, if the viewer may see it: any admin, the officer of
 * the registration's depot, or the chief who uploaded it.
 */
export const getRegistrationImage = async (viewer: SessionUser, imageId: string) => {
  const image = await prisma.shelterImage.findUnique({
    where: { id: imageId },
    select: { contentType: true, data: true, registration: { select: { depotId: true, userId: true } } },
  });
  const allowed =
    image &&
    (viewer.role === "ADMIN" ||
      (viewer.role === "DEPOT_OFFICER" && viewer.depotId === image.registration.depotId) ||
      (viewer.role === "SHELTER_CHIEF" && viewer.id === image.registration.userId));
  // Not found and not allowed look the same, so ids cannot be probed.
  if (!allowed) throw notFound("Photo");
  return { contentType: image.contentType, data: image.data };
};
