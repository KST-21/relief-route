"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/errors";
import { resetDemoSchema, type ScenarioInput } from "@/lib/validations/schemas";
import * as scenario from "@/services/scenario.service";

export const updateScenarioAction = async (input: ScenarioInput) => {
  return runAction(async () => {
    await scenario.updateScenario(input);
    revalidatePath("/", "layout");
    return null;
  });
};

export const updateDepotAction = async (input: { name: string }) => {
  return runAction(async () => {
    await scenario.upsertDepot(input);
    revalidatePath("/", "layout");
    return null;
  });
};

export const resetDemoDataAction = async (input: { clearHistory: boolean }) => {
  return runAction(async () => {
    const { clearHistory } = resetDemoSchema.parse(input);
    await scenario.resetDemoData({ clearHistory });
    revalidatePath("/", "layout");
    return { clearHistory };
  });
};
