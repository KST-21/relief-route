"use server";

import { revalidatePath } from "next/cache";
import { requireDepotWrite } from "@/lib/auth/access";
import { runAction } from "@/lib/errors";
import { resetDemoSchema, type ScenarioInput } from "@/lib/validations/schemas";
import * as scenario from "@/services/scenario.service";

export const updateScenarioAction = async (input: ScenarioInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await scenario.updateScenario(depot.id, input);
    revalidatePath("/", "layout");
    return null;
  });
};

export const updateDepotAction = async (input: { name: string }) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await scenario.renameDepot(depot.id, input);
    revalidatePath("/", "layout");
    return null;
  });
};

export const resetDemoDataAction = async (input: { clearHistory: boolean }) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const { clearHistory } = resetDemoSchema.parse(input);
    await scenario.resetDemoData(depot.id, { clearHistory });
    revalidatePath("/", "layout");
    return { clearHistory };
  });
};
