"use server";

import { revalidatePath } from "next/cache";
import { requireDepotWrite } from "@/lib/auth/access";
import { runAction } from "@/lib/errors";
import { idSchema } from "@/lib/validations/schemas";
import * as simulation from "@/services/simulation.service";
import type { RunMode } from "@/types/domain";

export const runSimulationAction = async (mode: RunMode) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const run = await simulation.runSimulation(depot.id, { mode });
    revalidatePath("/", "layout");
    return { id: run.id, runNumber: run.runNumber };
  });
};

export const deleteRunAction = async (id: string) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await simulation.deleteRun(depot.id, idSchema.parse(id));
    revalidatePath("/", "layout");
    return null;
  });
};
