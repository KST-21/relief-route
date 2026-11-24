"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/errors";
import { idSchema, type ShelterFormInput, type ShelterRequestsValues, type ShelterUpdateValues } from "@/lib/validations/schemas";
import * as shelters from "@/services/shelter.service";

const refresh = () => revalidatePath("/", "layout");

export async function createShelterAction(input: ShelterFormInput) {
  return runAction(async () => {
    const shelter = await shelters.createShelter(input);
    refresh();
    return { id: shelter.id, code: shelter.code };
  });
}

export async function updateShelterAction(id: string, input: ShelterUpdateValues) {
  return runAction(async () => {
    const shelter = await shelters.updateShelter(idSchema.parse(id), input);
    refresh();
    return { id: shelter.id };
  });
}

export async function deleteShelterAction(id: string) {
  return runAction(async () => {
    const shelter = await shelters.deleteShelter(idSchema.parse(id));
    refresh();
    return { code: shelter.code };
  });
}

export async function setShelterRequestsAction(id: string, input: ShelterRequestsValues) {
  return runAction(async () => {
    await shelters.setShelterRequests(idSchema.parse(id), input);
    refresh();
    return null;
  });
}
