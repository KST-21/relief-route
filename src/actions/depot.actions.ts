"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/access";
import { runAction } from "@/lib/errors";
import type { DepotAccountInput } from "@/lib/validations/schemas";
import { createDepotAccount } from "@/services/account.service";

/** Admin only: creates a depot and the officer account assigned to it. */
export const createDepotAccountAction = async (input: DepotAccountInput) => {
  return runAction(async () => {
    await requireUser(["ADMIN"]);
    const depot = await createDepotAccount(input);
    revalidatePath("/", "layout");
    return { id: depot.id, name: depot.name };
  });
};
