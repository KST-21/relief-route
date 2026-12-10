"use server";

import { revalidatePath } from "next/cache";
import { requireDepotWrite } from "@/lib/auth/access";
import { runAction } from "@/lib/errors";
import { idSchema, type RegistrationReviewInput } from "@/lib/validations/schemas";
import { reviewRegistration } from "@/services/registration.service";

/** Depot officer approves or rejects a registration sent to their depot. */
export const reviewRegistrationAction = async (id: string, input: RegistrationReviewInput) => {
  return runAction(async () => {
    const { depot, user } = await requireDepotWrite();
    const registration = await reviewRegistration(depot.id, idSchema.parse(id), user.id, input);
    revalidatePath("/", "layout");
    return { status: registration.status };
  });
};
