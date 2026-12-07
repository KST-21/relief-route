"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/errors";
import { idSchema } from "@/lib/validations/schemas";
import * as simulation from "@/services/simulation.service";
import type { RunMode } from "@/types/domain";

export const runSimulationAction = async (mode: RunMode) => {
  return runAction(async () => {
    const run = await simulation.runSimulation({ mode });
    revalidatePath("/", "layout");
    return { id: run.id, runNumber: run.runNumber };
  });
};

export const deleteRunAction = async (id: string) => {
  return runAction(async () => {
    await simulation.deleteRun(idSchema.parse(id));
    revalidatePath("/", "layout");
    return null;
  });
};
