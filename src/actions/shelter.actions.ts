"use server";

import { revalidatePath } from "next/cache";
import { requireDepotWrite, requireUser } from "@/lib/auth/access";
import { prisma } from "@/lib/db/client";
import { AppError, runAction } from "@/lib/errors";
import { idSchema, type ShelterFormInput, type ShelterRequestsValues, type ShelterUpdateValues } from "@/lib/validations/schemas";
import * as shelters from "@/services/shelter.service";

const refresh = () => revalidatePath("/", "layout");

export const createShelterAction = async (input: ShelterFormInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const shelter = await shelters.createShelter(depot.id, input);
    refresh();
    return { id: shelter.id, code: shelter.code };
  });
};

export const updateShelterAction = async (id: string, input: ShelterUpdateValues) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const shelter = await shelters.updateShelter(depot.id, idSchema.parse(id), input);
    refresh();
    return { id: shelter.id };
  });
};

export const deleteShelterAction = async (id: string) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const shelter = await shelters.deleteShelter(depot.id, idSchema.parse(id));
    refresh();
    return { code: shelter.code };
  });
};

/**
 * Saves a shelter's supply requests. The depot officer may edit any of the
 * depot's shelters; a shelter chief only their own, verified shelter.
 */
export const setShelterRequestsAction = async (id: string, input: ShelterRequestsValues) => {
  return runAction(async () => {
    const shelterId = idSchema.parse(id);
    const user = await requireUser(["DEPOT_OFFICER", "SHELTER_CHIEF"]);
    let depotId: string;
    if (user.role === "SHELTER_CHIEF") {
      if (!user.shelterId || user.shelterId !== shelterId) {
        throw new AppError("FORBIDDEN", "Supplies can be requested once your shelter has been verified.");
      }
      const shelter = await prisma.shelter.findUniqueOrThrow({ where: { id: shelterId }, select: { depotId: true } });
      depotId = shelter.depotId;
    } else {
      depotId = (await requireDepotWrite()).depot.id;
    }
    await shelters.setShelterRequests(depotId, shelterId, input);
    refresh();
    return null;
  });
};
