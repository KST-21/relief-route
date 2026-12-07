"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/errors";
import type { CommitAllocationInput } from "@/lib/validations/schemas";
import * as allocation from "@/services/allocation.service";

export const commitAllocationAction = async (input: CommitAllocationInput) => {
  return runAction(async () => {
    const committed = await allocation.commitAllocation(input);
    revalidatePath("/", "layout");
    return { id: committed.id, allocationNumber: committed.allocationNumber };
  });
};
