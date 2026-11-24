"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/errors";
import {
  idSchema,
  type ResourceCreateInput,
  type ResourceUpdateInput,
  type StockAdjustmentInput,
} from "@/lib/validations/schemas";
import * as inventory from "@/services/inventory.service";

const refresh = () => revalidatePath("/", "layout");

export async function createResourceAction(input: ResourceCreateInput) {
  return runAction(async () => {
    const resource = await inventory.createResource(input);
    refresh();
    return { id: resource.id, code: resource.code };
  });
}

export async function updateResourceAction(id: string, input: ResourceUpdateInput) {
  return runAction(async () => {
    await inventory.updateResource(idSchema.parse(id), input);
    refresh();
    return null;
  });
}

export async function adjustStockAction(id: string, input: StockAdjustmentInput) {
  return runAction(async () => {
    const resource = await inventory.adjustStock(idSchema.parse(id), input);
    refresh();
    return { availableQuantity: resource.availableQuantity };
  });
}

export async function deleteResourceAction(id: string) {
  return runAction(async () => {
    const resource = await inventory.deleteResource(idSchema.parse(id));
    refresh();
    return { code: resource.code };
  });
}
